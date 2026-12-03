"""Authorized audit queries and bounded exports."""
import csv
import io
import json
from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Query, Request, Response
from pydantic import BaseModel, Field

from backend.app.core.dependencies import CurrentUser
from backend.app.dto.models import Page, Result
from backend.app.exceptions.handlers import ApiError
from backend.app.repositories import audit, graph_versions
from backend.app.repositories.library import catalog

router = APIRouter(prefix="/audit", tags=["audit"])
ORDER = {"newest": "timestamp_utc DESC,event_id DESC", "oldest": "timestamp_utc ASC,event_id ASC"}
EXPORT_LIMIT = 2000


class Filters(BaseModel):
    activity: bool = False
    workspace_id: UUID | None = None
    project_id: UUID | None = None
    graph_version_id: UUID | None = None
    build_run_id: str | None = Field(default=None, max_length=80)
    category: Literal["pipeline", "change", "user", "system", "issues"] | None = None
    severity: Literal["info", "success", "warning", "error"] | None = None
    status: str | None = Field(default=None, max_length=30)
    event_type: str | None = Field(default=None, max_length=80)
    actor: str | None = Field(default=None, max_length=100)
    stage_id: int | None = Field(default=None, ge=1, le=99)
    start: datetime | None = None
    end: datetime | None = None
    q: str | None = Field(default=None, max_length=150)
    sort: Literal["newest", "oldest"] = "newest"
    offset: int = Field(default=0, ge=0, le=100000)
    limit: int = Field(default=40, ge=1, le=100)


def _project_options(db, actor):
    if not db.execute("SELECT 1 FROM audit_event WHERE owner=? AND project_id IS NOT NULL LIMIT 1", (actor,)).fetchone():
        return []
    try:
        with graph_versions.registry() as registry:
            return [{"id": str(item["project_id"]), "name": audit.label(item["name"]),
                     "current_version": item["current_build_id"]}
                    for item in graph_versions.list_projects(registry, actor)]
    except ApiError:
        # Registry failures must not widen access to project activity.
        return []


def _where(actor, projects, filters):
    allowed = [item["id"] for item in projects]
    access = "(owner=? AND (project_id IS NULL OR workspace_id IS NOT NULL"
    args = [actor]
    if allowed:
        access += f" OR project_id IN ({','.join('?' for _ in allowed)})"
        args.extend(allowed)
    clauses = [access + ")) OR (owner IS NULL AND category='system' AND workspace_id IS NULL AND project_id IS NULL)"]
    clauses[0] = "(" + clauses[0] + ")"
    fields = ("workspace_id", "build_run_id", "project_id", "graph_version_id", "event_type", "severity", "status", "stage_id")
    for field in fields:
        value = getattr(filters, field)
        if value is not None:
            clauses.append(field + "=?")
            args.append(str(value) if isinstance(value, UUID) else value)
    if filters.actor is not None:
        clauses.append("actor_id=?")
        args.append(filters.actor)
    if filters.category == "issues":
        clauses.append("severity IN ('error','warning')")
    elif filters.category:
        clauses.append("category=?")
        args.append(filters.category)
    if filters.activity:
        clauses.append("""(event_type IN ('workspace.created','workspace.recovered','workspace.deleted',
            'scope.saved','schema.extracted','schema.analyzed','snapshot.saved','source.confirmed','source.reconnected')
            OR (event_type LIKE 'ontology.%' AND event_type NOT LIKE '%.started')
            OR (stage_id = 15 AND event_type LIKE 'pipeline.%' AND severity IN ('error', 'warning'))
            OR event_type IN ('pipeline.completed','pipeline.failed','pipeline.blocked','pipeline.interrupted',
                'publication.completed','publication.failed','publication.interrupted'))""")
    for value, comparator in ((filters.start, ">="), (filters.end, "<=")):
        if value is not None:
            if value.tzinfo is None:
                raise ApiError(422, "audit_timezone_required", "Supply a time zone with each date boundary")
            clauses.append(f"timestamp_utc {comparator} ?")
            args.append(audit.normalize_time(value.isoformat()))
    if filters.q and filters.q.strip():
        value = "%" + filters.q.strip().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%"
        fields = ("event_id", "event_type", "workspace_name", "workspace_id", "project_id", "graph_version_id",
                  "build_run_id", "correlation_id", "json_extract(payload,'$.message')")
        clauses.append("(" + " OR ".join(field + " LIKE ? ESCAPE '\\'" for field in fields) + ")")
        args.extend([value] * len(fields))
    return " AND ".join(clauses), args


