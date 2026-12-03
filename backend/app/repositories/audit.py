"""Append-only audit history in the existing durable workspace library."""
import hashlib
import json
import logging
import re
from datetime import datetime, timezone
from uuid import uuid4

from kg_pipeline.core.context import STAGES

from backend.app.repositories.library import catalog

logger = logging.getLogger(__name__)
STAGE_NAMES = {item["no"]: item["title"] for item in STAGES}
ACTIVE = {"queued", "running", "publishing", "cancelling"}


def now():
    return datetime.now(timezone.utc).isoformat(timespec="microseconds")


def normalize_time(value):
    return datetime.fromisoformat(value).astimezone(timezone.utc).isoformat(timespec="microseconds")


def schema(db):
    db.execute("""CREATE TABLE IF NOT EXISTS audit_event (
        event_id TEXT PRIMARY KEY, timestamp_utc TEXT NOT NULL,
        category TEXT NOT NULL, event_type TEXT NOT NULL, severity TEXT NOT NULL, status TEXT NOT NULL,
        owner TEXT, actor_id TEXT, workspace_id TEXT, workspace_name TEXT, project_id TEXT,
        graph_version_id TEXT, build_run_id TEXT, stage_id INTEGER, correlation_id TEXT NOT NULL,
        duration_ms INTEGER, payload TEXT NOT NULL
    )""")
    for name, columns in (
        ("owner_time", "owner, timestamp_utc"), ("workspace_time", "workspace_id, timestamp_utc"),
        ("project_time", "project_id, timestamp_utc"), ("run_time", "build_run_id, timestamp_utc"),
        ("category_status", "category, status, timestamp_utc"), ("actor_time", "actor_id, timestamp_utc"),
    ):
        db.execute(f"CREATE INDEX IF NOT EXISTS audit_{name} ON audit_event ({columns})")


def label(value):
    if not isinstance(value, str) or not value:
        return None
    if (len(value) > 120 or not re.fullmatch(r"[\w .&()'\-]+", value)
            or re.search(r"(?i)password|secret|token|api.?key|AKIA|ASIA|[a-z0-9_-]{28,}|(?:\d[ -]?){7,}", value)):
        return "[redacted]"
    return value


def append(db, *, event_type, category, message, severity="info", status="success", event_id=None,
           timestamp=None, owner=None, actor=None, workspace_id=None, workspace_name=None,
           project=None, version=None, run=None, stage=None, correlation=None, duration=None,
           metadata=None, before=None, after=None, error_code=None, dedup_after=None):
    event_id = event_id or str(uuid4())
    if dedup_after and db.execute("""SELECT 1 FROM audit_event WHERE owner=? AND event_type=?
        AND workspace_id IS ? AND project_id IS ? AND graph_version_id IS ? AND status=? AND timestamp_utc>=? LIMIT 1""",
        (owner, event_type, workspace_id, project, version, status, dedup_after)).fetchone():
        return
    payload = {"message": message, "metadata": metadata or {},
               "before_state": before, "after_state": after,
               "error_code": error_code if isinstance(error_code, str) and re.fullmatch(r"[a-z_][a-z0-9_]{0,75}", error_code) else None}
    db.execute("INSERT OR IGNORE INTO audit_event VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)", (
        event_id, normalize_time(timestamp) if timestamp else now(), category, event_type, severity, status,
        owner, actor, workspace_id, label(workspace_name), project, version, run, stage,
        correlation or run or event_id, duration, json.dumps(payload, ensure_ascii=False),
    ))


def record(root, **event):
    try:
        with catalog(root) as db:
            schema(db)
            append(db, **event)
    except Exception:
        logger.warning("An audit event could not be stored", exc_info=False)


def _duration(start, end):
    if start and end:
        return max(0, round((datetime.fromisoformat(end) - datetime.fromisoformat(start)).total_seconds() * 1000))
    return None


def _metrics(result):
    if not isinstance(result, dict):
        return {}
    allowed = {"nodes", "edges", "relationships", "total_rows", "records", "merged", "quarantined",
               "warnings", "errors", "components", "entity_types", "relationship_types",
               "business_rules_applied", "processed"}
    metrics = {key: value for key, value in result.items() if key in allowed and type(value) is int}
    if isinstance(result.get("findings"), dict):
        metrics.update({f"{key}_findings": value for key, value in result["findings"].items()
                        if key in {"block", "warn", "quarantine"} and type(value) is int})
    if isinstance(result.get("tables"), dict) and "business_rules_applied" in result:
        tables = [value for value in result["tables"].values() if isinstance(value, dict)]
        metrics["table_rows_validated"] = sum(item.get("rows", 0) for item in tables)
        metrics["duplicate_primary_keys"] = sum(item.get("duplicate_primary_keys", 0) for item in tables)
    return metrics


