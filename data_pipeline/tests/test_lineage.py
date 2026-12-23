from kg_pipeline.core.lineage import normalize_lineage


def test_structured_lineage_is_normalized_and_deduplicated():
    value = normalize_lineage({"lineage": {"sources": ["structured"]}}, source_namespace="structured",
                              source_type="csv", asset="customers", record_id="structured:customers:C1",
                              field="score", contribution_id="p1")
    value = normalize_lineage(value, source_namespace="structured", source_type="csv", asset="customers",
                              record_id="structured:customers:C1", field="score", contribution_id="p1")
    assert value["lineage"]["sources"] == ["structured"]
    assert len(value["lineage"]["records"]) == 1


def test_document_locator_and_identity_provenance_are_preserved():
    value = normalize_lineage({"lineage": {"sources": ["documents"]}}, source_namespace="documents",
                              source_type="canonical", asset="doc-1", record_id="doc-1:C1",
                              locator={"block": 2}, transformation="canonical-v1", identity_resolution="merge-1")
    record = value["lineage"]["records"][0]
    assert record["locator"] == {"block": 2}
    assert record["identity_resolution"] == "merge-1"


def test_restricted_lineage_fields_are_not_exposed_and_legacy_list_is_supported():
    value = normalize_lineage({"lineage": ["structured"]}, source_namespace="structured", asset="t",
                              record_id="r", field="password")
    assert "structured" in value["lineage"]["sources"]
    assert "password" not in str(value)
