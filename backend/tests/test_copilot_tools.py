import pytest
import networkx as nx
from backend.app.services.copilot_tools import ToolContext, ToolSpec, CopilotToolRegistry, build_registry, EntityInput
from backend.app.exceptions.handlers import ApiError


def context():
    return ToolContext(workspace_id="w1", user_id="u1", hidden_properties={"secret"})


def test_registry_has_stable_tools_and_contract():
    registry = build_registry()
    ids = {item["tool_id"] for item in registry.list()}
    assert {"dependency.traverse", "impact.analyze", "root_cause.investigate", "graph.analytics", "lineage.retrieve"} <= ids
    graph = nx.MultiDiGraph()
    graph.add_node("N1")
    result = registry.execute("lineage.retrieve", {"node_id": "N1"}, context().model_copy(update={"graph": graph}))
    assert result.tool_id == "lineage.retrieve"
    assert result.execution["read_only"] is True


def test_validation_unavailable_and_duplicate_registration():
    registry = build_registry()
    with pytest.raises(ApiError) as invalid:
        registry.execute("dependency.traverse", {"max_hops": 99}, context())
    assert invalid.value.code == "copilot_tool_invalid_input"
    with pytest.raises(ApiError) as unavailable:
        registry.execute("missing.tool", {}, context())
    assert unavailable.value.code == "copilot_tool_unavailable"
    with pytest.raises(ValueError):
        registry.register(ToolSpec("dependency.traverse", "duplicate", EntityInput, lambda *_: {}))


def test_handlers_are_local_and_privacy_context_is_available():
    seen = {}
    registry = build_registry(handlers={"entity.search": lambda ctx, _: seen.update(hidden=ctx.hidden_properties) or {"nodes": []}})
    result = registry.execute("entity.search", {}, context())
    assert result.data == {"nodes": []}
    assert seen["hidden"] == {"secret"}


def test_all_registered_tools_dispatch_against_deterministic_graph():
    graph = nx.MultiDiGraph()
    graph.add_nodes_from(["A", "B", "C"], label="Entity")
    metadata = {"evidence": [{"id": "e1"}], "lineage_records": [{"source_namespace": "fixture"}]}
    graph.add_edge("A", "B", key="dep", type="DEPENDS", __kg_metadata={**metadata, "semantics": {"category": "dependency", "dependency_direction": "source_to_target", "propagation": "forward"}})
    graph.add_edge("B", "C", key="cause", type="CAUSES", __kg_metadata={**metadata, "semantics": {"category": "causal", "dependency_direction": "source_to_target", "propagation": "forward"}})
    registry = build_registry()
    ctx = context().model_copy(update={"graph": graph, "comparison_graph": graph.copy()})
    inputs = {"graph.query": {}, "entity.search": {}, "dependency.traverse": {"node_id": "B"},
              "impact.analyze": {"seeds": ["A"]}, "impact.what_if": {"seeds": ["A"]},
              "root_cause.investigate": {"seeds": ["C"]}, "graph.analytics": {}, "graph.temporal": {},
              "snapshot.compare": {}, "lineage.retrieve": {"node_id": "A"},
              "explanation.entity": {"node_id": "A"}, "explanation.relationship": {"source": "A", "target": "B", "key": "dep"}}
    for tool_id, payload in inputs.items():
        result = registry.execute(tool_id, payload, ctx)
        assert result.tool_id == tool_id
        assert result.execution["read_only"] is True
