import io
from time import monotonic, sleep

from fastapi.testclient import TestClient

from backend.app.main import create_app
from backend.app.services import documents
from backend.app.services.document_parser import MAX_BYTES, extract, parse
from backend.tests.helpers import login_headers, make_settings
from backend.tests.test_api import build, ok, scoped


def deterministic_canonical(instruction, document_id, blocks, metadata, **kwargs):
    from backend.app.services.canonical_knowledge import Evidence, Entity, KnowledgeDocument, Relationship
    asset = "A2" if metadata.get("name") == "nested.json" else "A1"
    quote = blocks[0]["text"] if blocks else "Asset belongs to Team."
    evidence = Evidence(document_id=document_id, block=0, locator=blocks[0].get("locator", {}) if blocks else {}, quote=quote)
    return KnowledgeDocument(entities=[
        Entity(id=asset, type="Asset", properties={"name": asset}, evidence=[evidence], confidence=1),
        Entity(id="T1", type="Team", properties={"name": "T1"}, evidence=[evidence], confidence=1),
    ], relationships=[Relationship(id=f"{asset}-T1", type="ASSIGNED_TO", source=asset, target="T1",
                                    evidence=[evidence], confidence=1)])


def test_pilot_parsers_preserve_locations_and_skip_sensitive_text():
    docx = __import__("docx")
    document = docx.Document()
    document.add_heading("Assignments")
    document.add_paragraph("Asset A1 belongs to Team T1.")
    document.add_table(rows=1, cols=2).rows[0].cells[0].text = "Item"
    buffer = io.BytesIO()
    document.save(buffer)
    blocks = parse(buffer.getvalue(), "docx")
    assert blocks[1]["locator"]["section"] == "Assignments"
    assert blocks[2]["table"]
    assert blocks[2]["locator"]["column"] == 1
    assert extract(blocks)[0]["block"] == 1
    assert parse(b"# Assignments\nAsset A2 belongs to Team T1.", "md")[1]["locator"]["line"] == 2
    blocks = parse(b'{"a/b":[{"asset":"A3","team":"T1"}]}', "json")
    assert blocks[0]["locator"] == {"pointer": "/a~1b/0"}
    assert extract(blocks)[0]["asset"] == "A3"
    assert not extract(parse(b"Asset A1 belongs to Team T1. Contact example@example.test", "txt"))


def test_pdf_pages_and_scans():
    from pypdf import PdfWriter
    from pypdf.generic import DecodedStreamObject, DictionaryObject, NameObject
    from backend.app.services.document_parser import DocumentError
    import pytest

    writer = PdfWriter()
    page = writer.add_blank_page(width=300, height=300)
    blank = io.BytesIO()
    writer.write(blank)
    with pytest.raises(DocumentError, match="needs_ocr"):
        parse(blank.getvalue(), "pdf")
    name = NameObject
    page[name("/Resources")] = DictionaryObject({name("/Font"): DictionaryObject({
        name("/F1"): DictionaryObject({
            name("/Type"): name("/Font"), name("/Subtype"): name("/Type1"),
            name("/BaseFont"): name("/Helvetica"),
        }),
    })})
    contents = DecodedStreamObject()
    contents.set_data(b"BT /F1 12 Tf 20 260 Td (Asset A1 belongs to Team T1.) Tj ET")
    page[name("/Contents")] = writer._add_object(contents)
    text_pdf = io.BytesIO()
    writer.write(text_pdf)
    blocks = parse(text_pdf.getvalue(), "pdf")
    assert blocks[0]["locator"] == {"page": 1}
    assert extract(blocks)[0]["team"] == "T1"


def wait_for_documents(client, base):
    deadline = monotonic() + 15
    while monotonic() < deadline:
        rows = ok(client.get(base + "/documents"))
        if all(row["state"] not in {"queued", "processing"} for row in rows):
            return {row["name"]: row for row in rows}
        sleep(0.1)
    raise AssertionError("Worker did not complete document processing")


