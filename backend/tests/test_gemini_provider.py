import asyncio
import json
from unittest.mock import Mock
from uuid import UUID

import httpx
import networkx as nx
import pytest
from google import genai

from backend.app.core.config import ApiSettings  # initialize the pipeline import path
from backend.app.dto.graph_questions import GraphQuestionRequest
from backend.app.exceptions.handlers import ApiError
from backend.app.services import gemini_provider, graph_questions
from backend.app.services.graph_intelligence import grounded_answer


@pytest.fixture(autouse=True)
def config(monkeypatch):
    monkeypatch.setenv("KG_GRAPH_AI_ENABLED", "true")
    monkeypatch.setenv("KG_GRAPH_AI_PROVIDER", "gemini")
    monkeypatch.setenv("KG_GRAPH_AI_MODEL", "gemini-test")
    monkeypatch.setenv("GEMINI_API_KEY", "mock-key")


def mock_sdk(monkeypatch, handler):
    original = httpx.AsyncClient

    def client(**kwargs):
        return original(transport=httpx.MockTransport(handler), **kwargs)

    monkeypatch.setattr(gemini_provider.httpx, "AsyncClient", client)


def test_sdk_model_check_and_structured_output(monkeypatch):
    def handler(request):
        assert request.url.host == "generativelanguage.googleapis.com"
        if request.method == "GET":
            assert request.url.path.endswith("/models/gemini-test")
            return httpx.Response(200, json={"name": "models/gemini-test",
                                            "supportedGenerationMethods": ["generateContent"]})
        assert request.headers["X-Server-Timeout"] == "45"
        assert request.extensions["timeout"]["connect"] == 7
        assert request.extensions["timeout"]["read"] == 53
        body = json.loads(request.content)
        assert body["generationConfig"]["responseMimeType"] == "application/json"
        assert body["generationConfig"]["responseJsonSchema"]["type"] == "object"
        return httpx.Response(200, json={"candidates": [{
            "content": {"parts": [{"text": '{"operation":"insights"}'}]}, "finishReason": "STOP"}]})

    monkeypatch.setenv("KG_GEMINI_CONNECT_TIMEOUT_SECONDS", "7")
    monkeypatch.setenv("KG_GEMINI_GENERATION_DEADLINE_SECONDS", "45")
    monkeypatch.setenv("KG_GEMINI_READ_TIMEOUT_SECONDS", "53")
    mock_sdk(monkeypatch, handler)
    assert graph_questions.availability("synthetic")["model"] == "gemini-test"
    assert gemini_provider.complete("Plan", {}, schema={"type": "object"}) == {"operation": "insights"}


@pytest.mark.parametrize(("status", "code"), [(401, "gemini_auth_rejected"), (400, "gemini_request_rejected"),
                                             (404, "gemini_model_unavailable"), (429, "gemini_rate_limited"),
                                             (500, "gemini_service_failed"), (503, "gemini_unavailable"),
                                             (504, "gemini_timeout")])
def test_sdk_errors_are_sanitized_and_permanent_errors_are_not_retried(monkeypatch, status, code):
    handler = Mock(return_value=httpx.Response(status, json={"error": {"message": "private upstream data"}}))
    mock_sdk(monkeypatch, handler)
    with pytest.raises(ApiError) as error:
        gemini_provider.check()
    assert error.value.code == code
    assert "private upstream data" not in error.value.message
    assert handler.call_count == 1


def test_minimum_generation_deadline(monkeypatch):
    handler = Mock(return_value=httpx.Response(504, json={"error": {"message": "upstream timeout"}}))
    mock_sdk(monkeypatch, handler)
    monkeypatch.setenv("KG_GEMINI_GENERATION_DEADLINE_SECONDS", "9")
    with pytest.raises(ApiError) as error:
        gemini_provider.complete("Plan", {}, schema={})
    assert error.value.code == "gemini_timeout_config_invalid"
    handler.assert_not_called()

    monkeypatch.setenv("KG_GEMINI_GENERATION_DEADLINE_SECONDS", "10")
    with pytest.raises(ApiError) as error:
        gemini_provider.complete("Plan", {}, schema={})
    assert error.value.code == "gemini_timeout"
    assert handler.call_count == 1
    assert handler.call_args.args[0].headers["X-Server-Timeout"] == "10"


