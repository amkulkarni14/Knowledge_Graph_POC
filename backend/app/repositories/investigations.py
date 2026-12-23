"""Workspace-scoped persisted investigation configurations (no graph/result copies)."""
import json
from uuid import uuid4
from backend.app.exceptions.handlers import ApiError
from backend.app.repositories.library import catalog
from backend.app.repositories.workspace_recovery import digest, utc_now

VERSION = 1


def _schema(db):
    db.execute("""CREATE TABLE IF NOT EXISTS investigations (
        id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL, version INTEGER NOT NULL,
        name TEXT NOT NULL, description TEXT NOT NULL, payload TEXT NOT NULL,
        fingerprint TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
        UNIQUE(workspace_id, name)
    )""")


def _clean(payload):
    if not isinstance(payload, dict):
        raise ApiError(422, "invalid_investigation", "Investigation state must be an object")
    # Persist references and controls only; never accept result blobs or credentials.
    forbidden = {"results", "answer", "credentials", "password", "token", "secret"}
    clean = {key: value for key, value in payload.items() if key.casefold() not in forbidden}
    return json.loads(json.dumps(clean, ensure_ascii=False))


def create(root, workspace_id, name, description="", payload=None):
    if not isinstance(name, str) or not name.strip() or len(name) > 200:
        raise ApiError(422, "invalid_investigation_name", "A non-empty investigation name is required")
    state = _clean(payload or {})
    now = utc_now()
    item_id = str(uuid4())
    record = {"id": item_id, "workspace_id": str(workspace_id), "version": VERSION,
              "name": name.strip(), "description": description or "", "state": state,
              "created_at": now, "updated_at": now}
    with catalog(root) as db:
        _schema(db)
        try:
            db.execute("INSERT INTO investigations VALUES (?,?,?,?,?,?,?,?,?)",
                       (item_id, str(workspace_id), VERSION, record["name"], record["description"],
                        json.dumps(state, sort_keys=True), digest(state), now, now))
        except Exception as error:
            if "UNIQUE" in str(error).upper():
                raise ApiError(409, "investigation_exists", "An investigation with this name already exists") from None
            raise
    return record


def _row(row):
    if row is None:
        return None
    return {"id": row[0], "workspace_id": row[1], "version": row[2], "name": row[3],
            "description": row[4], "state": json.loads(row[5]), "fingerprint": row[6],
            "created_at": row[7], "updated_at": row[8]}


def get(root, workspace_id, investigation_id):
    with catalog(root) as db:
        _schema(db)
        return _row(db.execute("SELECT * FROM investigations WHERE workspace_id=? AND id=?",
                              (str(workspace_id), str(investigation_id))).fetchone())


def list_all(root, workspace_id):
    with catalog(root) as db:
        _schema(db)
        return [_row(row) for row in db.execute("SELECT * FROM investigations WHERE workspace_id=? ORDER BY updated_at DESC,id",
                                                (str(workspace_id),)).fetchall()]


def update(root, workspace_id, investigation_id, *, name=None, description=None, payload=None, expected_fingerprint=None):
    existing = get(root, workspace_id, investigation_id)
    if existing is None:
        raise ApiError(404, "investigation_not_found", "Investigation does not exist in this workspace")
    state = _clean(payload) if payload is not None else existing["state"]
    if expected_fingerprint and expected_fingerprint != existing["fingerprint"]:
        raise ApiError(409, "stale_investigation", "Investigation was modified by another request")
    name = (name.strip() if isinstance(name, str) else existing["name"])
    description = description if description is not None else existing["description"]
    now = utc_now()
    with catalog(root) as db:
        _schema(db)
        db.execute("UPDATE investigations SET name=?,description=?,payload=?,fingerprint=?,updated_at=? WHERE workspace_id=? AND id=?",
                   (name, description or "", json.dumps(state, sort_keys=True), digest(state), now,
                    str(workspace_id), str(investigation_id)))
    return get(root, workspace_id, investigation_id)


def delete(root, workspace_id, investigation_id):
    with catalog(root) as db:
        _schema(db)
        result = db.execute("DELETE FROM investigations WHERE workspace_id=? AND id=?",
                            (str(workspace_id), str(investigation_id)))
        if result.rowcount == 0:
            raise ApiError(404, "investigation_not_found", "Investigation does not exist in this workspace")


def restore(root, workspace_id):
    """Return saved configuration and annotate missing references without mutating it."""
    items = list_all(root, workspace_id)
    for item in items:
        state = item["state"]
        item["recovery"] = {"version_supported": item["version"] == VERSION,
                             "snapshot_reference_present": bool(state.get("snapshot")),
                             "requires_revalidation": True}
    return items
