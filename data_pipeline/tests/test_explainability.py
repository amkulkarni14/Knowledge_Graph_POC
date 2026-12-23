import networkx as nx
from kg_pipeline.core.explainability import explain_entity, explain_relationship, explain_metadata


def metadata():
    return {"evidence": [{"evidence_id": "e1", "quote": "recorded"}],
            "lineage_records": [{"source_namespace": "structured", "record_id": "r1"}],
            "temporal": {"valid_from": "2026-01-01"}, "confidence": .8, "uncertain": True,
            "aliases": ["A"], "property_contributions": [
                {"property_name": "score", "value": 10, "selected": False, "source_record_id": "r1"},
                {"property_name": "score", "value": 12, "selected": True, "source_record_id": "r2", "superseded_at": None}],
            "property_conflicts": {"score": [{"value": 10}, {"value": 12}]},
            "conflict_resolution": {"score": "confidence policy"},
            "merge_provenance": [{"merged": "A2", "into": "A1", "because": "stable id"}]}


def test_explain_entity_returns_recorded_conflicts_merges_and_context():
    graph = nx.MultiDiGraph()
    graph.add_node("A1", label="Asset", __kg_metadata=metadata())
    result = explain_entity(graph, "A1", property_name="score")
    assert result["available"] and len(result["evidence"]) == 1
    assert len(result["property_contributions"]) == 2
    assert result["conflict_resolution"]["score"] == "confidence policy"
    assert result["merge_provenance"][0]["because"] == "stable id"


def test_explain_qualified_relationship_and_missing_metadata_are_explicit():
    graph = nx.MultiDiGraph()
    graph.add_edge("A", "B", key="backup", type="ASSIGNED_TO", __kg_metadata=metadata())
    result = explain_relationship(graph, "A", "B", "backup")
    assert result["relationship_type"] == "ASSIGNED_TO"
    assert result["key"] == "backup"
    missing = explain_metadata(None)
    assert missing["available"] is False and "metadata" in missing["unavailable"]


def test_explainability_privacy_filters_recorded_values():
    result = explain_metadata({"evidence": [{"quote": "safe", "password": "secret"}],
                               "property_conflicts": {"password": [{"value": "secret"}]}},
                              hidden={"password"})
    assert "secret" not in str(result)
