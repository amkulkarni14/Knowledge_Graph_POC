import networkx as nx
from backend.app.services.copilot_router import IntentRouter
from backend.app.services.copilot_tools import ToolContext, build_registry


def context():
    graph = nx.MultiDiGraph()
    graph.add_node("A", name="Pump A")
    graph.add_node("B", name="Pump B")
    return ToolContext(workspace_id="w", user_id="u", graph=graph)


def test_routes_all_local_intent_families():
    router = IntentRouter(build_registry())
    cases = [("show dependencies for Pump A", "dependency.traverse"), ("impact of Pump A", "impact.analyze"),
             ("what-if Pump A", "impact.what_if"), ("root cause of Pump A", "root_cause.investigate"),
             ("graph analytics pagerank", "graph.analytics"), ("show lineage for Pump A", "lineage.retrieve"),
             ("explain Pump A evidence", "explanation.entity"), ("historical graph", "graph.temporal"),
             ("search entities", "entity.search"), ("show graph", "graph.query")]
    for question, tool in cases:
        result = router.route(question, context())
        assert result.tool_id == tool


def test_ambiguous_and_provider_output_are_safe():
    graph = nx.MultiDiGraph()
    graph.add_node("A", name="Pump")
    graph.add_node("B", name="Pump")
    router = IntentRouter(build_registry())
    result = router.route("impact of Pump", context().model_copy(update={"graph": graph}))
    assert result.status == "clarification"
    bad = IntentRouter(build_registry(), provider=lambda *_: {"tool_id": "arbitrary.execute", "parameters": {}})
    result = bad.route("do something complex", context())
    assert result.routing["method"] == "provider_rejected"


def test_execution_is_local_and_structured():
    result = IntentRouter(build_registry()).route("show dependencies for Pump A", context(), execute=True)
    assert result.status == "executed"
    assert result.result.tool_id == "dependency.traverse"