def test_request_budget_cancels_provider_work(monkeypatch):
    monkeypatch.setattr(gemini_provider, "_timeout_settings", lambda: (1, 10, 1, 1))
    closed = []

    async def handler(request):
        try:
            await asyncio.sleep(10)
        finally:
            closed.append(True)

    mock_sdk(monkeypatch, handler)
    with pytest.raises(ApiError) as error:
        gemini_provider.complete("Plan", {}, schema={})
    assert error.value.code == "gemini_timeout"
    assert closed == [True]


def test_connection_timeout_falls_back_to_rules(monkeypatch):
    monkeypatch.setattr(gemini_provider, "uuid4", lambda: UUID("12345678-1234-4321-1234-123456789012"))
    handler = Mock(side_effect=httpx.ConnectTimeout("private details"))
    mock_sdk(monkeypatch, handler)
    question = GraphQuestionRequest(question="How many Widget entities are there?")
    plan, provider, model, notice, _ = graph_questions.choose_plan(
        question, {"labels": {"Widget": []}, "relationships": []}, "synthetic")
    assert (plan.operation, provider, model) == ("count_entities", "rules", None)
    assert "Connecting to Gemini timed out." in notice
    assert handler.call_count == 1


def test_timeout_safety_and_invalid_response(monkeypatch):
    call = Mock(side_effect=httpx.ReadTimeout("private details"))
    mock_sdk(monkeypatch, call)
    with pytest.raises(ApiError) as error:
        gemini_provider.check()
    assert error.value.code == "gemini_timeout"
    # Avoid wrapping an already mocked Client on the following cases.
    monkeypatch.undo()
    for response, expected in [
        ({"promptFeedback": {"blockReason": "SAFETY"}}, "gemini_safety_blocked"),
        ({"candidates": [{"content": {"parts": [{"text": "not json"}]}}]}, "gemini_response_invalid"),
    ]:
        monkeypatch.setattr(gemini_provider, "_call", lambda *_, **__: genai.types.GenerateContentResponse.model_validate(response))
        with pytest.raises(ApiError) as error:
            gemini_provider.complete("Plan", {}, schema={"type": "object"})
        assert error.value.code == expected


def test_scope_key_privacy_fallback_and_graph_grounding(monkeypatch):
    schema = {"labels": {"Account": ["password"], "Customer": []},
              "relationships": [("Customer", "OWNS", "Account")]}
    question = GraphQuestionRequest(question="How many Account entities are there?", previous_question="private context")
    completion = Mock(side_effect=lambda _, payload, **kwargs: {
        "operation": "count_entities", "label": next(iter(payload["schema"]["labels"]))})
    monkeypatch.setattr(gemini_provider, "complete", completion)
    assert graph_questions.provider() == "gemini"
    plan, provider, model, _, explain = graph_questions.choose_plan(question, schema, "synthetic")
    assert (provider, model, explain) == ("gemini", "gemini-test", None)
    payload = completion.call_args.args[1]
    assert payload["previous_question"] is None and list(payload["schema"]["labels"].values()) == [[], []]
    assert "Account" not in str(payload) and "password" not in str(payload)
    graph = nx.MultiDiGraph()
    graph.add_node("private-id", label="Account")
    assert graph_questions.execute(graph, plan, schema)["count"] == 1
    completion.side_effect = None
    completion.return_value = {"operation": "delete", "label": "Account"}
    assert graph_questions.choose_plan(question, schema, "synthetic")[1] == "rules"
    assert grounded_answer("question", [{"source": "raw", "relationship": "OWNS", "target": "record"}])["provider"] == "rules"
    monkeypatch.delenv("GEMINI_API_KEY")
    assert not graph_questions.availability("synthetic")["ready"]


def test_literal_paths_and_sensitive_input_stay_local(monkeypatch):
    schema = {"labels": {"Account": []}, "relationships": []}
    with monkeypatch.context() as local:
        complete = Mock()
        local.setattr(gemini_provider, "complete", complete)
        plan, provider, *_ = graph_questions.choose_plan(
            GraphQuestionRequest(question='Find the shortest path from "private-a" to "private-b"'), schema, "synthetic")
        assert (provider, plan.source_id) == ("rules", "private-a")
        complete.assert_not_called()
    mocked = Mock()
    monkeypatch.setattr(gemini_provider, "_call", mocked)
    with pytest.raises(ApiError) as error:
        gemini_provider.complete("Plan", {"question": "Show person@example.test"}, schema={})
    assert error.value.code == "gemini_question_sensitive"
    mocked.assert_not_called()



