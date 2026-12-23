from kg_pipeline.core.relationship_semantics import classify_relationship, relationship_semantics


def test_explicit_reversed_dependency_semantics_are_preserved():
    result = classify_relationship({"semantics": {"category": "dependency", "dependency_direction": "target_to_source",
                                                   "propagation": "reverse"}})
    assert result["category"] == "dependency"
    assert result["dependency_direction"] == "target_to_source"
    assert result["propagation"] == "reverse"
    assert result["provenance"] == "ontology_metadata"


def test_unknown_relationship_is_not_classified_as_dependency():
    result = classify_relationship({"type": "RELATED_TO"})
    assert result["category"] == "unknown"
    assert result["dependency_direction"] == "none"


def test_qualified_edges_keep_structural_direction_separate():
    result = relationship_semantics({"source": "A", "target": "B", "key": "backup",
                                     "__kg_metadata": {"semantics": {"category": "association"}}})
    assert result["structural_source"] == "A" and result["structural_target"] == "B"
    assert result["category"] == "association"


def test_invalid_and_legacy_metadata_remain_unclassified_and_private_safe():
    assert classify_relationship({"semantic_category": "dependency", "dependency_direction": "bad"})["category"] == "unknown"
    result = relationship_semantics({"source": "A", "target": "B", "__kg_metadata": {"password": "x"}})
    assert "password" not in str(result)
