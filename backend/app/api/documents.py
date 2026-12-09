"""Workspace-scoped ingestion and confirmation of local document claims."""
from pathlib import PurePath
from typing import Annotated

from fastapi import APIRouter, Query, Request
from pydantic import Field, StringConstraints
from starlette.concurrency import run_in_threadpool

from kg_pipeline.preprocessing.s02_connect import activate_source
from backend.app.core.dependencies import CurrentSession
from backend.app.dto.models import Result, StrictModel
from backend.app.exceptions.handlers import ApiError
from backend.app.services import documents
from backend.app.services.document_parser import FORMATS, MAX_BLOCKS, MAX_BYTES
from backend.app.services.workflow import execute, operation

router = APIRouter(prefix="/sessions/{session_id}/documents", tags=["documents"])
DocumentId = Annotated[str, StringConstraints(pattern=r"^[0-9a-f]{64}$")]


class DocumentSelection(StrictModel):
    claims: dict[DocumentId, list[Annotated[int, Field(ge=0, lt=MAX_BLOCKS * 100)]]] = Field(
        min_length=1, max_length=documents.MAX_DOCUMENTS)


@router.get("", response_model=Result[list[dict]])
def list_documents(session: CurrentSession):
    return {"data": documents.listing(session)}


@router.post("", response_model=Result[list[dict]], status_code=202)
async def upload(request: Request, session: CurrentSession):
    uploads = []
    async with request.form(max_files=5, max_fields=0) as form:
        for field, value in form.multi_items():
            if field != "files" or not hasattr(value, "filename"):
                raise ApiError(422, "invalid_upload", "Upload documents in the files field.")
            name = value.filename or ""
            if not name or len(name) > 180 or "/" in name or "\\" in name:
                raise ApiError(422, "invalid_filename", "Use a plain filename for each document.")
            kind = PurePath(name).suffix.lower().removeprefix(".")
            if kind not in FORMATS:
                raise ApiError(422, "document_format", "Use PDF, DOCX, TXT, Markdown, or JSON.")
            content = await value.read(MAX_BYTES + 1)
            if not content or len(content) > MAX_BYTES:
                raise ApiError(413, "document_size", "Each document must contain between 1 byte and 2 MiB.")
            uploads.append((name, kind, content))
    if not uploads:
        raise ApiError(422, "invalid_upload", "Select at least one document.")
    return {"data": await run_in_threadpool(documents.register, session, uploads)}


@router.get("/{identity}/preview", response_model=Result[dict])
def preview(identity: DocumentId, session: CurrentSession, offset: int = Query(0, ge=0),
            limit: int = Query(20, ge=1, le=50)):
    return {"data": documents.preview(session, identity, offset, limit)}


@router.get("/{identity}/claims", response_model=Result[dict])
def claims(identity: DocumentId, session: CurrentSession, offset: int = Query(0, ge=0),
           limit: int = Query(20, ge=1, le=50)):
    items = documents.claims(session, identity)
    return {"data": {"items": items[offset:offset + limit], "total": len(items)}}


@router.get("/{identity}/evidence/{index}", response_model=Result[dict])
def evidence(identity: DocumentId, index: int, session: CurrentSession):
    return {"data": documents.evidence(session, identity, index)}


@router.post("/{identity}/cancel", response_model=Result[dict])
def cancel(identity: DocumentId, session: CurrentSession):
    documents.cancel(session, identity)
    return {"data": {"state": "cancelled"}}


@router.post("/activate", response_model=Result[dict])
def activate(body: DocumentSelection, session: CurrentSession):
    if any(not values or len(values) > MAX_BLOCKS for values in body.claims.values()):
        raise ApiError(422, "invalid_claim_selection", "Select between 1 and 1,000 claims per document.")
    selection = {key: sorted(set(values)) for key, values in body.claims.items()}
    with operation(session):
        current = session.ctx.source_info
        same = current.get("mode") == "documents" and current.get("document_manifest") == selection
        if same and session.ctx.source is not None:
            return {"data": current}
        if not same and (current or session.editor or session.saved_draft or session.recovered_snapshot):
            raise ApiError(409, "document_workspace_in_use",
                           "Use a new workspace to build from a different set of sources or claims.")
        source = documents.document_source(session, selection)
        info = {"mode": "documents", "name": source.name, "read_only": True,
                "assets": list(source.catalog.tables), "document_manifest": selection,
                "file_count": len(selection)}
        if same:
            session.ctx.source = source
            session.ctx.source_info = info
            session.ctx.mark_done(2)
            session.reconnect_required = False
        else:
            execute(session, 2, activate_source, source=source, info=info)
        return {"data": info}
