"""Durable local document jobs and an adapter for the existing build pipeline."""
from contextlib import closing, contextmanager
from datetime import datetime, timezone
from hashlib import sha256
import json
import os
from pathlib import Path
import sqlite3
import subprocess
import sys
from threading import Event, Thread
from time import time

from kg_pipeline.core.schema_models import ColumnInfo, ForeignKey, SchemaCatalog, TableInfo
from kg_pipeline.preprocessing.connectors.sample_source import SampleSource
from backend.app.exceptions.handlers import ApiError
from backend.app.services.document_parser import MAX_BLOCKS, redact

DB = "documents.sqlite3"
LEASE_SECONDS = 60
PARSE_SECONDS = 20
MAX_DOCUMENTS = 20
PARSER = Path(__file__).with_name("document_parser.py")
FIELDS = "id, name, format, state, error"


@contextmanager
def database(root):
    root.mkdir(parents=True, exist_ok=True)
    with closing(sqlite3.connect(root / DB, timeout=5)) as db, db:
        db.row_factory = sqlite3.Row
        db.execute("""CREATE TABLE IF NOT EXISTS documents (
            workspace TEXT NOT NULL, id TEXT NOT NULL, name TEXT NOT NULL, format TEXT NOT NULL,
            content BLOB NOT NULL, state TEXT NOT NULL DEFAULT 'queued', error TEXT,
            lease REAL NOT NULL DEFAULT 0, parsed TEXT,
            PRIMARY KEY(workspace, id)
        )""")
        yield db


def register(session, uploads):
    workspace = str(session.id)
    items = []
    with database(session.root.parent) as db:
        db.execute("BEGIN IMMEDIATE")
        count = db.execute("SELECT count(*) FROM documents WHERE workspace = ?", (workspace,)).fetchone()[0]
        for name, kind, content in uploads:
            identity = sha256(content).hexdigest()
            key = (workspace, identity)
            existing = db.execute(f"SELECT {FIELDS} FROM documents WHERE workspace = ? AND id = ?", key).fetchone()
            if existing:
                items.append({**dict(existing), "duplicate": True})
                continue
            if count >= MAX_DOCUMENTS:
                raise ApiError(422, "document_limit", "This pilot supports up to 20 distinct documents per workspace.")
            db.execute("INSERT INTO documents(workspace,id,name,format,content) VALUES (?,?,?,?,?)",
                       (*key, name, kind, content))
            items.append({"id": identity, "name": name, "format": kind, "state": "queued", "error": None,
                          "duplicate": False})
            count += 1
    return items


def listing(session):
    with database(session.root.parent) as db:
        return [dict(row) for row in db.execute(
            f"SELECT {FIELDS} FROM documents WHERE workspace = ? ORDER BY name,id", (str(session.id),))]


def cancel(session, identity):
    with database(session.root.parent) as db:
        key = (str(session.id), identity)
        updated = db.execute("""UPDATE documents SET state='cancelled', lease=0
            WHERE workspace=? AND id=? AND state IN ('queued','processing')""", key)
        if not updated.rowcount:
            raise ApiError(409, "document_not_cancellable", "Only queued or processing documents can be cancelled.")


def parsed_document(session, identity):
    with database(session.root.parent) as db:
        row = db.execute("SELECT state,parsed FROM documents WHERE workspace = ? AND id = ?",
                         (str(session.id), identity)).fetchone()
    if row is None:
        raise ApiError(404, "document_not_found", "This document is unavailable in the workspace.")
    if row["state"] != "ready":
        raise ApiError(409, "document_not_ready", "Wait until the document has finished processing.")
    return json.loads(row["parsed"])


def preview(session, identity, offset, limit):
    parsed = parsed_document(session, identity)
    blocks = parsed["blocks"]
    return {"total": len(blocks), "items": [
        {**block, "index": i, "text": redact(block["text"])[:4000],
         "locator": {key: redact(value) if isinstance(value, str) else value
                     for key, value in block["locator"].items()}}
        for i, block in enumerate(blocks[offset:offset + limit], offset)]}


def claims(session, identity):
    parsed = parsed_document(session, identity)
    return [
        {**claim, "evidence_id": f"{identity}:{i}", "extractor": "asset-team-v1",
         "extracted_at": parsed.get("extracted_at"),
         "evidence": redact(parsed["blocks"][claim["block"]]["text"][claim["start"]:claim["end"]])}
        for i, claim in enumerate(parsed["claims"])
    ]