def test_document_to_snapshot_without_external_ai(tmp_path, monkeypatch):
    settings = make_settings(storage_root=tmp_path, workflow_policy="poc_validation_only",
                             scope_business_questions="false")
    monkeypatch.setenv("KG_GRAPH_AI_ENABLED", "true")
    monkeypatch.setenv("KG_GRAPH_AI_PROVIDER", "gemini")

    def no_external(*args, **kwargs):
        raise AssertionError("Document graph questions must not dispatch externally")

    monkeypatch.setattr("backend.app.services.gemini_provider.complete", no_external)
    monkeypatch.setattr("backend.app.services.gemini_provider.check", no_external)
    monkeypatch.setattr(documents, "transform", deterministic_canonical)
    with TestClient(create_app(settings)) as client:
        client.headers.update(login_headers(client))
        base, other = scoped(client, questions=[]), scoped(client, questions=[])
        oversized = client.post(base + "/documents", files=[
            ("files", ("large.txt", b"a" * (MAX_BYTES + 1), "text/plain")),
        ])
        assert oversized.status_code == 413
        posted = ok(client.post(base + "/documents", files=[
            ("files", ("assets.txt", b"Asset A1 belongs to Team T1.\nContact local@example.test", "text/plain")),
            ("files", ("nested.json", b'{"claims":[{"asset":"A2","team":"T1"}]}', "application/json")),
            ("files", ("bad.pdf", b"not a PDF", "application/pdf")),
        ]), 202)
        assert len(posted) == 3
        duplicate = ok(client.post(base + "/documents", files=[
            ("files", ("copy.json", b'{"claims":[{"asset":"A2","team":"T1"}]}', "application/json")),
        ]), 202)
        assert duplicate[0]["duplicate"]
        states = wait_for_documents(client, base)
        assert states["bad.pdf"]["state"] == "failed"
        identity = states["assets.txt"]["id"]
        route = f"/documents/{identity}"
        assert client.get(other + route + "/preview").status_code == 404
        preview = ok(client.get(base + route + "/preview"))
        assert "local@example.test" not in str(preview)
        assert ok(client.get(base + route + "/evidence/0"))["text"] == "Asset A1 belongs to Team T1."
        manifest = {"claims": {identity: [0], states["nested.json"]["id"]: [0]}}
        ok(client.post(base + "/documents/activate", json=manifest))
        ok(client.post(base + "/metadata/extract"))
        analyzed = ok(client.post(base + "/metadata/analyze"))
        assert analyzed["relationships"]
        assert ok(client.get(base + "/metadata/analysis/relationships")) == analyzed["relationships"]
        draft = ok(client.post(base + "/ontology/draft", json={"mode": "schema"}))["ontology"]
        class_names = {item["name"] for item in draft["classes"]}
        assert len(class_names) == 2
        asset_class = next(name for name in class_names if "Asset" in name)
        ok(client.post(base + "/ontology/draft/save"))
        assert ok(client.post(base + "/ontology/validate"))["ok"]
        assert build(client, base)["ok"]
        graph = ok(client.get(base + "/graphs/data"))
        assert (graph["total_nodes"], graph["total_edges"]) == (3, 2)
        assert all(item["properties"]["evidence_id"] for item in graph["nodes"] + graph["edges"])
        assert ok(client.get(base + "/graphs/questions/provider"))["provider"] == "rules"
        result = ok(client.post(base + "/graphs/questions", json={"question": f"How many {asset_class} entities are there?"}))
        assert result["provider"] == "rules" and result["count"] == 2
        assert client.post(base + "/graphs/snapshots", json={"load_neo4j": True}).json()["error"]["code"] == (
            "document_publication_unavailable"
        )
        snap = ok(client.post(base + "/graphs/snapshots", json={}))
    with TestClient(create_app(settings)) as client:
        client.headers.update(login_headers(client))
        workspace = base.rsplit("/", 1)[1]
        ok(client.post(f"/api/v1/workspaces/{workspace}/reopen"))
        assert ok(client.get(base + "/metadata/analysis/relationships")) == analyzed["relationships"]
        assert ok(client.get(base + "/scope"))["business_questions"] == []
        assert len(ok(client.get(base + "/documents"))) == 3
        assert ok(client.get(base + "/graphs/readiness"))["source"] == "snapshot"
        ok(client.post(base + "/documents/activate", json=manifest))
        assert ok(client.get(base + "/ontology/draft"))["ontology_id"] == draft["ontology_id"]
        assert ok(client.get(base + "/graphs/data", params={
            "ontology_id": snap["ontology_id"], "build_id": snap["build_id"],
        }))["total_edges"] == 2
        answer = ok(client.post(base + "/graphs/questions", json={
            "ontology_id": snap["ontology_id"], "build_id": snap["build_id"],
            "question": f"How many {asset_class} entities are there?",
        }))
        assert (answer["count"], answer["provider"]) == (2, "rules")


