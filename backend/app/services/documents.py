"""Durable local document jobs and an adapter for the existing build pipeline."""
from contextlib import closing, contextmanager
from datetime import datetime, timezone
from hashlib import sha256
import json
import os
import re
from pathlib import Path
import sqlite3
import subprocess
import sys
from threading import Event, Thread
from time import time

from kg_pipeline.core.schema_models import ColumnInfo, ForeignKey, SchemaCatalog, TableInfo
from kg_pipeline.preprocessing.connectors.sample_source import SampleSource
from backend.app.exceptions.handlers import ApiError
from backend.app.services.document_parser import MAX_BLOCKS, extract, redact
from backend.app.services.canonical_knowledge import KnowledgeDocument, transform, transform_chunks

DB = "documents.sqlite3"
LEASE_SECONDS = 60
PARSE_SECONDS = 20
MAX_DOCUMENTS = int(os.environ.get("KG_DOCUMENT_MAX_FILES", "100"))
MAX_UPLOAD_FILES = int(os.environ.get("KG_DOCUMENT_MAX_UPLOAD_FILES", "100"))
MAX_DOCUMENT_BYTES = int(os.environ.get("KG_DOCUMENT_MAX_MB", "20")) * 1024 * 1024
MAX_UPLOAD_BYTES = int(os.environ.get("KG_DOCUMENT_MAX_UPLOAD_MB", "2048")) * 1024 * 1024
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
        columns = {row[1] for row in db.execute("PRAGMA table_info(documents)")}
        if "knowledge_error" not in columns:
            db.execute("ALTER TABLE documents ADD COLUMN knowledge_error TEXT")
        yield db


def register(session, uploads):
    workspace = str(session.id)
    items = []
    with database(session.root.parent) as db:
        db.execute("BEGIN IMMEDIATE")
        count = db.execute("SELECT count(*) FROM documents WHERE workspace = ?", (workspace,)).fetchone()[0]
        if len(uploads) > MAX_UPLOAD_FILES:
            raise ApiError(413, "upload_file_limit", f"Upload at most {MAX_UPLOAD_FILES} files at a time.")
        if sum(len(content) for _, _, content in uploads) > MAX_UPLOAD_BYTES:
            raise ApiError(413, "upload_size_limit", "The aggregate upload exceeds the configured limit.")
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
        items = [dict(row) for row in db.execute(
            f"SELECT {FIELDS} FROM documents WHERE workspace = ? ORDER BY name,id", (str(session.id),))]
    for item in items:
        if item["state"] == "ready":
            parsed = parsed_document(session, item["id"])
            knowledge = parsed.get("knowledge_json") or {}
            if knowledge:
                item["extraction_counts"] = {
                    "entities": len(knowledge.get("entities", [])),
                    "relationships": len(knowledge.get("relationships", [])),
                    "claims": len(knowledge.get("relationships", [])),
                }
            else:
                extracted = globals()["claims"](session, item["id"])
                item["extraction_counts"] = {"entities": len({(c.get("asset"), c.get("team")) for c in extracted}),
                                              "relationships": len({(c.get("asset"), c.get("team")) for c in extracted}),
                                              "claims": len(extracted)}
        else:
            item["extraction_counts"] = {"entities": 0, "relationships": 0, "claims": 0}
    return items


def all_claims(session):
    with database(session.root.parent) as db:
        ids = [row["id"] for row in db.execute(
            "SELECT id FROM documents WHERE workspace=? AND state='ready' ORDER BY name,id", (str(session.id),))]
    selection = {}
    for identity in ids:
        values = claims(session, identity)
        if values:
            selection[identity] = list(range(len(values)))
    if not selection:
        raise ApiError(422, "no_document_claims", "No entities or relationships were extracted from the uploaded documents.")
    return selection


def persisted_manifest(root, workspace_id):
    """Return the canonical claim manifest for a durable document workspace."""
    with database(root) as db:
        ids = [row["id"] for row in db.execute(
            "SELECT id FROM documents WHERE workspace=? AND state='ready'", (str(workspace_id),))]
    manifest = {}
    for identity in ids:
        with database(root) as db:
            parsed = db.execute("SELECT parsed FROM documents WHERE workspace=? AND id=?",
                                (str(workspace_id), identity)).fetchone()[0]
        knowledge = json.loads(parsed or "{}").get("knowledge_json")
        if knowledge:
            manifest[identity] = list(range(len(KnowledgeDocument.model_validate(knowledge).relationships)))
    return manifest


def orphan_exists(root, workspace_id):
    with database(root) as db:
        return db.execute("SELECT 1 FROM documents WHERE workspace=? LIMIT 1", (str(workspace_id),)).fetchone() is not None


