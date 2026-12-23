from fastapi import APIRouter
from backend.app.core.dependencies import CurrentSession
from backend.app.dto.models import Result
from backend.app.exceptions.handlers import ApiError
from kg_pipeline.core.synchronization import (DeltaPlanError, plan_delta, apply_node_delta,
                                               apply_incremental_graph, UnsupportedDeltaError,
                                               build_manifest, fingerprint, source_record_id)
from kg_pipeline.core.synchronization_history import load
from kg_pipeline.graph_builder.loaders import s16_graph_persistence
from kg_pipeline.preprocessing import s11_extraction, s12_data_quality, s13_cleaning_er
from kg_pipeline.graph_builder import s14_graph_builder, s15_graph_validation
import copy


class _DeltaSource:
    """Read-only source view containing changed rows and relationship dependencies."""
    def __init__(self, source, rows):
        self._source, self._rows = source, rows
        for name in ("max_extraction_rows", "max_extraction_bytes"):
            setattr(self, name, getattr(source, name, None))

    def introspect_schema(self):
        return self._source.introspect_schema()

    def iter_batches(self, table, columns, key_columns, batch_size=5000):
        rows = self._rows.get(table, [])
        for start in range(0, len(rows), batch_size):
            yield [{key: row.get(key) for key in columns} for row in rows[start:start + batch_size]]


def _delta_source(ctx, planned):
    changed = set()
    changed_tables = set()
    for namespace, source in planned.get("sources", {}).items():
        for asset, detail in source.get("assets", {}).items():
            for kind in ("inserted", "updated", "deleted"):
                changed.update(detail.get(kind, ()))
            if any(detail.get(kind) for kind in ("inserted", "updated", "deleted")):
                changed_tables.add(asset)
    relationships = {rel.mapping.table for rel in ctx.build_ontology.relationships if rel.mapping}
    dependency_tables = set()
    if changed_tables & relationships:
        dependency_tables = {cls.mapping.source_table for cls in ctx.build_ontology.classes if cls.mapping}
    rows = {}
    for table, columns in ctx.build_plan["tables"].items():
        info = ctx.catalog.table(table)
        key_columns = info.primary_key or columns[:1]
        selected = []
        for batch in ctx.source.iter_batches(table, columns, key_columns, 5000):
            for row in batch:
                namespace = next((n for n, item in planned.get("sources", {}).items()
                                  if table in item.get("assets", {})), ctx.source_info.get("name", "source"))
                key = next((row.get(name) for name in ("id", "identifier", "code", "source_id")
                            if row.get(name) not in (None, "")), None)
                rid = source_record_id(namespace, table, key if key is not None else 0)
                if table in dependency_tables or table in relationships or rid in changed:
                    selected.append(row)
        rows[table] = selected
    return _DeltaSource(ctx.source, rows), sum(len(items) for items in rows.values())

router = APIRouter(prefix="/sessions/{session_id}/synchronization", tags=["synchronization"])

@router.get("/status", response_model=Result[dict])
def status(session: CurrentSession):
    baseline = session.ctx.sync_manifest
    return {"data": {"baseline_ready": bool(baseline), "snapshot": (baseline or {}).get("snapshot"),
                     "source_mode": session.ctx.source_info.get("mode"), "reconnect_required": session.reconnect_required}}

@router.post("/preview", response_model=Result[dict])
def preview(body: dict, session: CurrentSession):
    if not session.ctx.sync_manifest:
        raise ApiError(409, "sync_baseline_missing", "Initialize synchronization after a successful snapshot first.")
    if any(key in body for key in ("contributions", "tombstones", "fingerprint", "deletions", "sources")):
        raise ApiError(422, "client_mutation_data_forbidden", "Synchronization plans are generated from active sources.")
    current = build_manifest(session.ctx)
    try:
        planned = plan_delta(session.ctx.sync_manifest, current, snapshot=session.ctx.sync_manifest.get("snapshot"))
        planned["plan_fingerprint"] = fingerprint(planned)
        planned["workspace_id"] = str(session.id)
        return {"data": planned}
    except DeltaPlanError as exc:
        raise ApiError(409, "sync_plan_invalid", str(exc)) from None

