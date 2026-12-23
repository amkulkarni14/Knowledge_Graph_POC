import networkx as nx
from kg_pipeline.core.root_cause import investigate_root_causes


def graph():
    g = nx.MultiDiGraph()
    for node in "ABCD": g.add_node(node, label="Device")
    g.add_edge("A", "D", key="dep", type="DEPENDS", __kg_metadata={"semantics": {
        "category": "dependency", "dependency_direction": "source_to_target", "propagation": "forward"},
        "evidence": [{"id": "e1"}], "lineage_records": [{"source_namespace": "s"}]})
    g.add_edge("B", "D", key="causal", type="CAUSES", __kg_metadata={"semantics": {
        "category": "causal", "dependency_direction": "source_to_target", "propagation": "forward"},
        "causal_finding": True, "evidence": [{"id": "e2"}]})
    g.add_edge("C", "D", key="missing", type="DEPENDS", __kg_metadata={"semantics": {
        "category": "dependency", "dependency_direction": "source_to_target", "propagation": "forward"}})
    g.add_edge("D", "A", key="cycle", type="DEPENDS", __kg_metadata={"semantics": {
        "category": "dependency", "dependency_direction": "source_to_target", "propagation": "forward"}})
    return g


def test_root_cause_prioritizes_evidence_and_distinguishes_causality():
    result = investigate_root_causes(graph(), ["D"])
    by_id = {item["candidate"]: item for item in result["candidates"]}
    assert by_id["B"]["classification"] == "documented_causal_finding"
    assert by_id["C"]["classification"] == "potential_contributor"
    assert by_id["C"]["missing_evidence"]


def test_cycles_truncate_and_privacy_removes_evidence():
    result = investigate_root_causes(graph(), ["D"], max_hops=5, limit=1, hidden={"evidence"})
    assert result["truncated"]
    assert result["candidates"][0]["evidence"] == []
    assert result["confirmed_causal_count"] <= 1


def test_missing_problem_and_metadata_are_explicit():
    result = investigate_root_causes(graph(), ["missing"])
    assert result["candidate_count"] == 0
