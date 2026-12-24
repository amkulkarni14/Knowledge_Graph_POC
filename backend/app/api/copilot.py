from uuid import UUID
from fastapi import APIRouter
from pydantic import BaseModel, Field
from backend.app.core.dependencies import CurrentSession
from backend.app.dto.models import Result
from backend.app.exceptions.handlers import ApiError
from backend.app.services.audit_capture import AuditRoute
from backend.app.services.copilot_tools import ToolContext, ToolResult, build_registry
from backend.app.services.copilot_router import IntentRouter
from backend.app.services.copilot_orchestration import InvestigationOrchestrator
from backend.app.services.copilot_context import ConversationStore
from backend.app.services.copilot_grounding import ground
from backend.app.services.copilot_optimization import CopilotCache, usage
from backend.app.services import graphs as graph_service, graph_questions
from backend.app.dto.graph_questions import GraphQuestionRequest
from time import monotonic

router = APIRouter(route_class=AuditRoute, prefix="/sessions/{session_id}/copilot", tags=["copilot"])
REGISTRY = build_registry()
ROUTER = IntentRouter(REGISTRY)
ORCHESTRATOR = InvestigationOrchestrator(REGISTRY)
CONTEXTS = ConversationStore()
CACHE = CopilotCache()


class CopilotAsk(BaseModel):
    question: str = Field(min_length=1, max_length=2000)
    conversation_id: UUID | None = None
    ontology_id: str | None = None
    snapshot_id: str | None = None
    as_of: str | None = None
    recorded_as_of: str | None = None


def _context(session, body):
    from datetime import datetime
    def parse(value):
        if not value: return None
        try: return datetime.fromisoformat(value.replace("Z", "+00:00"))
        except ValueError: raise ApiError(422, "invalid_temporal_context", "Temporal context must be an ISO timestamp") from None
    graph = graph_service.select_graph(session, body.ontology_id, body.snapshot_id)
    return ToolContext(workspace_id=str(session.id), user_id=str(session.owner), ontology_id=body.ontology_id,
                       snapshot_id=body.snapshot_id, as_of=parse(body.as_of), recorded_as_of=parse(body.recorded_as_of),
                       graph=graph, hidden_properties=graph_service.hidden_properties(session, graph))


def _execute_graph_question(question: str, context: ToolContext, session) -> ToolResult:
    """Run Copilot graph questions through the same bounded planner as Ask Graph."""
    request = GraphQuestionRequest(question=question, ontology_id=context.ontology_id,
                                   build_id=context.snapshot_id, mode="auto")
    schema = graph_questions.graph_schema(session, context.graph, include_properties=True)
    plan, provider, model, notice, _ = graph_questions.choose_plan(
        request, schema, str(session.id), local_only=bool(context.graph.graph.get("local_documents")),
        graph=context.graph)
    result = graph_questions.execute(context.graph, plan, schema)
    result["provider"], result["model"], result["notice"] = provider, model, notice
    return ToolResult(tool_id="graph.query", data=result,
                      execution={"workspace_id": context.workspace_id, "snapshot_id": context.snapshot_id,
                                 "read_only": True})


@router.post("/ask", response_model=Result[dict])
def ask(body: CopilotAsk, session: CurrentSession):
    started = monotonic()
    context = _context(session, body)
    if not body.conversation_id:
        cached = CACHE.get(context, body.question)
        if cached is not None:
            return {"data": {**cached, "usage": usage(routing_method="local", cache_hit=True, started=started)}}
    if body.conversation_id:
        route = CONTEXTS.turn(str(body.conversation_id), body.question, context, ROUTER)
        conversation_id = str(body.conversation_id)
    else:
        conversation = CONTEXTS.create(context, graph_fingerprint=str(session.source_version))
        conversation_id = conversation.conversation_id
        route = ROUTER.route(body.question, context)
        if route.status != "clarification":
            conversation.turns.append({"question": body.question[:300], "resolved": body.question[:300],
                                       "tool_id": route.tool_id, "entities": [str(v) for v in route.parameters.values() if isinstance(v, str)],
                                       "parameters": route.parameters, "result_summary": {"status": route.status}})
    if route.status == "clarification":
        return {"data": {"conversation_id": conversation_id, "status": "clarification", "clarification": route.clarification, "routing": route.routing,
                          "usage": usage(routing_method=route.routing.get("method", "local"), cache_hit=False, started=started)}}
    if " then " in body.question.casefold():
        plan = ORCHESTRATOR.plan_local(body.question, context, ROUTER)
        if plan is None: return {"data": {"conversation_id": conversation_id, "status": "clarification", "clarification": "Clarify each requested investigation step."}}
        raw = ORCHESTRATOR.execute(plan, context)
    else:
        if route.tool_id == "graph.query":
            raw = _execute_graph_question(body.question, context, session)
        else:
            raw = REGISTRY.execute(route.tool_id, route.parameters, context)
    response = ground(raw, question=body.question, hidden=context.hidden_properties)
    output = {**response.model_dump(mode="json"), "conversation_id": conversation_id,
              "follow_up_suggestions": CONTEXTS.suggestions(conversation_id, context),
              "usage": usage(routing_method=route.routing.get("method", "local"), cache_hit=False, started=started)}
    if not body.conversation_id:
        CACHE.put(context, body.question, output, version=str(session.source_version))
    return {"data": output}


@router.get("/{conversation_id}", response_model=Result[dict])
def get_context(conversation_id: UUID, session: CurrentSession):
    context = _context(session, CopilotAsk(question="context"))
    item = CONTEXTS.get(str(conversation_id), context)
    return {"data": CONTEXTS.export(str(conversation_id), context)}


@router.post("/{conversation_id}/reset", response_model=Result[dict])
def reset(conversation_id: UUID, session: CurrentSession):
    context = _context(session, CopilotAsk(question="context"))
    CONTEXTS.reset(str(conversation_id), context)
    return {"data": {"conversation_id": str(conversation_id), "reset": True}}


@router.get("/{conversation_id}/export", response_model=Result[dict])
def export(conversation_id: UUID, session: CurrentSession):
    context = _context(session, CopilotAsk(question="context"))
    return {"data": CONTEXTS.export(str(conversation_id), context)}