@router.post("/execute", response_model=Result[dict])
def execute(body: dict, session: CurrentSession):
    supplied = body if isinstance(body, dict) else {}
    if supplied.get("workspace_id") != str(session.id) or not supplied.get("plan_fingerprint"):
        raise ApiError(409, "sync_plan_invalid", "Use a server-generated synchronization plan.")
    planned = preview({}, session)["data"]
    if supplied.get("plan_fingerprint") != planned.get("plan_fingerprint"):
        raise ApiError(409, "sync_plan_stale", "The source changed after this plan was generated.")
    if planned["summary"] == {"inserted": 0, "updated": 0, "deleted": 0, "unchanged": 0}:
        return {"data": {"status": "no-op", "plan": planned}}
    if session.ctx.graph is None or session.ctx.graph_report is None:
        raise ApiError(409, "sync_graph_unavailable", "A committed graph is required before synchronization.")
    if session.reconnect_required:
        raise ApiError(409, "source_not_ready", "Reconnect the source before synchronization.")
    candidate_ctx = copy.copy(session.ctx)
    candidate_ctx.completed = set(session.ctx.completed)
    candidate_ctx.events = list(session.ctx.events)
    try:
        # Build the semantic stages from a server-owned filtered source view.
        # Relationship changes include their endpoint tables as dependencies;
        # node-only changes do not trigger a full source extraction.
        delta_source, scanned_records = _delta_source(session.ctx, planned)
        candidate_ctx.source = delta_source
        candidate_ctx.extraction = s11_extraction.run(candidate_ctx)
        candidate_ctx.dq_report = s12_data_quality.run(candidate_ctx)
        candidate_ctx.clean = s13_cleaning_er.run(candidate_ctx)
        refreshed_graph = s14_graph_builder.run(candidate_ctx)
        candidate_ctx.graph, affected = apply_incremental_graph(
            session.ctx.graph, refreshed_graph, planned,
            ownership=(session.ctx.sync_manifest or {}).get("ownership"))
        candidate_ctx.graph.graph.update({"ontology_id": session.ctx.graph.graph.get("ontology_id"),
                                          "ontology_version": session.ctx.graph.graph.get("ontology_version")})
        candidate_ctx.graph_report = s15_graph_validation.run(candidate_ctx)
    except Exception as exc:
        raise ApiError(409, "sync_source_refresh_failed", "The active source could not be refreshed safely.") from exc
    if not candidate_ctx.graph_report.get("ok", False):
        raise ApiError(409, "sync_candidate_invalid", "The refreshed source failed graph validation.")
    candidate = candidate_ctx.graph
    session.ctx.graph = candidate
    session.ctx.graph_report = candidate_ctx.graph_report
    session.ctx.extraction = candidate_ctx.extraction
    session.ctx.clean = candidate_ctx.clean
    session.ctx.dq_report = candidate_ctx.dq_report
    try:
        snapshot = s16_graph_persistence.run(session.ctx)
    except Exception as exc:
        raise ApiError(409, "sync_publication_failed", "Synchronization publication failed; previous snapshot retained.") from exc
    session.checkpoint()
    return {"data": {"status": "completed", "execution_mode": "incremental",
                      "records_processed": candidate_ctx.extraction.total_rows,
                      "records_scanned": scanned_records,
                      "records_transformed": candidate_ctx.extraction.total_rows,
                      "affected_graph": affected,
                      "records_planned": sum(len(asset.get("records", {})) for source in planned.get("sources", {}).values()
                                             for asset in source.get("assets", {}).values()),
                      "snapshot": {"ontology_id": snapshot.get("ontology_id"),
                                                              "build_id": snapshot.get("build_id")},
                      "nodes": snapshot.get("nodes"), "edges": snapshot.get("edges"), "plan": planned}}

@router.get("/history", response_model=Result[list[dict]])
def history(session: CurrentSession, offset: int = 0, limit: int = 50):
    rows = load(session.root / "graphs", str(session.id))
    return {"data": rows[max(offset, 0):max(offset, 0) + min(limit, 100)]}