def cancel(session, identity):
    with database(session.root.parent) as db:
        key = (str(session.id), identity)
        updated = db.execute("""UPDATE documents SET state='cancelled', lease=0
            WHERE workspace=? AND id=? AND state IN ('queued','processing')""", key)
        if not updated.rowcount:
            raise ApiError(409, "document_not_cancellable", "Only queued or processing documents can be cancelled.")


def retry(session, identity):
    with database(session.root.parent) as db:
        updated = db.execute("""UPDATE documents SET state='queued', error=NULL, lease=0
            WHERE workspace=? AND id=? AND state IN ('failed','needs_ocr','cancelled')""",
                             (str(session.id), identity))
        if not updated.rowcount:
            raise ApiError(409, "document_not_retryable", "Only failed documents can be retried.")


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
    knowledge = parsed.get("knowledge_json")
    return {"total": len(blocks), "items": [
        {**block, "index": i, "text": redact(block["text"])[:4000],
         "locator": {key: redact(value) if isinstance(value, str) else value
                     for key, value in block["locator"].items()}}
        for i, block in enumerate(blocks[offset:offset + limit], offset)],
            "knowledge_json": knowledge,
            "entities": (knowledge or {}).get("entities", []) if isinstance(knowledge, dict) else [],
            "relationships": (knowledge or {}).get("relationships", []) if isinstance(knowledge, dict) else []}


def claims(session, identity):
    parsed = parsed_document(session, identity)
    if parsed.get("knowledge_json"):
        knowledge = KnowledgeDocument.model_validate(parsed["knowledge_json"])
        return [{"asset": edge.source, "team": edge.target, "relationship": edge.type,
                 "block": evidence.block, "start": 0, "end": len(evidence.quote),
                 "confidence": edge.confidence, "negated": edge.negated, "uncertain": edge.uncertain,
                 "evidence_id": f"{identity}:{index}", "extractor": "gemini-canonical-v1",
                 "extracted_at": parsed.get("extracted_at"), "evidence": redact(evidence.quote),
                 "locator": evidence.locator}
                for index, edge in enumerate(knowledge.relationships)
                for evidence in edge.evidence[:1]]
    legacy_claims = parsed.get("claims") or extract(parsed.get("blocks", []))
    return [
        {**claim, "evidence_id": f"{identity}:{i}", "extractor": "asset-team-v1",
         "extracted_at": parsed.get("extracted_at"),
         "evidence": redact(parsed["blocks"][claim["block"]]["text"][claim["start"]:claim["end"]])}
        for i, claim in enumerate(legacy_claims)
    ]


def evidence(session, identity, index):
    parsed = parsed_document(session, identity)
    legacy_claims = parsed.get("claims") or extract(parsed.get("blocks", []))
    if not 0 <= index < len(legacy_claims):
        raise ApiError(404, "evidence_not_found", "This evidence is unavailable in the workspace.")
    claim = legacy_claims[index]
    block = parsed["blocks"][claim["block"]]
    return {"document_id": identity, **claim, "extractor": "asset-team-v1",
            "extracted_at": parsed.get("extracted_at"),
            "locator": {k: redact(v) if isinstance(v, str) else v for k, v in block["locator"].items()},
            "text": redact(block["text"][claim["start"]:claim["end"]])}


