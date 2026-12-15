"""Account-scoped domain templates and ownership of durable workspace artifacts."""
import json
import sqlite3
from datetime import datetime, timezone
from contextlib import closing, contextmanager
from uuid import uuid4

from kg_pipeline.core.ontology_models import Ontology
from kg_pipeline.ontology_compiler.s09_ontology_repository import OntologyRepository, write_ontology


@contextmanager
def catalog(root):
    root.mkdir(parents=True, exist_ok=True)
    with closing(sqlite3.connect(root / "library.sqlite3")) as db, db:
        db.execute("""CREATE TABLE IF NOT EXISTS domain (
            id TEXT PRIMARY KEY, owner TEXT NOT NULL, payload TEXT NOT NULL
        )""")
        db.execute("""CREATE TABLE IF NOT EXISTS workspace (
            id TEXT PRIMARY KEY, owner TEXT NOT NULL, name TEXT NOT NULL
        )""")
        yield db


def register_workspace(root, workspace_id, owner, name):
    from backend.app.repositories import audit

    with catalog(root) as db:
        db.execute("INSERT INTO workspace VALUES (?, ?, ?)", (str(workspace_id), owner, name))
        audit.schema(db)
        audit.append(db, category="user", event_type="workspace.created", message="Workspace created.",
                     owner=owner, actor=owner, workspace_id=str(workspace_id), workspace_name=name, severity="success")


def ensure_workspace(root, workspace_id, owner, name):
    """Idempotently register a workspace recovered from a durable source artifact."""
    with catalog(root) as db:
        row = db.execute("SELECT owner FROM workspace WHERE id=?", (str(workspace_id),)).fetchone()
        if row:
            if row[0] != owner:
                raise ValueError("workspace owner mismatch")
            return False
        db.execute("INSERT INTO workspace VALUES (?, ?, ?)", (str(workspace_id), owner, name))
        return True


def create_domain(root, owner, domain):
    from backend.app.repositories import audit

    domain_id = str(uuid4())
    with catalog(root) as db:
        db.execute("INSERT INTO domain VALUES (?, ?, ?)", (domain_id, owner, domain.model_dump_json()))
        audit.schema(db)
        audit.append(db, category="change", event_type="domain.created", message="Domain created.",
                     owner=owner, actor=owner, stage=1, severity="success", metadata={"domain_id": domain_id})
    return {"id": domain_id, **domain.model_dump()}


def list_domains(root, owner):
    with catalog(root) as db:
        rows = db.execute("SELECT id, payload FROM domain WHERE owner = ?", (owner,)).fetchall()
    return sorted(({"id": key, **json.loads(payload)} for key, payload in rows),
                  key=lambda domain: (domain["name"].casefold(), domain["id"]))


def save_working_draft(root, ontology):
    directory = root / "working_drafts"
    directory.mkdir(parents=True, exist_ok=True)
    write_ontology(directory / f"{ontology.ontology_id}.json", ontology)


def list_ontologies(root, owner, workspace_id=None):
    with catalog(root) as db:
        workspaces = db.execute("""SELECT id, name FROM workspace WHERE owner = ?
                               AND (? IS NULL OR id = ?) ORDER BY name, id""",
                                (owner, str(workspace_id) if workspace_id else None, str(workspace_id))).fetchall()
    results = []
    for workspace_id, workspace_name in workspaces:
        workspace = root / workspace_id
        repository = workspace / "ontology_repo"
        ontologies = {}
        modified = {}
        if repository.is_dir():
            repo = OntologyRepository(repository)
            for ontology_id in repo.ontology_ids():
                versions = [repo.get(ontology_id, version) for version in reversed(repo.versions(ontology_id))]
                if versions:
                    ontologies[ontology_id] = (versions[0].name, [summary(item, item.version) for item in versions])
                    modified[ontology_id] = max(path.stat().st_mtime for path in (repository / ontology_id).glob("v*.json"))
        for path in sorted((workspace / "working_drafts").glob("*.json")):
            draft = Ontology.model_validate_json(path.read_text(encoding="utf-8"))
            _, versions = ontologies.get(draft.ontology_id, (draft.name, []))
            versions.append(summary(draft, None))
            ontologies[draft.ontology_id] = (draft.name, versions)
            modified[draft.ontology_id] = max(modified.get(draft.ontology_id, 0), path.stat().st_mtime)
        results.extend({"workspace_id": workspace_id, "workspace_name": workspace_name,
                        "ontology_id": ontology_id, "name": name, "versions": versions,
                        "updated_at": datetime.fromtimestamp(modified[ontology_id], timezone.utc).isoformat()}
                       for ontology_id, (name, versions) in ontologies.items())
    return results


def summary(ontology, version):
    return {"version": version, "status": ontology.status.value,
            "classes": len(ontology.classes), "relationships": len(ontology.relationships)}
