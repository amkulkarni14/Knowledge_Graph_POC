from uuid import UUID
from fastapi import APIRouter, Query
from backend.app.core.dependencies import CurrentSession
from backend.app.dto.models import Result
from backend.app.exceptions.handlers import ApiError
from backend.app.repositories import investigations as repository
from backend.app.services.audit_capture import AuditRoute

router = APIRouter(route_class=AuditRoute, prefix="/sessions/{session_id}/investigations", tags=["investigations"])


def root(session):
    return session.root.parent


@router.post("", status_code=201, response_model=Result[dict])
def create(body: dict, session: CurrentSession):
    return {"data": repository.create(root(session), session.id, body.get("name"), body.get("description", ""), body.get("state", {}))}


@router.get("", response_model=Result[dict])
def list_items(session: CurrentSession, search: str | None = Query(None, max_length=200), offset: int = Query(0, ge=0), limit: int = Query(50, ge=1, le=200)):
    items = repository.list_all(root(session), session.id)
    if search:
        items = [item for item in items if search.casefold() in item["name"].casefold() or search.casefold() in item["description"].casefold()]
    return {"data": {"items": items[offset:offset + limit], "total": len(items), "offset": offset, "limit": limit}}


@router.get("/{investigation_id}", response_model=Result[dict])
def get(investigation_id: UUID, session: CurrentSession):
    item = repository.get(root(session), session.id, investigation_id)
    if item is None:
        raise ApiError(404, "investigation_not_found", "Investigation does not exist in this workspace")
    return {"data": item}


@router.put("/{investigation_id}", response_model=Result[dict])
def update(investigation_id: UUID, body: dict, session: CurrentSession):
    return {"data": repository.update(root(session), session.id, investigation_id, name=body.get("name"),
                                       description=body.get("description"), payload=body.get("state"),
                                       expected_fingerprint=body.get("fingerprint"))}


@router.delete("/{investigation_id}", status_code=204)
def delete(investigation_id: UUID, session: CurrentSession):
    repository.delete(root(session), session.id, investigation_id)


@router.post("/{investigation_id}/restore", response_model=Result[dict])
def restore(investigation_id: UUID, session: CurrentSession):
    item = repository.get(root(session), session.id, investigation_id)
    if item is None:
        raise ApiError(404, "investigation_not_found", "Investigation does not exist in this workspace")
    state = item["state"]
    snapshot = state.get("snapshot")
    if snapshot and not (snapshot.get("ontology_id") and snapshot.get("build_id")):
        raise ApiError(409, "invalid_snapshot_reference", "Investigation snapshot reference is incomplete")
    stale = []
    for entity in state.get("selected_entities", []):
        if session.ctx.graph is not None and entity not in session.ctx.graph:
            stale.append(entity)
    return {"data": {**item, "restore": {"snapshot": snapshot, "stale_entities": stale,
                                           "requires_revalidation": True, "privacy_reapplied": True}}}
