"""Append-only, privacy-safe synchronization execution history."""
from __future__ import annotations
import json, threading, uuid
from datetime import datetime, timezone
from pathlib import Path

_lock = threading.Lock()

def new_run_id() -> str:
    return f"sync-{datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%S%fZ')}-{uuid.uuid4().hex[:8]}"

def _path(root: Path, workspace: str) -> Path:
    safe = "".join(ch if ch.isalnum() or ch in "-_" else "_" for ch in str(workspace))
    return Path(root) / f"sync-history-{safe}.json"

def append(root: Path, workspace: str, entry: dict) -> dict:
    path = _path(root, workspace)
    with _lock:
        rows = json.loads(path.read_text(encoding="utf-8")) if path.exists() else []
        for item in rows:
            if item.get("run_id") == entry.get("run_id"):
                return item
        safe = {key: entry.get(key) for key in ("run_id", "status", "started_at", "finished_at", "duration_ms", "snapshot", "summary", "failure")}
        rows.append(safe)
        tmp = path.with_suffix(".tmp")
        tmp.write_text(json.dumps(rows, indent=2, sort_keys=True), encoding="utf-8")
        tmp.replace(path)
        return safe

def load(root: Path, workspace: str) -> list[dict]:
    path = _path(root, workspace)
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else []

def reconcile(root: Path, workspace: str, run: dict, current_snapshot: dict | None) -> dict:
    status = "completed" if run.get("snapshot") and run.get("snapshot") == current_snapshot else "interrupted"
    return append(root, workspace, {**run, "status": status, "snapshot": current_snapshot if status == "completed" else None})
