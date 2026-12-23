import networkx as nx
from kg_pipeline.core.dependency_impact import analyze_impact, what_if_disruption


def graph():
    g = nx.MultiDiGraph()
    for node, label in (("A", "Asset"), ("B", "Team"), ("C", "Site"), ("D", "Site")): g.add_node(node, label=label)
    meta = {"semantics": {"category": "dependency", "dependency_direction": "source_to_target", "propagation": "forward"},
            "evidence": [{"id": "e1"}]}
    g.add_edge("A", "B", key="primary", type="DEPENDS", __kg_metadata=meta)
    g.add_edge("B", "C", key="backup", type="DEPENDS", __kg_metadata=meta)
    g.add_edge("A", "C", key="assoc", type="RELATED", __kg_metadata={"semantics": {"category": "association"}})
    g.add_edge("C", "A", key="cycle", type="DEPENDS", __kg_metadata=meta)
    return g


def test_branching_shared_dependency_and_breakdowns():
    result = analyze_impact(graph(), ["A"], max_hops=3)
    assert result["affected_count"] == 3
    assert {item["entity"] for item in result["paths"]} == {"B", "C"}
    assert result["breakdown_by_type"]["Team"] == 1
    assert result["paths"][0]["exposure"] == "direct"
    assert result["confirmed_impact_count"] == 0


def test_multiple_seeds_cycles_truncation_and_privacy():
    result = analyze_impact(graph(), ["A", "B"], max_hops=5, limit=1, hidden={"evidence"})
    assert result["truncated"]
    assert all("evidence" not in item or not item["evidence"] for item in result["paths"])
    assert len(result["affected_entities"]) >= 2


def test_what_if_is_read_only_and_does_not_claim_severity():
    result = what_if_disruption(graph(), ["A"])
    assert result["scenario"]["mode"] == "read_only"
    assert result["confirmed_impact_count"] == 0
    assert "causal conclusion" in result["notice"]