def _event(row):
    obj = dict(row)
    obj.pop("owner")
    obj.update(json.loads(obj.pop("payload")))
    obj["actor_type"] = "user" if obj["actor_id"] else "system"
    obj["stage_name"] = audit.STAGE_NAMES.get(obj["stage_id"])
    obj["action"] = obj["event_type"].rsplit(".", 1)[-1]
    return obj


def _read(db, user, filters):
    import sqlite3
    audit.schema(db)
    db.row_factory = sqlite3.Row
    return _where(user.username, _project_options(db, user.username), filters)


@router.get("/events", response_model=Result[Page[dict]])
def events(request: Request, user: CurrentUser, filters: Annotated[Filters, Query()]):
    with catalog(request.app.state.config.storage_root) as db:
        where, args = _read(db, user, filters)
        count = db.execute("SELECT COUNT(*) FROM audit_event WHERE " + where, args).fetchone()[0]
        rows = db.execute(f"SELECT * FROM audit_event WHERE {where} ORDER BY {ORDER[filters.sort]} LIMIT ? OFFSET ?",
                          [*args, filters.limit, filters.offset])
        return {"data": {"items": list(map(_event, rows)), "total": count,
                         "offset": filters.offset, "limit": filters.limit}}


@router.get("/events/{event_id}", response_model=Result[dict])
def detail(event_id: str, request: Request, user: CurrentUser):
    with catalog(request.app.state.config.storage_root) as db:
        where, args = _read(db, user, Filters())
        row = db.execute(f"SELECT * FROM audit_event WHERE {where} AND event_id=?", [*args, event_id[:160]]).fetchone()
        if row is None:
            raise ApiError(404, "audit_event_not_found", "Audit event is unavailable")
        return {"data": _event(row)}


@router.get("/summary", response_model=Result[dict])
def summary(request: Request, user: CurrentUser, filters: Annotated[Filters, Query()]):
    with catalog(request.app.state.config.storage_root) as db:
        where, args = _read(db, user, filters)
        totals = db.execute(f"""SELECT COUNT(*) AS total, COUNT(CASE WHEN status='success' THEN 1 END) AS successful,
              COUNT(CASE WHEN severity='error' THEN 1 END) AS failed,
              COUNT(CASE WHEN severity='warning' THEN 1 END) AS warnings
              FROM audit_event WHERE {where}""", args).fetchone()
        running = db.execute(f"""SELECT COUNT(DISTINCT a.build_run_id) FROM
            (SELECT * FROM audit_event WHERE {where}) a
            WHERE a.build_run_id IS NOT NULL AND a.event_type='pipeline.run_started'
            AND NOT EXISTS (SELECT 1 FROM audit_event b WHERE b.build_run_id=a.build_run_id
            AND b.event_id='job:' || a.build_run_id || ':terminal')""", args).fetchone()[0]
        return {"data": {**dict(totals), "active_executions": running}}


@router.get("/options", response_model=Result[dict])
def options(request: Request, user: CurrentUser):
    with catalog(request.app.state.config.storage_root) as db:
        audit.schema(db)
        existing = {row[0]: {"id": row[0], "name": audit.label(row[1]), "exists": True}
                    for row in db.execute("""SELECT w.id,w.name FROM workspace w
                        LEFT JOIN workspace_recovery r ON r.workspace_id=w.id
                        WHERE w.owner=? AND COALESCE(r.archived,0)=0 ORDER BY w.name LIMIT 500""", (user.username,))}
        for key, name in db.execute("""SELECT workspace_id,MAX(workspace_name) FROM audit_event
                WHERE owner=? AND workspace_id IS NOT NULL GROUP BY workspace_id LIMIT 500""", (user.username,)):
            existing.setdefault(key, {"id": key, "name": name, "exists": False})
        return {"data": {"workspaces": list(existing.values()), "projects": _project_options(db, user.username),
                         "stages": [{"id": key, "name": name} for key, name in audit.STAGE_NAMES.items()]}}