def test_aliases_are_local_across_concurrent_domains(monkeypatch):
    from concurrent.futures import ThreadPoolExecutor
    from threading import Barrier

    barrier = Barrier(2)
    captured = []
    def complete(_, payload, **kwargs):
        captured.append(payload)
        barrier.wait(timeout=10)
        return {"operation": "count_entities", "label": next(iter(payload["schema"]["labels"]))}
    monkeypatch.setattr(gemini_provider, "complete", complete)
    with ThreadPoolExecutor(max_workers=2) as pool:
        futures = [pool.submit(graph_questions.gemini_plan,
                               GraphQuestionRequest(question=f"Count {word}"),
                               {"labels": {word: []}, "relationships": []})
                   for word in ("Supplier", "Patient")]
        assert [future.result(timeout=15).label for future in futures] == ["Supplier", "Patient"]
    first, second = (next(iter(item["schema"]["labels"])) for item in captured)
    assert first != second
    monkeypatch.setattr(gemini_provider, "complete",
                        lambda *args, **kwargs: {"operation": "count_entities", "label": first})
    with pytest.raises(ApiError):
        graph_questions.gemini_plan(GraphQuestionRequest(question="Count Supplier"),
                                    {"labels": {"Supplier": []}, "relationships": []})


def test_filter_and_relationship_projection(monkeypatch):
    schema = {"labels": {"Supply": ["region", "email"], "Warehouse": []},
              "relationships": [("Supply", "STORED_IN", "Warehouse")]}
    def complete(_, payload, **kwargs):
        left, kind, right = payload["schema"]["relationships"][0]
        assert not any(word in str(payload) for word in ("Supply", "Warehouse", "North District", "region", "email"))
        return {"operation": "relationships", "label": left, "relationship": kind, "target_label": right,
                "property": payload["schema"]["labels"][left][0], "contains": payload["question"].split()[-1]}
    monkeypatch.setattr(gemini_provider, "complete", complete)
    plan = graph_questions.gemini_plan(
        GraphQuestionRequest(question='Show STORED_IN relationships from Supply to Warehouse where region contains "North District"'),
        schema)
    assert (plan.relationship, plan.property, plan.contains) == ("STORED_IN", "region", "North District")
    blocked = Mock()
    monkeypatch.setattr(gemini_provider, "complete", blocked)
    for question in ("Count Supply for secret data", "Show Supply more than one hop away"):
        result = graph_questions.choose_plan(GraphQuestionRequest(question=question), schema, "workspace")
        assert result[1] == "rules" and result[0].operation == "clarify"
    blocked.assert_not_called()



def test_published_projects_and_versions_resolve_before_projection(monkeypatch):
    from types import SimpleNamespace
    from uuid import uuid4
    from backend.app.api import graph_versions as api

    projects = [uuid4(), uuid4()]
    versions = [uuid4(), uuid4(), uuid4()]
    selected = {(projects[0], str(versions[0])): "Parcel",
                (projects[0], str(versions[1])): "Depot",
                (projects[1], str(versions[2])): "Product"}

    def resolve(project, version, user):
        if user.username != "owner" or (project, str(version)) not in selected:
            raise ApiError(404, "version_not_found", "Version not found.")
    monkeypatch.setattr(api, "resolve", resolve)
    monkeypatch.setattr(api, "read_graph", lambda project, version, query, **kwargs:
                        [{"label": selected[(project, version)]}] if query == api.TEMPLATES["labels"] else [])
    completion = Mock(side_effect=lambda _, payload, **kwargs: {
        "operation": "count_entities", "label": payload["question"].split()[2]})
    monkeypatch.setattr(gemini_provider, "complete", completion)
    for (project, version), label in selected.items():
        result = api.query_draft(project, next(item for item in versions if str(item) == version),
                                 SimpleNamespace(username="owner"),
                                 api.GraphQuestion(question=f"How many {label} entities are there?"))["data"]
        assert result["provider"] == "gemini" and f"(n:{label})" in result["cypher"]
    with pytest.raises(ApiError):
        api.query_draft(projects[1], versions[0], SimpleNamespace(username="owner"),
                        api.GraphQuestion(question="Count Parcel"))
    with pytest.raises(ApiError):
        api.query_draft(projects[0], versions[0], SimpleNamespace(username="other"),
                        api.GraphQuestion(question="Count Parcel"))
    assert completion.call_count == 3