def test_expired_claim_is_reprocessed_once(tmp_path, monkeypatch):
    from types import SimpleNamespace
    monkeypatch.setattr(documents, "transform", deterministic_canonical)
    session = SimpleNamespace(root=tmp_path / "workspace", id="example")
    documents.register(session, [("a.txt", "txt", b"Asset A1 belongs to Team T1.")])
    row, _ = documents.claim_next(tmp_path)
    assert row["workspace"] == "example"
    assert documents.claim_next(tmp_path)[0] is None
    with documents.database(tmp_path) as db:
        db.execute("UPDATE documents SET lease=0")
    assert documents.process_next(tmp_path)
    assert not documents.process_next(tmp_path)
    assert len(documents.claims(session, row["id"])) == 1


def test_cancel_prevents_the_worker_from_publishing_results(tmp_path):
    from types import SimpleNamespace
    session = SimpleNamespace(root=tmp_path / "workspace", id="example")
    item = documents.register(session, [("a.txt", "txt", b"Asset A1 belongs to Team T1.")])[0]
    documents.cancel(session, item["id"])
    assert documents.claim_next(tmp_path)[0] is None
    assert documents.listing(session)[0]["state"] == "cancelled"


def test_canonical_adapter_preserves_semantic_metadata_and_distinct_edges(tmp_path):
    from types import SimpleNamespace
    from backend.app.services.canonical_knowledge import Evidence, Entity, KnowledgeDocument, Relationship

    session = SimpleNamespace(root=tmp_path / "workspace", id="example")
    document_id = "a" * 64
    evidence = Evidence(document_id=document_id, block=2, locator={"line": 7}, quote="A relates to B.")
    knowledge = KnowledgeDocument(
        metadata={"source": "synthetic"},
        entities=[
            Entity(id="A-1", type="Device", properties={"identifier": "A-1", "aliases": ["alpha"], "load": 12.5, "unit": "kW", "currency": "USD"}, evidence=[evidence], confidence=.91, uncertain=True, temporal={"valid_from": "2026-01-01"}),
            Entity(id="B-1", type="Device", properties={"identifier": "B-1"}, evidence=[evidence], confidence=.88, negated=True),
        ],
        relationships=[
            Relationship(id="r-1", type="depends_on", source="A-1", target="B-1", properties={"weight": 2, "unit": "hours"}, evidence=[evidence], confidence=.8, temporal={"valid_to": "2026-02-01"}),
            Relationship(id="r-2", type="depends_on", source="A-1", target="B-1", properties={"weight": 3, "unit": "hours"}, evidence=[evidence], confidence=.7),
        ],
    ).model_dump(mode="json")
    with documents.database(tmp_path) as db:
        db.execute("INSERT INTO documents(workspace,id,name,format,content,state,parsed) VALUES (?,?,?,?,?,?,?)",
                   ("example", document_id, "a.txt", "txt", b"A relates to B.", "ready",
                    __import__("json").dumps({"blocks": [{"text": "A relates to B.", "locator": {}}], "knowledge_json": knowledge})))
    source = documents.document_source(session, {document_id: [0, 1]})
    entity_rows = source.rows["docs.entity_device"]
    relation_rows = next(rows for name, rows in source.rows.items() if name.startswith("docs.relationship_depends_on"))
    assert len(relation_rows) == 2
    assert entity_rows[0]["load"] == 12.5
    assert entity_rows[0]["__kg_metadata"]["temporal"]["valid_from"] == "2026-01-01"
    assert entity_rows[0]["__kg_metadata"]["evidence"][0]["locator"] == {"line": 7}
    assert {row["__kg_metadata"]["canonical_id"] for row in relation_rows} == {"r-1", "r-2"}
    assert {source.catalog.table("docs.entity_device").columns["load"].pg_type} == {"double precision"}
    assert relation_rows[0]["__kg_metadata"]["temporal"]["valid_to"] == "2026-02-01"


