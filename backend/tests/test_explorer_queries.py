from types import SimpleNamespace

import networkx as nx
import pytest

from backend.app.core import config  # initializes the pipeline import path
from backend.app.dto.graph_questions import GraphQuestionRequest
from backend.app.exceptions.handlers import ApiError
from backend.app.services import gemini_provider, graph_questions, graphs


def test_projected_query_counts_distinct_across_mapped_hops(monkeypatch):
    graph = nx.MultiDiGraph()
    graph.add_node("org", label="Company", display_name="Harbor Labs")
    graph.add_node("other", label="Company", display_name="Other Labs")
    graph.add_node("m1", label="Member")
    graph.add_node("m2", label="Member")
    for project, company, member in (("p1", "org", "m1"), ("p2", "org", "m1"), ("p3", "other", "m2")):
        graph.add_node(project, label="Project")
        graph.add_edge(company, project, type="FUNDS")
        graph.add_edge(member, project, type="JOINS")
    schema = {"labels": {"Company": ["display_name"], "Project": [], "Member": []},
              "relationships": [("Company", "FUNDS", "Project"), ("Member", "JOINS", "Project")]}

    def complete(_, payload, **kwargs):
        projected = payload["schema"]
        assert not any(term in str(payload) for term in ("Harbor", "Labs", "display_name", "FUNDS"))
        (company, funds, project), (member, joins, _) = projected["relationships"]
        assert member in payload["question"]
        assert projected["owner_count_routes"] == [{"label": company,
            "properties": projected["display_properties"][company],
            "steps": [{"relationship": funds, "label": project, "direction": "out"},
                      {"relationship": joins, "label": member, "direction": "in"}],
        }]
        return {"route": 0}

    monkeypatch.setattr(gemini_provider, "complete", complete)
    plan = graph_questions.gemini_plan(
        GraphQuestionRequest(question="How many members does Harbor Labs have?"), schema)
    result = graph_questions.execute(graph, plan, schema)
    assert (result["count"], result["rows"]) == (1, [{"value": 1}])
    assert {edge["properties"]["type"] for edge in result["graph"]["edges"]} == {"JOINS", "FUNDS"}


def test_analytics_grouping_numeric_filters_and_rank():
    graph = nx.MultiDiGraph()
    for index, (region, cost) in enumerate((("A", 8), ("A", 4), ("A", 1), ("B", 16), ("C", None))):
        graph.add_node(index, label="Project", region=region, cost=cost, email="private")
    schema = {"labels": {"Project": ["region", "cost"]}, "relationships": []}
    analytics = {"position": 0, "measure": "sum", "property": "cost",
                 "group_by": {"position": 0, "property": "region"},
                 "filters": [{"position": 0, "property": "cost", "comparison": "gt", "literal": "2"}],
                 "limit": 2, "order": "desc"}
    body = GraphQuestionRequest(question='Rank projects by sum of cost per region where cost exceeds "2"')

    def parse(value):
        return graph_questions.plan_question(body, schema, lambda *_: {
            "operation": "analytics", "label": "Project", "analytics": value,
        })

    result = graph_questions.execute(graph, parse(analytics), schema)
    assert result["rows"] == [{"group": "B", "value": 16}, {"group": "A", "value": 12}]
    average = graph_questions.execute(graph, parse({**analytics, "measure": "average"}), schema)
    assert average["rows"][-1] == {"group": "A", "value": 6}
    with pytest.raises(ApiError, match="available graph schema"):
        parse({**analytics, "group_by": {"position": 0, "property": "email"}})
    with pytest.raises(ApiError, match="available graph schema"):
        parse({**analytics, "steps": [{"label": "Project", "relationship": "invented", "direction": "in"}]})


