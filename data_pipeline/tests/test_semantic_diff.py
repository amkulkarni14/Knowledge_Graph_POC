import networkx as nx
from kg_pipeline.core.semantic_diff import semantic_diff


def graph():
    g = nx.MultiDiGraph()
    g.graph.update({"ontology_id": "o", "built_at": "volatile"})
    g.add_node("A", label="Device", score=1, __kg_metadata={"temporal": {"valid_from": "2026-01-01"}})
    g.add_node("B", label="Device", secret="hidden")
    g.add_edge("A", "B", key="primary", type="DEPENDS_ON", role="primary")
    return g


def test_diff_tracks_typed_node_and_qualified_edge_changes():
    before = graph()
    after = graph()
    after.nodes["A"]["score"] = 2
    after.add_node("C", label="Device")
    after.remove_edge("A", "B", "primary")
    after.add_edge("A", "B", key="backup", type="DEPENDS_ON", role="backup")
    result = semantic_diff(before, after)
    assert result["nodes"]["added"] == ["C"]
    assert result["nodes"]["modified"][0]["changes"]["score"] == {"before": 1, "after": 2}
    assert ["A", "backup", "B"] in result["relationships"]["added"]
    assert ["A", "primary", "B"] in result["relationships"]["removed"]


def test_diff_ignores_ordering_and_volatile_metadata_and_filters_privacy():
    before = graph()
    after = graph()
    after.graph["built_at"] = "different"
    after.nodes["B"]["secret"] = "changed"
    assert semantic_diff(before, after)["nodes"]["modified"] == []


def test_diff_reports_temporal_metadata_and_incompatible_ontology():
    before = graph()
    after = graph()
    after.graph["ontology_id"] = "other"
    after.nodes["A"]["__kg_metadata"]["temporal"]["valid_to"] = "2026-02-01"
    result = semantic_diff(before, after)
    assert result["compatible"] is False
    assert "__kg_metadata" in result["nodes"]["modified"][0]["changes"]


def test_identical_snapshots_are_unchanged():
    result = semantic_diff(graph(), graph())
    assert not result["nodes"]["added"] and not result["nodes"]["removed"]
    assert not result["nodes"]["modified"] and not result["relationships"]["modified"]
