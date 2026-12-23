import networkx as nx
from kg_pipeline.core.relationship_semantics import dependency_traversal


def graph():
    g = nx.MultiDiGraph()
    for node in "ABC": g.add_node(node, label="Device")
    g.add_edge("A", "B", key="depends", type="DEPENDS", __kg_metadata={"semantics": {
        "category": "dependency", "dependency_direction": "target_to_source", "propagation": "reverse"}})
    g.add_edge("B", "C", key="assoc", type="RELATED", __kg_metadata={"semantics": {"category": "association"}})
    g.add_edge("B", "C", key="backup", type="DEPENDS", __kg_metadata={"semantics": {
        "category": "dependency", "dependency_direction": "bidirectional", "propagation": "both"}})
    return g


def test_reversed_and_bidirectional_dependency_traversal():
    result = dependency_traversal(graph(), "B", mode="downstream")
    assert any(item["path"] == ["B", "A"] for item in result)
    assert any(item["path"] == ["B", "C"] for item in result)
    assert all(item["category"] == "dependency" for item in result)


def test_unclassified_relationships_are_excluded_and_cycles_terminate():
    g = graph()
    g.add_edge("C", "A", key="cycle", type="DEPENDS", __kg_metadata={"semantics": {
        "category": "dependency", "dependency_direction": "bidirectional", "propagation": "both"}})
    result = dependency_traversal(g, "A", mode="both", max_hops=10, limit=20)
    assert all(len(item["path"]) <= 11 for item in result)
    assert all(item["relationship"] != "RELATED" for item in result)