@router.get("/build-runs", response_model=Result[Page[dict]])
def runs(request: Request, user: CurrentUser, filters: Annotated[Filters, Query()]):
    with catalog(request.app.state.config.storage_root) as db:
        where, args = _read(db, user, filters)
        query = f"SELECT DISTINCT build_run_id FROM audit_event WHERE {where} AND build_run_id IS NOT NULL"
        total = db.execute(f"""SELECT COUNT(*) FROM audit_event started JOIN ({query}) matched
            ON matched.build_run_id=started.build_run_id
            WHERE started.event_type='pipeline.run_started' AND started.owner=?""", [*args, user.username]).fetchone()[0]
        direction = "ASC" if filters.sort == "oldest" else "DESC"
        rows = db.execute(f"""SELECT started.*, terminal.timestamp_utc AS finished_at,
            terminal.status AS final_status, terminal.duration_ms AS final_duration, terminal.payload AS final_payload
            FROM audit_event started JOIN ({query}) matched ON matched.build_run_id=started.build_run_id
            LEFT JOIN audit_event terminal ON terminal.event_id='job:'||started.build_run_id||':terminal'
            WHERE started.event_type='pipeline.run_started' AND started.owner=?
            ORDER BY started.timestamp_utc {direction},started.event_id {direction} LIMIT ? OFFSET ?""",
            [*args, user.username, filters.limit, filters.offset])
        return {"data": {"items": [{
            **_event({key: row[key] for key in row.keys() if not key.startswith("final_") and key != "finished_at"}),
            "finished_at": row["finished_at"], "status": row["final_status"] or "running",
            "duration_ms": row["final_duration"],
            "results": json.loads(row["final_payload"])["metadata"] if row["final_payload"] else {},
        } for row in rows], "total": total, "offset": filters.offset, "limit": filters.limit}}


@router.get("/export/{format_name}")
def export(format_name: Literal["csv", "json"], request: Request, user: CurrentUser, filters: Annotated[Filters, Query()]):
    with catalog(request.app.state.config.storage_root) as db:
        where, args = _read(db, user, filters)
        rows = list(map(_event, db.execute(
            f"SELECT * FROM audit_event WHERE {where} ORDER BY {ORDER[filters.sort]} LIMIT ?", [*args, EXPORT_LIMIT + 1])))
    truncated = len(rows) > EXPORT_LIMIT
    rows = rows[:EXPORT_LIMIT]
    headers = {"Content-Disposition": f'attachment; filename="audit-log.{format_name}"',
               "X-Audit-Export-Truncated": str(truncated).lower()}
    if format_name == "json":
        return Response(json.dumps({"exported_at": audit.now(), "truncated": truncated,
            "filters": filters.model_dump(mode="json", exclude_none=True, exclude={"offset", "limit", "q", "actor", "event_type"}),
            "search_applied": bool(filters.q), "events": rows}),
            media_type="application/json", headers=headers)
    target = io.StringIO()
    fields = ["event_id", "timestamp_utc", "event_type", "category", "severity", "status", "workspace_name",
              "actor_id", "stage_name", "build_run_id", "project_id", "graph_version_id", "duration_ms",
              "correlation_id", "message", "error_code", "metadata", "before_state", "after_state"]
    writer = csv.writer(target)
    writer.writerow(fields)
    for row in rows:
        cells = [json.dumps(row[key], ensure_ascii=False) if isinstance(row.get(key), (dict, list)) else row.get(key)
                 for key in fields]
        writer.writerow(["'" + cell if isinstance(cell, str) and (cell.lstrip().startswith(("=", "+", "-", "@"))
                         or cell.startswith(("\t", "\r", "\n"))) else cell for cell in cells])
    return Response(target.getvalue(), media_type="text/csv", headers=headers)
