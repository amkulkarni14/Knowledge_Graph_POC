from fastapi import APIRouter, Request, Response, Query
from sqlite3 import Error as SQLiteError
from uuid import UUID
from backend.app.services.workflow_policy import active_stages
from kg_pipeline.core.s01_scope import run as scope_run
from backend.app.core.dependencies import CurrentSession, CurrentUser
from backend.app.dto.models import Result, SessionCreate, SessionView, ScopeRequest, Page, StageAdvice, StageAdviceRequest, WorkspaceDashboard
from backend.app.services.workflow import execute, operation, require_enabled

from backend.app.exceptions.handlers import ApiError
from backend.app.services import stage_advice
from backend.app.repositories.library import list_domains

from backend.app.services.audit_capture import AuditRoute

router = APIRouter(route_class=AuditRoute, tags=["sessions"])


@router.get("/stages", response_model=Result[list[dict]])
def stages(request: Request):
    config = request.app.state.config
    stages = active_stages(config.workflow_policy)
    for stage in stages:
        if stage["no"] == 1:
            stage["business_questions_enabled"] = config.scope_business_questions_enabled
    return {"data": stages}


@router.post("/sessions", status_code=201, response_model=Result[SessionView])
def create(body: SessionCreate, request: Request, user: CurrentUser):
    session = request.app.state.sessions.create(body.name, owner=user.username)
    return {"data": session.view(request.app.state.config.session_ttl_seconds)}


@router.get("/sessions", response_model=Result[list[SessionView]])
def list_sessions(request: Request, user: CurrentUser):
    return {"data": request.app.state.sessions.list_owned(user.username)}


@router.get("/workspaces", response_model=Result[list[SessionView]])
def durable_workspaces(request: Request, user: CurrentUser):
    return {"data": request.app.state.sessions.durable_owned(user.username)}


@router.get("/workspaces/dashboard", response_model=Result[WorkspaceDashboard])
def workspace_dashboard(request: Request, user: CurrentUser):
    from backend.app.repositories import graph_versions, library

    workspaces = request.app.state.sessions.dashboard_workspaces(user.username)
    allowed = {str(item["id"]) for item in workspaces}
    try:
        ontologies = {(item["workspace_id"], item["ontology_id"])
                      for item in library.list_ontologies(request.app.state.config.storage_root, user.username)
                      if item["workspace_id"] in allowed}
        for item in workspaces:
            ontology = (item.get("summary") or {}).get("ontology")
            if ontology and ontology.get("id"):
                ontologies.add((str(item["id"]), ontology["id"]))
        ontology_count = len(ontologies)
    except (ValueError, OSError, SQLiteError):
        ontology_count = None
    try:
        with graph_versions.registry() as db:
            published = sum(bool(item["current_build_id"]) for item in graph_versions.list_projects(db, user.username))
    except ApiError:
        published = None
    return {"data": {"workspaces": workspaces, "total_workspaces": len(workspaces),
                     "graphs_built": sum(bool(item["graph_source"]) for item in workspaces),
                     "ontologies_created": ontology_count, "published_graphs": published}}


@router.post("/workspaces/{session_id}/reopen", response_model=Result[SessionView])
def reopen_workspace(session_id: UUID, request: Request, user: CurrentUser):
    session = request.app.state.sessions.reopen(session_id, user.username)
    return {"data": session.view(request.app.state.config.session_ttl_seconds)}


@router.delete("/workspaces/{session_id}", status_code=204)
def delete_workspace(session_id: UUID, request: Request, user: CurrentUser):
    request.app.state.sessions.delete_workspace(session_id, user.username)
    return Response(status_code=204)


@router.get("/sessions/{session_id}", response_model=Result[SessionView])
def read(session: CurrentSession, request: Request):
    return {"data": session.view(request.app.state.config.session_ttl_seconds)}


@router.delete("/sessions/{session_id}", status_code=204)
def close(session: CurrentSession, request: Request):
    request.app.state.sessions.delete(session.id)
    return Response(status_code=204)


@router.put("/sessions/{session_id}/scope", response_model=Result[dict])
def scope(body: ScopeRequest, session: CurrentSession, request: Request):
    required = request.app.state.config.scope_business_questions_enabled
    if required and not body.business_questions:
        raise ApiError(422, "validation_error", "Request validation failed",
                       [{"location": ["body", "business_questions"], "type": "too_short"}])
    with operation(session):
        domain_id = str(body.domain_id) if body.domain_id else None
        if domain_id and not any(row["id"] == domain_id for row in list_domains(session.root.parent, session.owner)):
            raise ApiError(404, "domain_not_found", "Domain was not found for this account")
        proposed = body.domain()
        if not required and not proposed.business_questions and session.ctx.scope:
            proposed.business_questions = list(session.ctx.scope.business_questions)
        result = execute(session, 1, scope_run, scope=proposed,
                         require_business_questions=required).model_dump(mode="json")
        session.domain_id = domain_id
        return {"data": result}


@router.get("/sessions/{session_id}/scope", response_model=Result[dict | None])
def get_scope(session: CurrentSession):
    with operation(session):
        return {"data": session.ctx.scope.model_dump(mode="json") if session.ctx.scope else None}


@router.get("/sessions/{session_id}/events", response_model=Result[Page[dict]])
def events(session: CurrentSession, offset: int = Query(0, ge=0), limit: int = Query(100, ge=1, le=500)):
    # A snapshot of append-only events is safe to poll while a job is running.
    items = list(session.ctx.events)
    return {"data": {"items": items[offset:offset + limit], "total": len(items), "offset": offset, "limit": limit}}


@router.post("/sessions/{session_id}/stage-advice/{stage}", response_model=Result[StageAdvice])
def advice(stage: int, body: StageAdviceRequest, session: CurrentSession):
    if stage not in stage_advice.GUIDES:
        raise ApiError(404, "stage_not_found", "Choose a workflow stage or graph exploration view")
    with operation(session):
        require_enabled(session, stage)
        facts = stage_advice.context_for(session, stage)
        local_only = session.ctx.source_info.get("mode") == "documents"
    return {"data": stage_advice.advise(stage, facts, body.question, local_only=local_only)}