def test_canonical_metadata_survives_graph_build_and_snapshot(tmp_path):
    from types import SimpleNamespace
    from kg_pipeline.core.ontology_models import AttributeDef, Cardinality, Ontology, RelationshipDef, RelationshipMapping
    from kg_pipeline.graph_builder import s14_graph_builder
    from kg_pipeline.graph_builder.loaders import s16_graph_persistence
    from backend.app.services.canonical_knowledge import Evidence, Entity, KnowledgeDocument, Relationship

    session = SimpleNamespace(root=tmp_path / "workspace", id="example")
    document_id = "b" * 64
    evidence = Evidence(document_id=document_id, block=1, locator={"line": 4}, quote="A depends on B.")
    knowledge = KnowledgeDocument(entities=[
        Entity(id="A", type="Device", properties={"name": "Alpha"}, evidence=[evidence], confidence=.9, uncertain=True, temporal={"valid_from": "2026-01-01"}),
        Entity(id="B", type="Device", properties={"name": "Beta"}, evidence=[evidence], confidence=.8, negated=True),
    ], relationships=[
        Relationship(id="r-1", type="depends_on", source="A", target="B", properties={"hours": 2, "unit": "h"}, evidence=[evidence], confidence=.7, temporal={"valid_to": "2026-02-01"}),
        Relationship(id="r-2", type="depends_on", source="A", target="B", properties={"hours": 3, "unit": "h"}, evidence=[evidence], confidence=.6),
    ])
    with documents.database(tmp_path) as db:
        db.execute("INSERT INTO documents(workspace,id,name,format,content,state,parsed) VALUES (?,?,?,?,?,?,?)",
                   ("example", document_id, "b.txt", "txt", b"A depends on B.", "ready",
                    __import__("json").dumps({"blocks": [{"text": "A depends on B.", "locator": {}}], "knowledge_json": knowledge.model_dump(mode="json")})))
    source = documents.document_source(session, {document_id: [0, 1]})
    relation_table = next(name for name in source.rows if name.startswith("docs.relationship_depends_on"))
    relation_props = [AttributeDef(name="hours", data_type="integer", source_column="hours"),
                      AttributeDef(name="unit", data_type="string", source_column="unit"),
                      AttributeDef(name="kg_metadata", data_type="json", source_column="__kg_metadata"),
                      AttributeDef(name="evidence_ids", data_type="string", source_column="evidence_ids")]
    ontology = Ontology(ontology_id="canonical_test", namespace="test", name="Canonical Test", relationships=[
        RelationshipDef(name="DEPENDS_ON", source_class="Device", target_class="Device", cardinality=Cardinality.MANY_TO_MANY,
                        properties=relation_props, mapping=RelationshipMapping(kind="join_table", table=relation_table,
                        source_key_columns=["source_id"], target_key_columns=["target_id"],
                        property_columns=["hours", "unit", "__kg_metadata", "evidence_ids"]))])
    rows = source.rows
    ids = {row["entity_id"] for row in rows["docs.entity_device"]}
    ctx = SimpleNamespace(build_ontology=ontology, extraction=SimpleNamespace(staged=source, watermarks={}, mode="documents"),
                          catalog=source.catalog, source_info={"name": "canonical", "mode": "documents"},
                          clean=SimpleNamespace(records={f"Device:{item}": {"label": "Device", "source_key": item} for item in ids},
                                                 alias={"Device": {(item,): f"Device:{item}" for item in ids}}, stats={}, quarantine=[]),
                          scope=SimpleNamespace(sensitive_columns=set()), completed={13}, build_stats=None, graph=None,
                          ontology_validation_digest=None)
    ctx.is_done = lambda stage: stage in ctx.completed
    ctx.invalidate_from = lambda stage: None
    ctx.mark_done = lambda stage: ctx.completed.add(stage)
    ctx.log = lambda *args: None
    graph = s14_graph_builder.run(ctx)
    manifest = s16_graph_persistence.save_graph(graph, {"ok": True, "errors": [], "warnings": [], "nodes_by_class": {"Device": 2}, "edges_by_type": {"DEPENDS_ON": 2}}, [], root=tmp_path / "snapshots")
    reloaded = s16_graph_persistence.load_graph("canonical_test", manifest["build_id"], root=tmp_path / "snapshots")
    assert reloaded.number_of_edges() == 2
    assert {edge["hours"] for *_, edge in reloaded.edges(data=True)} == {2, 3}
    assert all("kg_metadata" in edge for *_, edge in reloaded.edges(data=True))
