"""Disposable deterministic mixed structured/canonical-source acceptance path."""
from time import monotonic, sleep
import pytest
from fastapi.testclient import TestClient

from backend.app.services import documents
from backend.app.main import create_app
from backend.tests.helpers import login_headers, make_settings
from backend.tests.test_api import build, ok, scoped

@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("KG_GRAPH_AI_ENABLED", "true")
    with TestClient(create_app(make_settings(storage_root=tmp_path / "sessions"))) as value:
        value.headers.update(login_headers(value))
        yield value


def test_structured_and_document_sources_activate_as_one_composite(client, monkeypatch):
    from backend.app.services.canonical_knowledge import Evidence, Entity, KnowledgeDocument, Relationship
    def deterministic_overlap(instruction, document_id, blocks, metadata, **kwargs):
        evidence = Evidence(document_id=document_id, block=0, locator={"line": 1}, quote="Asset C1 belongs to Team T1.")
        return KnowledgeDocument(
            entities=[
                Entity(id="C1", type="Customer", properties={"aliases": ["canonical-c1"], "score": 20}, evidence=[evidence], confidence=.9),
                Entity(id="T1", type="Team", properties={"name": "Team One"}, evidence=[evidence], confidence=.8),
            ],
            relationships=[
                Relationship(id="r-1", type="ASSIGNED_TO", source="C1", target="T1", properties={"role": "primary"}, evidence=[evidence], confidence=.9),
                Relationship(id="r-2", type="ASSIGNED_TO", source="C1", target="T1", properties={"role": "backup"}, evidence=[evidence], confidence=.7),
            ],
        )
    monkeypatch.setattr(documents, "transform", deterministic_overlap)
    base = scoped(client, questions=["Which assets are assigned to teams?"])

    candidate = ok(client.post(base + "/sources/connections/upload", files=[
        ("files", ("customers.csv", b"id,alias,score\nC1,structured-c1,10\n", "text/csv")),
    ]))
    assets = ok(client.get(base + f"/sources/connections/{candidate['id']}/assets"))["items"]
    assert len(assets) == 1
    ok(client.post(base + f"/sources/connections/{candidate['id']}/select",
                   json={"assets": [assets[0]["id"]], "activate": False, "namespace": "structured"}))
    manifest = ok(client.get(base + "/sources/manifest"))
    assert manifest[0]["namespace"] == "structured"

    uploaded = ok(client.post(base + "/documents", files=[
        ("files", ("fixture.txt", b"Asset C1 belongs to Team T1.", "text/plain")),
    ]), 202)
    deadline = monotonic() + 15
    while monotonic() < deadline:
        rows = ok(client.get(base + "/documents"))
        if rows and rows[0]["state"] not in {"queued", "processing"}:
            break
        sleep(.1)
    assert rows[0]["state"] == "ready"
    identity = rows[0]["id"]
    ok(client.post(base + "/documents/activate", json={"claims": {identity: [0]}}))
    staged = ok(client.get(base + "/sources/manifest"))
    assert {item["mode"] for item in staged} == {"structured", "documents"}

    activated = ok(client.post(base + "/sources/manifest/activate"))
    assert activated["mode"] == "composite"
    schema = ok(client.get(base + "/sources/schema"))
    assert any(name.startswith("structured__") for name in schema)
    assert any(name.startswith("documents__") for name in schema)
    assert 2 in ok(client.get(base))["completed_stages"]
    ok(client.post(base + "/metadata/extract"))
    ok(client.post(base + "/metadata/analyze"))
    draft = ok(client.post(base + "/ontology/draft", json={"mode": "schema"}))
    ok(client.post(base + "/ontology/draft/save"))
    ok(client.post(base + "/ontology/suggestions/skip"))
    ok(client.post(base + "/ontology/review", json={"actor": "data.modeller"}))
    assert ok(client.post(base + "/ontology/validate"))["ok"]
    ok(client.post(base + "/ontology/approve", json={"author": "data.modeller", "reviewer": "reviewer.lead"}))
    report = build(client, base)
    assert report["ok"]
    graph = ok(client.get(base + "/graphs/data"))
    assert graph["total_nodes"] > 0 and graph["total_edges"] > 0
    snapshot = ok(client.post(base + "/graphs/snapshots", json={}))
    assert snapshot["nodes"] == graph["total_nodes"] and snapshot["edges"] == graph["total_edges"]
    reloaded = ok(client.get(base + "/graphs/data", params={"ontology_id": snapshot["ontology_id"], "build_id": snapshot["build_id"]}))
    assert (reloaded["total_nodes"], reloaded["total_edges"]) == (graph["total_nodes"], graph["total_edges"])
    customer_nodes = [node for node in reloaded["nodes"] if node.get("properties", {}).get("canonical_id") == "C1" or node.get("id", "").endswith(":C1")]
    assert len(customer_nodes) == 1
    customer = customer_nodes[0]
    metadata = customer["properties"].get("kg_metadata", {})
    if isinstance(metadata, str):
        import json
        metadata = json.loads(metadata)
    assert {"structured-c1", "canonical-c1"} <= set(metadata.get("aliases", []))
    assert len(metadata.get("lineage", [])) >= 2
    assert metadata.get("property_conflicts")
    qualified = [edge for edge in reloaded["edges"] if edge.get("properties", {}).get("role") in {"primary", "backup"}]
    assert {edge["properties"]["role"] for edge in qualified} == {"primary", "backup"}
    assert all(edge.get("properties", {}).get("evidence_ids") for edge in qualified)
    explorer = ok(client.get(base + "/graphs/entities", params={"q": "A1", "ontology_id": snapshot["ontology_id"], "build_id": snapshot["build_id"]}))
    assert isinstance(explorer, (dict, list))
    answer = ok(client.post(base + "/graphs/questions", json={
        "ontology_id": snapshot["ontology_id"], "build_id": snapshot["build_id"],
        "question": "How many entities are in the graph?",
    }))
    assert answer["provider"] == "rules"

    # Task B: failed activation must not replace the last valid composite state.
    active_manifest = ok(client.get(base + "/sources/manifest"))
    ok(client.post(base + "/sources/manifest/source", json={
        "source_id": "unavailable-source", "namespace": "unavailable",
        "mode": "structured", "assets": ["missing"], "ready": True,
    }))
    failed = client.post(base + "/sources/manifest/activate")
    assert failed.status_code == 409
    assert ok(client.get(base + "/sources/manifest")) == active_manifest
    preserved = ok(client.get(base + "/graphs/data", params={
        "ontology_id": snapshot["ontology_id"], "build_id": snapshot["build_id"]}))
    assert (preserved["total_nodes"], preserved["total_edges"]) == (2, 2)

    # Reopen through the supported workspace recovery API and verify the snapshot.
    workspace_id = base.rsplit("/", 1)[-1]
    reopened = ok(client.post(f"/api/v1/workspaces/{workspace_id}/reopen"))
    recovered_base = f"/api/v1/sessions/{reopened['id']}"
    recovered_manifest = ok(client.get(recovered_base + "/sources/manifest"))
    assert recovered_manifest == active_manifest
    recovered_graph = ok(client.get(recovered_base + "/graphs/data", params={
        "ontology_id": snapshot["ontology_id"], "build_id": snapshot["build_id"]}))
    assert (recovered_graph["total_nodes"], recovered_graph["total_edges"]) == (2, 2)
    recovered_customer = next(node for node in recovered_graph["nodes"] if node["id"].endswith(":C1"))
    recovered_metadata = recovered_customer["properties"]["kg_metadata"]
    assert {"structured-c1", "canonical-c1"} <= set(recovered_metadata["aliases"])
    assert recovered_metadata.get("property_conflicts")
    assert all(edge["properties"].get("evidence_ids") for edge in recovered_graph["edges"])
    assert isinstance(ok(client.get(recovered_base + "/graphs/entities", params={
        "q": "C1", "ontology_id": snapshot["ontology_id"], "build_id": snapshot["build_id"]})), (dict, list))
    recovered_answer = ok(client.post(recovered_base + "/graphs/questions", json={
        "ontology_id": snapshot["ontology_id"], "build_id": snapshot["build_id"],
        "question": "How many entities are in the graph?"}))
    assert recovered_answer["provider"] == "rules"
