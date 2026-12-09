import io
from time import monotonic, sleep

from fastapi.testclient import TestClient

from backend.app.main import create_app
from backend.app.services import documents
from backend.app.services.document_parser import MAX_BYTES, extract, parse
from backend.tests.helpers import login_headers, make_settings
from backend.tests.test_api import build, ok, scoped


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
        assert {item["name"] for item in draft["classes"]} == {"Asset", "Team"}
        ok(client.post(base + "/ontology/draft/save"))
        assert ok(client.post(base + "/ontology/validate"))["ok"]
        assert build(client, base)["ok"]
        graph = ok(client.get(base + "/graphs/data"))
        assert (graph["total_nodes"], graph["total_edges"]) == (3, 2)
        assert all(item["properties"]["evidence_id"] for item in graph["nodes"] + graph["edges"])
        assert ok(client.get(base + "/graphs/questions/provider"))["provider"] == "rules"
        result = ok(client.post(base + "/graphs/questions", json={"question": "How many Asset entities are there?"}))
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
            "question": "How many Asset entities are there?",
        }))
        assert (answer["count"], answer["provider"]) == (2, "rules")


def test_expired_claim_is_reprocessed_once(tmp_path):
    from types import SimpleNamespace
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
