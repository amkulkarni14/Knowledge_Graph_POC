import pytest

from kg_pipeline.preprocessing.connectors.composite_source import CompositeSource
from kg_pipeline.preprocessing.connectors.sample_source import SampleSource


def test_composite_source_namespaces_assets_and_preserves_contract():
    source = CompositeSource([("structured", SampleSource()), ("documents", SampleSource())])
    tables = source.introspect_schema().tables
    assert tables
    assert all(name.startswith(("structured__", "documents__")) for name in tables)
    table = next(name for name in tables if name.startswith("structured__"))
    rows = [row for batch in source.iter_batches(table, list(tables[table].columns), tables[table].primary_key, 10) for row in batch]
    assert rows and all(row["__source_namespace"] == "structured" for row in rows)
    assert "__source_namespace" in tables[table].columns
    assert source.ping()["sources"] == ["documents", "structured"]


def test_composite_source_rejects_namespace_collisions():
    with pytest.raises(ValueError, match="unique"):
        CompositeSource([("same", SampleSource()), ("same", SampleSource())])
