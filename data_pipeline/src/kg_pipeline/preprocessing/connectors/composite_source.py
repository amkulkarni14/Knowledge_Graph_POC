"""Composite DataSource for validated, namespace-scoped source manifests."""
from __future__ import annotations

from datetime import datetime, timezone
from kg_pipeline.core.schema_models import ColumnInfo, ForeignKey, SchemaCatalog


class CompositeSource:
    def __init__(self, sources: list[tuple[str, object]]):
        if not sources or len({namespace for namespace, _ in sources}) != len(sources):
            raise ValueError("Composite sources require unique non-empty namespaces")
        self.sources = dict(sources)
        self._tables: dict[str, tuple[object, str]] = {}
        tables = {}
        for namespace, source in sources:
            catalog = source.introspect_schema()
            for name, original in catalog.tables.items():
                qualified = f"{namespace}__{name.replace('.', '__')}"
                if qualified in tables:
                    raise ValueError(f"source asset collision: {qualified}")
                self._tables[qualified] = (source, name)
                columns = dict(original.columns)
                columns["__source_namespace"] = columns.get("__source_namespace") or ColumnInfo(
                    name="__source_namespace", pg_type="text", nullable=False)
                foreign_keys = [ForeignKey(columns=list(key.columns),
                                           ref_table=f"{namespace}__{key.ref_table.replace('.', '__')}",
                                           ref_columns=list(key.ref_columns)) for key in original.foreign_keys]
                tables[qualified] = original.model_copy(update={"name": qualified, "columns": columns,
                                                                  "foreign_keys": foreign_keys})
        self.catalog = SchemaCatalog(tables=tables, source_name="Composite source", source_type="composite",
                                     extracted_at=datetime.now(timezone.utc).isoformat())
        self.name = self.catalog.source_name

    def introspect_schema(self):
        return self.catalog.model_copy(deep=True, update={"extracted_at": datetime.now(timezone.utc).isoformat()})

    def _resolve(self, table):
        if table not in self._tables:
            raise ValueError("Asset is not present in the composite manifest")
        return self._tables[table]

    def iter_batches(self, table, columns, key_columns, batch_size=5000, since=None, watermark_column=None, start_after=None):
        namespace = table.split("__", 1)[0]
        source, original = self._resolve(table)
        requested = [column for column in columns if column != "__source_namespace"]
        for batch in source.iter_batches(original, requested, key_columns, batch_size, since, watermark_column, start_after):
            yield [{**row, "__source_namespace": namespace} for row in batch]

    def sample_rows(self, table, limit=5):
        namespace = table.split("__", 1)[0]
        source, original = self._resolve(table)
        return [{**row, "__source_namespace": namespace} for row in source.sample_rows(original, limit)]

    def count(self, table):
        source, original = self._resolve(table)
        return source.count(original)

    def ping(self):
        return {"read_only": all(source.ping().get("read_only", False) for source in self.sources.values()),
                "sources": sorted(self.sources)}

    def close(self):
        for source in self.sources.values():
            source.close()
