import io
import json
from unittest.mock import Mock
from urllib.error import HTTPError
from uuid import uuid4

import pytest

import backend.app.core.config  # Registers the repository's pipeline package.
from backend.app.dto.graph_questions import GraphQuestionRequest
from backend.app.exceptions.handlers import ApiError
from backend.app.services import enterprise_provider as enterprise, graph_questions as questions


@pytest.fixture
def demo(monkeypatch):
    workspace = uuid4()
    for name, value in {
        "KG_GRAPH_AI_ENABLED": "true", "KG_GRAPH_AI_PROVIDER": "enterprise_llm",
        "KG_GRAPH_AI_ENTERPRISE_VERIFIED": "true", "KG_GRAPH_AI_SYNTHETIC_WORKSPACE_ID": str(workspace),
        "KG_GRAPH_AI_BASE_URL": "https://example.invalid/v1", "KG_GRAPH_AI_API_KEY": "mock-only",
        "KG_GRAPH_AI_MODEL": "qwen3.8-27b", "KG_GRAPH_AI_REASONING_MODEL": "qwen3.8-27b-think",
        "KG_GRAPH_AI_FALLBACK_PROVIDER": "none", "KG_GRAPH_AI_RETRIES": "2",
    }.items():
        monkeypatch.setenv(name, value)
    opener = Mock()
    monkeypatch.setattr(enterprise, "build_opener", Mock(return_value=opener))
    monkeypatch.setattr(enterprise, "sleep", Mock())
    return workspace, opener


def response(value):
    return io.BytesIO(json.dumps(value).encode())


def unavailable(status, headers=None):
    return HTTPError("https://example.invalid/v1", status, "mock", headers or {}, io.BytesIO(b"ignored"))


@pytest.mark.parametrize("mode,model", [("auto", "qwen3.8-27b"), ("reasoning", "qwen3.8-27b-think")])
def test_mocked_chat_uses_only_synthetic_schema_and_validates_plan(demo, mode, model):
    workspace, opener = demo
    opener.open.return_value = response({
        "model": model, "choices": [{"finish_reason": "stop", "message": {
            "role": "assistant", "content": '{"operation":"count_entities","label":"DemoEntity"}',
        }}],
    })
    body = GraphQuestionRequest(question="How many DemoEntity entities are there?", previous_question="local only", mode=mode)
    plan, provider, used_model, notice, explain = questions.choose_plan(
        body, {"labels": {"DemoEntity": ["DemoProperty"]}, "relationships": []}, workspace,
    )
    assert (provider, used_model, notice, explain) == ("enterprise_llm", model, None, None)
    assert plan.operation == "count_entities" and plan.label == "DemoEntity"
    request = opener.open.call_args.args[0]
    assert request.get_header("Authorization") == "Bearer mock-only"
    payload = json.loads(request.data)
    assert payload["model"] == model and payload["response_format"] == {"type": "json_object"}
    context = json.loads(payload["messages"][1]["content"])
    assert context["previous_question"] is None
    assert context["schema"]["labels"] == {"DemoEntity": []}


@pytest.mark.parametrize("status,expected_attempts,code", [
    (401, 1, "enterprise_auth_rejected"), (404, 1, "enterprise_model_or_endpoint_missing"),
    (429, 3, "enterprise_rate_limited"), (503, 3, "enterprise_request_failed"),
])
def test_http_errors_and_bounded_retries(demo, status, expected_attempts, code):
    _, opener = demo
    opener.open.side_effect = [unavailable(status) for _ in range(expected_attempts)]
    with pytest.raises(ApiError) as error:
        enterprise.request("/models")
    assert error.value.code == code and opener.open.call_count == expected_attempts


def test_model_availability_and_activation_gate(demo, monkeypatch):
    workspace, opener = demo
    opener.open.return_value = response({"data": [{"id": enterprise.model_for()}]})
    result = questions.availability(workspace)
    assert not result["ready"] and "missing" in result["message"]
    opener.reset_mock()
    monkeypatch.setenv("KG_GRAPH_AI_ENTERPRISE_VERIFIED", "false")
    assert not questions.availability(workspace)["ready"]
    opener.open.assert_not_called()


def test_unapproved_workspace_never_calls_remote_and_falls_back(demo, monkeypatch):
    _, opener = demo
    monkeypatch.setenv("KG_GRAPH_AI_FALLBACK_PROVIDER", "ollama")
    monkeypatch.setenv("KG_GRAPH_AI_FALLBACK_MODEL", "demo-local")
    monkeypatch.setenv("KG_GRAPH_AI_FALLBACK_RULES", "true")
    local = Mock(side_effect=ApiError(503, "ollama_unreachable", "Cannot reach local Ollama."))
    monkeypatch.setattr(questions.ollama_provider, "complete", local)
    body = GraphQuestionRequest(question="How many DemoEntity entities are there?")
    plan, provider, model, notice, _ = questions.choose_plan(
        body, {"labels": {"DemoEntity": []}, "relationships": []}, uuid4(),
    )
    assert plan.operation == "count_entities"
    assert provider == "rules" and model is None and "predefined" in notice
    assert local.call_args.kwargs["model"] == "demo-local"
    opener.open.assert_not_called()


def test_free_text_never_leaves_backend(demo):
    workspace, opener = demo
    with pytest.raises(ApiError) as error:
        questions.choose_plan(GraphQuestionRequest(question="arbitrary input"),
                              {"labels": {"DemoEntity": []}, "relationships": []}, workspace)
    assert error.value.code == "enterprise_question_restricted"
    opener.open.assert_not_called()


def test_malformed_model_response_rejected(demo):
    _, opener = demo
    opener.open.return_value = response({"choices": [{"message": {"content": "not a plan"}}]})
    with pytest.raises(ApiError) as error:
        enterprise.complete("instruction", {}, model=enterprise.model_for())
    assert error.value.code == "enterprise_response_invalid"


def test_timeout_and_503_can_fall_back_to_ollama(demo, monkeypatch):
    workspace, opener = demo
    opener.open.side_effect = [TimeoutError, unavailable(503), unavailable(503)]
    monkeypatch.setenv("KG_GRAPH_AI_TIMEOUT_SECONDS", "5")
    monkeypatch.setenv("KG_GRAPH_AI_FALLBACK_PROVIDER", "ollama")
    local = Mock(return_value={"operation": "count_entities", "label": "DemoEntity"})
    monkeypatch.setattr(questions.ollama_provider, "complete", local)
    plan, provider, model, notice, _ = questions.choose_plan(
        GraphQuestionRequest(question="How many DemoEntity entities are there?"),
        {"labels": {"DemoEntity": []}, "relationships": []}, workspace,
    )
    assert plan.operation == "count_entities"
    assert provider == "ollama" and model == "qwen2.5:7b"
    assert "HTTP 503" in notice and "Ollama" in notice
    assert [call.kwargs["timeout"] for call in opener.open.call_args_list] == [5, 5, 5]