SAFE_BUILD_EVENTS = {
    "Execution queued.": ("pipeline.queued", "queued", "info"),
    "Stage started.": ("pipeline.stage_started", "running", "info"),
    "Stage completed.": ("pipeline.stage_completed", "success", "success"),
    "Stage stopped before completion.": ("pipeline.stage_failed", "failed", "error"),
    "Stage interrupted.": ("pipeline.stage_interrupted", "interrupted", "warning"),
    "Stage skipped.": ("pipeline.stage_skipped", "skipped", "warning"),
    "Review the findings in the stage results.": ("pipeline.stage_warning", "warning", "warning"),
}


def import_job(db, workspace_id, workspace_name, owner, job, restart=False, published=None):
    if not isinstance(job, dict) or not isinstance(job.get("id"), str):
        return
    run = job["id"]
    common = dict(owner=owner, workspace_id=workspace_id, workspace_name=workspace_name,
                  run=run, category="pipeline")
    steps = {step["stage"]: step for step in job.get("steps", [])}
    for index, event in enumerate(job.get("events", [])):
        message = event.get("message")
        if message not in SAFE_BUILD_EVENTS or not event.get("time"):
            continue
        kind, status, severity = SAFE_BUILD_EVENTS[message]
        stage = event.get("stage")
        step = steps.get(stage, {})
        terminal = status not in {"queued", "running"}
        append(db, **common, event_id=f"job:{run}:{index}", timestamp=event["time"], event_type=kind,
               message=message, status=status, severity=severity, stage=stage,
               duration=step.get("duration_ms") if terminal else None,
               metadata=_metrics(step.get("result")) if terminal else None)
    started = job.get("started_at")
    if started:
        append(db, **common, event_id=f"job:{run}:run", timestamp=started, event_type="pipeline.run_started",
               message="Build run recorded.", status="running",
               metadata={"stage_count": len(steps)} if steps else None)
    final = job.get("status")
    finished = job.get("finished_at")
    if restart and final in ACTIVE:
        final, finished = "interrupted", now()
    if finished and final in {"completed", "failed", "blocked", "cancelled", "interrupted"}:
        severity = "success" if final == "completed" else "warning" if final in {"cancelled", "interrupted"} else "error"
        metrics = {}
        for step in steps.values():
            if step.get("status") == "completed":
                metrics.update(_metrics(step.get("result")))
        if steps:
            metrics["completed_stages"] = sum(step.get("status") == "completed" for step in steps.values())
            metrics["total_stages"] = len(steps)
        error_code = (job.get("error") or {}).get("code")
        publication = 16 in steps or job.get("stage") == 16
        append(db, **common, event_id=f"job:{run}:terminal", timestamp=finished,
               event_type=f"{'publication' if publication else 'pipeline'}.{final}",
               status="success" if final == "completed" else final,
               severity=severity, message=f"{'Graph publication' if publication else 'Build run'} {final}.",
               stage=job.get("stage"), metadata=metrics,
               project=published.get("project_id") if published and published.get("version_id") == run else None,
               version=run if published and published.get("version_id") == run else None,
               error_code=error_code if isinstance(error_code, str) and re.fullmatch(r"[a-z_]{1,60}", error_code) else None,
               duration=_duration(started, finished) if final != "interrupted" else None)


def initialize(root):
    from backend.app.repositories.workspace_recovery import _schema, decode

    with catalog(root) as db:
        schema(db)
        _schema(db)
        rows = db.execute("""SELECT w.id,w.name,r.version,r.payload,r.fingerprint,r.updated_at,w.owner
            FROM workspace w JOIN workspace_recovery r ON w.id=r.workspace_id WHERE r.archived=0""")
        for row in rows:
            payload, state = decode(row[:6])
            if state == "saved":
                try:
                    import_job(db, row[0], row[1], row[6], payload.get("job"),
                               restart=True, published=payload.get("published_build"))
                except (ValueError, TypeError, KeyError):
                    logger.warning("Unreadable historical audit entry skipped")


def checkpoint(db, session, updated, fingerprint):
    schema(db)
    key = hashlib.sha256(f"{session.id}:{fingerprint}".encode()).hexdigest()
    append(db, event_id=f"checkpoint:{key}", timestamp=updated, owner=session.owner,
           workspace_id=str(session.id), workspace_name=session.name,
           category="system", event_type="workspace.checkpoint", message="Workspace checkpoint saved.")
    import_job(db, str(session.id), session.name, session.owner, session.job, published=session.published_build)