def evidence(session, identity, index):
    parsed = parsed_document(session, identity)
    if not 0 <= index < len(parsed["claims"]):
        raise ApiError(404, "evidence_not_found", "This evidence is unavailable in the workspace.")
    claim = parsed["claims"][index]
    block = parsed["blocks"][claim["block"]]
    return {"document_id": identity, **claim, "extractor": "asset-team-v1",
            "extracted_at": parsed.get("extracted_at"),
            "locator": {k: redact(v) if isinstance(v, str) else v for k, v in block["locator"].items()},
            "text": redact(block["text"][claim["start"]:claim["end"]])}


def claim_next(root):
    lease = time() + LEASE_SECONDS
    with database(root) as db:
        db.execute("BEGIN IMMEDIATE")
        row = db.execute("""SELECT workspace,id,content,format FROM documents
            WHERE state = 'queued' OR (state = 'processing' AND lease < ?)
            ORDER BY rowid LIMIT 1""", (time(),)).fetchone()
        if row:
            db.execute("UPDATE documents SET state='processing', lease=? WHERE workspace=? AND id=?",
                       (lease, row["workspace"], row["id"]))
    return row, lease


def process_next(root):
    row, lease = claim_next(root)
    if not row:
        return False
    try:
        environment = {name: os.environ[name] for name in ("SYSTEMROOT", "WINDIR") if name in os.environ}
        process = subprocess.run([sys.executable, "-I", "-B", str(PARSER), row["format"]], env=environment,
                                 input=row["content"], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
                                 timeout=PARSE_SECONDS, check=True)
        result = json.loads(process.stdout)
        if "error" not in result and len(result["blocks"]) > MAX_BLOCKS:
            result = {"error": "content_limit"}
    except subprocess.TimeoutExpired:
        result = {"error": "parse_timeout"}
    except (OSError, subprocess.CalledProcessError, ValueError, KeyError, TypeError):
        result = {"error": "invalid_document"}
    error = result.get("error")
    if not error:
        result["extracted_at"] = datetime.now(timezone.utc).isoformat()
    state = "needs_ocr" if error == "needs_ocr" else "failed" if error else "ready"
    with database(root) as db:
        db.execute("""UPDATE documents SET state=?,error=?,parsed=?,lease=0
            WHERE workspace=? AND id=? AND state='processing' AND lease=?""",
                   (state, error, None if error else json.dumps(result), row["workspace"], row["id"], lease))
    return True


class DocumentWorker:
    def __init__(self, root):
        self.root = root
        self.stop = Event()
        self.thread = Thread(target=self.run, name="local-documents", daemon=True)

    def run(self):
        while not self.stop.is_set():
            try:
                worked = (self.root / DB).exists() and process_next(self.root)
            except (OSError, sqlite3.Error):
                worked = False
            if not worked:
                self.stop.wait(0.5)

    def close(self):
        self.stop.set()
        self.thread.join()


def document_source(session, manifest):
    """Adapt confirmed assertions to read-only rows without changing structured connectors."""
    rows = {"docs.assets": [], "docs.teams": [], "docs.assignments": []}
    assets, teams, links = {}, {}, {}
    for identity, selections in sorted(manifest.items()):
        references = claims(session, identity)
        for index in sorted(selections):
            if not 0 <= index < len(references):
                raise ApiError(422, "invalid_claim", "Select existing claims from the workspace preview.")
            fact = references[index]
            asset, team, ref = fact["asset"], fact["team"], fact["evidence_id"]
            assets.setdefault(asset, ref)
            teams.setdefault(team, ref)
            links.setdefault((asset, team), ref)
    if not links:
        raise ApiError(422, "no_document_claims", "Review and select at least one extracted claim.")
    rows["docs.assets"] = [{"asset_id": k, "evidence_id": v} for k, v in assets.items()]
    rows["docs.teams"] = [{"team_id": k, "evidence_id": v} for k, v in teams.items()]
    rows["docs.assignments"] = [
        {"asset_id": a, "team_id": t, "evidence_id": v} for (a, t), v in links.items()]
    tables = {}
    for table, keys in (("docs.assets", ["asset_id"]), ("docs.teams", ["team_id"]),
                        ("docs.assignments", ["asset_id", "team_id"])):
        tables[table] = TableInfo(name=table, primary_key=keys, columns={
            key: ColumnInfo(name=key, pg_type="text", nullable=False) for key in [*keys, "evidence_id"]})
    tables["docs.assignments"].foreign_keys = [
        ForeignKey(columns=[key], ref_table=table, ref_columns=[key])
        for key, table in (("asset_id", "docs.assets"), ("team_id", "docs.teams"))]
    return SampleSource(SchemaCatalog(tables=tables, source_name="Reviewed document claims", source_type="documents"), rows)