def claim_next(root):
    lease = time() + LEASE_SECONDS
    with database(root) as db:
        db.execute("BEGIN IMMEDIATE")
        row = db.execute("""SELECT workspace,id,name,content,format FROM documents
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
        # Reuse canonical extraction already cached for this content hash in another
        # workspace. This keeps uploads semantic without re-calling the provider.
        with database(root) as db:
            cached = db.execute(
                "SELECT parsed FROM documents WHERE id=? AND parsed IS NOT NULL "
                "AND parsed LIKE '%knowledge_json%' LIMIT 1", (row["id"],)
            ).fetchone()
        if cached:
            cached_payload = json.loads(cached[0] or "{}")
            if cached_payload.get("knowledge_json"):
                result["knowledge_json"] = cached_payload["knowledge_json"]
        if not result.get("knowledge_json"):
            try:
                semantic = transform(
                    "Transform the document into validated canonical knowledge JSON. "
                    "Extract only facts supported by exact evidence; preserve provenance, "
                    "confidence, negation, uncertainty and temporal qualifiers.",
                    row["id"], result.get("blocks", []),
                    {"name": row["name"], "format": row["format"]})
                result["knowledge_json"] = semantic.model_dump(mode="json")
            except Exception as exc:
                result = {"error": f"semantic_extraction_failed: {str(exc)[:400]}"}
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


def reprocess(session, force=False):
    """Transform stored parsed documents, using the content hash as the cache key."""
    instruction = ("Transform the supplied document into the canonical knowledge JSON schema. "
                   "Extract only facts supported by the text. Preserve exact evidence quotes and block indexes. "
                   "Use generic entity and relationship types; never invent domain rules or facts. "
                   "Do not include sensitive values that the privacy policy would redact.")
    with database(session.root.parent) as db:
        rows = db.execute("SELECT id,name,format,parsed FROM documents WHERE workspace=? AND state='ready'",
                          (str(session.id),)).fetchall()
    results = []
    for row in rows:
        parsed = json.loads(row[3] or "{}")
        if parsed.get("knowledge_json") and not force:
            results.append({"id": row[0], "state": "cached"})
            continue
        try:
            try:
                result = transform(instruction, row[0], parsed.get("blocks", []), {"name": row[1], "format": row[2]})
            except Exception:
                if parsed.get("knowledge_json") and not force:
                    raise
                result = transform_chunks(instruction, row[0], parsed.get("blocks", []),
                                          {"name": row[1], "format": row[2]}, chunk_size=40)
            parsed["knowledge_json"] = result.model_dump(mode="json")
            with database(session.root.parent) as db:
                db.execute("UPDATE documents SET parsed=?, knowledge_error=NULL WHERE workspace=? AND id=?",
                           (json.dumps(parsed), str(session.id), row[0]))
            results.append({"id": row[0], "state": "completed", "entities": len(result.entities),
                            "relationships": len(result.relationships)})
        except Exception as error:
            with database(session.root.parent) as db:
                db.execute("UPDATE documents SET knowledge_error=? WHERE workspace=? AND id=?",
                           (str(error)[:500], str(session.id), row[0]))
            results.append({"id": row[0], "state": "failed", "error": str(error)[:500]})
    return results


def document_source(session, manifest):
    """Expose canonical semantic types and relationships as dynamic read-only tables."""
    rows, entities, relationships = {}, {}, {}
    def type_key(value):
        return re.sub(r"[^a-z0-9]+", "_", re.sub(r"(?<=[a-z0-9])(?=[A-Z])", "_", value).casefold()).strip("_")
    def identity_token(value, entity_type=None):
        token = re.sub(r"[^a-z0-9]", "", str(value).casefold())
        type_token = re.sub(r"[^a-z0-9]", "", str(entity_type or "").casefold())
        if type_token and token.startswith(type_token + "s") and token != type_token + "s":
            token = token[len(type_token) + 1:]
        elif type_token and token.startswith(type_token) and token != type_token:
            token = token[len(type_token):]
        return token
    def identity_key(entity):
        """Use stable, type-local semantic identifiers across document wording variants."""
        candidates = [entity.id]
        for name in ("identifier", "code", "name"):
            value = entity.properties.get(name)
            if value is not None:
                candidates.append(str(value))
        # Punctuation/case differences (INC-001, inc_001) must not create nodes.
        normalized = [identity_token(value, entity.type) for value in candidates if value]
        return normalized[0] if normalized else entity.id.casefold()
    def property_type(values):
        """Map observed canonical values to the pipeline's native column types."""
        values = [value for value in values if value is not None]
        if not values:
            return "text"
        if any(isinstance(value, (dict, list)) for value in values):
            return "jsonb"
        if all(isinstance(value, bool) for value in values):
            return "boolean"
        if all(isinstance(value, int) and not isinstance(value, bool) for value in values):
            return "bigint"
        if all(isinstance(value, (int, float)) and not isinstance(value, bool) for value in values):
            return "double precision"
        return "text"
    def semantic_metadata(item, document_id, item_id):
        """Keep canonical semantics in one graph-compatible, collision-safe envelope."""
        return {
            "canonical_id": item_id,
            "aliases": item.properties.get("aliases", item.properties.get("alias", []))
                if isinstance(item.properties.get("aliases", item.properties.get("alias", [])), list) else
                [item.properties.get("aliases", item.properties.get("alias"))],
            "evidence": [e.model_dump(mode="json") for e in item.evidence],
            "lineage": {"document_id": document_id, "source": "canonical-knowledge/v1"},
            "confidence": item.confidence,
            "negated": item.negated,
            "uncertain": item.uncertain,
            "temporal": item.temporal,
        }
    for identity in sorted(manifest):
        parsed = parsed_document(session, identity)
        knowledge = KnowledgeDocument.model_validate(parsed.get("knowledge_json", {}))
        entity_types = {identity_key(entity): entity.type for entity in knowledge.entities}
        for entity in knowledge.entities:
            key = (type_key(entity.type), identity_key(entity))
            evidence_refs = [f"{identity}:{index}:{e.block}" for index, e in enumerate(entity.evidence)]
            record = entities.setdefault(key, {"entity_id": key[1], "entity_type": entity.type,
                                                "source_key": entity.id, **entity.properties,
                                                "evidence_id": evidence_refs[0], "evidence_ids": ",".join(evidence_refs),
                                                "__kg_metadata": semantic_metadata(entity, identity, entity.id)})
            # Merge non-null typed properties and retain all source evidence references.
            for name, value in entity.properties.items():
                if value is not None and record.get(name) in (None, ""):
                    record[name] = value
            metadata = record["__kg_metadata"]
            metadata["evidence"].extend(e.model_dump(mode="json") for e in entity.evidence)
            metadata["evidence"] = list({json.dumps(item, sort_keys=True): item for item in metadata["evidence"]}.values())
            metadata["lineage"]["documents"] = sorted(set(metadata["lineage"].get("documents", [identity]) + [identity]))
            for ref in evidence_refs:
                if ref not in str(record.get("evidence_ids", "")).split(","):
                    record["evidence_ids"] = ",".join(filter(None, [record.get("evidence_ids"), ref]))
            aliases = entity.properties.get("aliases", entity.properties.get("alias", []))
            aliases = aliases if isinstance(aliases, list) else [aliases]
            existing_aliases = record.get("aliases") or []
            existing_aliases = existing_aliases if isinstance(existing_aliases, list) else [existing_aliases]
            record["aliases"] = sorted(set(filter(None, [*existing_aliases, *aliases])))
        for relation in knowledge.relationships:
            source_type = next((entity.type for entity in knowledge.entities
                                if identity_token(relation.source, entity.type) == identity_key(entity)), "entity")
            target_type = next((entity.type for entity in knowledge.entities
                                if identity_token(relation.target, entity.type) == identity_key(entity)), "entity")
            source_id = identity_token(relation.source, source_type)
            target_id = identity_token(relation.target, target_type)
            semantic_key = sha256(json.dumps({"id": relation.id, "properties": relation.properties,
                                               "temporal": relation.temporal, "negated": relation.negated,
                                               "uncertain": relation.uncertain}, sort_keys=True, default=str).encode()).hexdigest()[:16]
            key = (type_key(relation.type), source_id, target_id, semantic_key)
            evidence_refs = [f"{identity}:{index}:{e.block}" for index, e in enumerate(relation.evidence)]
            if key not in relationships:
                relationships[key] = {"relationship_id": f"{type_key(relation.type)}:{source_id}:{target_id}:{semantic_key}",
                                      "original_relationship_id": relation.id, "relationship_type": relation.type,
                                      "source_type": source_type, "target_type": target_type,
                                      "source_id": source_id, "target_id": target_id,
                                      **relation.properties, "evidence_id": evidence_refs[0],
                                      "evidence_ids": ",".join(evidence_refs),
                                      "__kg_metadata": semantic_metadata(relation, identity, relation.id)}
            else:
                metadata = relationships[key]["__kg_metadata"]
                metadata["evidence"].extend(e.model_dump(mode="json") for e in relation.evidence)
                metadata["evidence"] = list({json.dumps(item, sort_keys=True): item for item in metadata["evidence"]}.values())
                metadata["lineage"]["documents"] = sorted(set(metadata["lineage"].get("documents", [identity]) + [identity]))
                relationships[key]["evidence_ids"] = ",".join(dict.fromkeys(
                    filter(None, [relationships[key].get("evidence_ids"), *evidence_refs])))
    if not relationships:
        raise ApiError(422, "no_document_claims", "No validated semantic relationships are available.")
    entity_types = sorted({key[0] for key in entities})
    for entity_type in entity_types:
        suffix = entity_type or "entity"
        table = f"docs.entity_{suffix}"
        values = [row for (kind, _), row in entities.items() if kind == entity_type]
        rows.setdefault(table, []).extend(values)
    for key, value in relationships.items():
        source_suffix = type_key(value["source_type"])
        target_suffix = type_key(value["target_type"])
        rows.setdefault(f"docs.relationship_{key[0]}__{source_suffix}__{target_suffix}", []).append(value)
    tables = {}
    for table, values in rows.items():
        if not values:
            continue
        keys = ["relationship_id"] if table.startswith("docs.relationship_") else ["entity_id"]
        columns = {key: ColumnInfo(name=key, pg_type="text", nullable=False) for key in keys}
        for value in values:
            for key in value:
                if key not in columns:
                    columns[key] = ColumnInfo(name=key, pg_type=property_type([row.get(key) for row in values]), nullable=True)
        foreign_keys = []
        if table.startswith("docs.relationship_") and values:
            sample = values[0]
            foreign_keys = [
                ForeignKey(columns=["source_id"], ref_table=f"docs.entity_{type_key(sample['source_type'])}", ref_columns=["entity_id"]),
                ForeignKey(columns=["target_id"], ref_table=f"docs.entity_{type_key(sample['target_type'])}", ref_columns=["entity_id"]),
            ]
        tables[table] = TableInfo(name=table, primary_key=keys, columns=columns, foreign_keys=foreign_keys)
    return SampleSource(SchemaCatalog(tables=tables, source_name="Canonical document knowledge", source_type="documents"), rows)