def test_graph_sample_prioritizes_links_and_honors_bounds():
    graph = nx.MultiDiGraph()
    graph.add_nodes_from((f"isolated-{i}", {"label": "Resource"}) for i in range(10))
    graph.add_node("leaf", label="Resource")
    graph.add_node("other-leaf", label="Resource")
    graph.add_node("hub", label="Owner")
    graph.add_edge("leaf", "hub", type="BELONGS")
    graph.add_edge("leaf", "hub", type="PARALLEL")
    graph.add_edge("hub", "other-leaf", type="OWNS")
    session = SimpleNamespace(ctx=SimpleNamespace(build_ontology=None, manual_ontology=None))
    view = graphs.graph_view(session, graph, limit=3, edge_limit=2)
    ids = {node["id"] for node in view["nodes"]}
    assert ids == {"leaf", "hub", "other-leaf"}
    assert len(view["edges"]) == 2
    assert {edge[key] for edge in view["edges"] for key in ("source", "target")} == ids
    filtered = graphs.graph_view(session, graph, limit=3, edge_limit=2, labels=["Resource"])
    assert not filtered["edges"]
    assert all(node["properties"]["label"] == "Resource" for node in filtered["nodes"])
    focused = graphs.graph_view(session, graph, limit=1, edge_limit=2, focus="leaf")
    assert [node["id"] for node in focused["nodes"]] == ["leaf"]


def test_snapshot_query_schema_and_sample_respect_frozen_privacy_metadata():
    graph = nx.MultiDiGraph()
    graph.add_node("a", label="Asset", title="Visible", ExternalId="hidden", alternate="private")
    graph.graph["entity_ontology"] = {
        "hidden_properties": ["ExternalId", "alternate"],
        "classes": [{"name": "Asset", "attributes": [
            {"name": "title", "source_column": "title"},
            {"name": "ExternalId", "source_column": "external_id"},
            {"name": "alternate", "source_column": "email"},
        ]}],
    }
    context = SimpleNamespace(graph=None, build_ontology=None, manual_ontology=None)
    session = SimpleNamespace(ctx=context)
    assert graph_questions.graph_schema(session, graph, include_properties=True)["labels"] == {"Asset": ["title"]}
    assert graphs.graph_view(session, graph)["nodes"][0]["properties"] == {"label": "Asset", "title": "Visible"}


def test_projection_aliases_spaced_schema_terms_and_unquoted_numeric_filter(monkeypatch):
    schema = {"labels": {"ServiceOrder": ["total_cost"]}, "relationships": []}
    question = "Show service orders where total cost exceeds 125"
    projection = gemini_provider.GraphProjection(schema, question)
    label, fields = next(iter(projection.schema["labels"].items()))
    assert projection.question == f"show {label} where {fields[0]} exceeds {projection.literal_alias}"
    assert "125" not in projection.question
    assert projection.decode_literal(projection.literal_alias) == "125"

    def complete(_, payload, **kwargs):
        projected = payload["schema"]
        order, fields = next(iter(projected["labels"].items()))
        return {"operation": "analytics", "label": order, "analytics": {
            "measure": "count_distinct", "position": 0, "filters": [
                {"position": 0, "property": fields[0], "comparison": "gt", "literal": projected["literal"]},
            ],
        }}

    monkeypatch.setattr(gemini_provider, "complete", complete)
    plan = graph_questions.gemini_plan(GraphQuestionRequest(question=question), schema)
    assert plan.analytics.filters[0].literal == "125"


@pytest.mark.parametrize("question", [
    "How many members Harbor Labs have?",
    "How many members does Harbor Labs have?",
    'Count members for "Harbor Labs".',
    "How many members are linked to Harbor Labs?",
])
def test_resolved_name_count_runs_locally(question, monkeypatch):
    monkeypatch.setenv("KG_GRAPH_AI_ENABLED", "true")
    monkeypatch.setenv("KG_GRAPH_AI_PROVIDER", "gemini")
    def forbid_remote(*args, **kwargs):
        pytest.fail("Resolved names must not trigger a remote planner for a unique count route")
    monkeypatch.setattr(gemini_provider, "complete", forbid_remote)
    graph = nx.MultiDiGraph()
    graph.add_node("owner", label="Company", display_name="Harbor Labs")
    graph.add_node("member", label="Member")
    graph.add_node("unrelated", label="Company", display_name="Other Labs")
    for project in ("first", "second"):
        graph.add_node(project, label="Project")
        graph.add_edge("owner", project, type="FUNDS")
        graph.add_edge("member", project, type="JOINS")
    schema = {"labels": {"Company": ["display_name"], "Project": [], "Member": []},
              "relationships": [("Company", "FUNDS", "Project"), ("Member", "JOINS", "Project")]}
    plan, provider, _, notice, explain = graph_questions.choose_plan(
        GraphQuestionRequest(question=question), schema, "local", graph=graph)
    assert plan.operation == "analytics" and provider == "rules" and explain is None
    assert "locally" in notice
    assert graph_questions.execute(graph, plan, schema)["rows"] == [{"value": 1}]
