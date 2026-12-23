"""Bounded, privacy-safe conversational context for copilot follow-ups."""
from dataclasses import dataclass, field
from datetime import datetime, timezone
from uuid import uuid4
import re
from typing import Any
from backend.app.exceptions.handlers import ApiError
from backend.app.services.copilot_router import IntentRouter, RouteResult
from backend.app.services.copilot_tools import ToolContext


@dataclass
class Conversation:
    conversation_id: str
    workspace_id: str
    user_id: str
    graph_fingerprint: str | None = None
    snapshot_id: str | None = None
    turns: list[dict[str, Any]] = field(default_factory=list)
    updated_at: str = field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


class ConversationStore:
    def __init__(self, max_turns: int = 8, ttl_seconds: int = 3600):
        self.max_turns, self.ttl_seconds = max_turns, ttl_seconds
        self._items: dict[str, Conversation] = {}

    def create(self, context: ToolContext, *, graph_fingerprint: str | None = None) -> Conversation:
        item = Conversation(str(uuid4()), context.workspace_id, context.user_id, graph_fingerprint, context.snapshot_id)
        self._items[item.conversation_id] = item
        return item

    def get(self, conversation_id: str, context: ToolContext) -> Conversation:
        item = self._items.get(conversation_id)
        if item is None or item.workspace_id != context.workspace_id or item.user_id != context.user_id:
            raise ApiError(404, "conversation_not_found", "Conversation is unavailable in this workspace")
        if item.updated_at and (datetime.now(timezone.utc) - datetime.fromisoformat(item.updated_at)).total_seconds() > self.ttl_seconds:
            self._items.pop(conversation_id, None)
            raise ApiError(410, "conversation_expired", "Conversation context has expired")
        if item.snapshot_id != context.snapshot_id:
            raise ApiError(409, "conversation_stale", "Conversation snapshot context is stale")
        return item

    def reset(self, conversation_id: str, context: ToolContext):
        self.get(conversation_id, context)
        self._items.pop(conversation_id, None)

    def _resolve(self, question: str, item: Conversation) -> str:
        if not item.turns:
            return question
        previous = item.turns[-1]
        entities = previous.get("entities", [])
        if entities and re.match(r"^(and|also|what about|how about)\b", question.strip(), re.I):
            prior = previous.get("tool_id")
            if prior == "dependency.traverse": return f"show dependencies for {entities[0]}"
            if prior == "impact.analyze": return f"impact of {entities[0]}"
            if prior == "root_cause.investigate": return f"root cause of {entities[0]}"
            return f"{question} for {entities[0]}"
        if entities and re.search(r"\b(it|that entity|this entity|the same entity)\b", question, re.I):
            return re.sub(r"\b(it|that entity|this entity|the same entity)\b", str(entities[0]), question, flags=re.I)
        return question

    def turn(self, conversation_id: str, question: str, context: ToolContext, router: IntentRouter, *, execute=False) -> RouteResult:
        item = self.get(conversation_id, context)
        resolved = self._resolve(question, item)
        route = router.route(resolved, context, execute=execute)
        if route.status == "clarification":
            return route
        entities = [str(value) for value in route.parameters.values() if isinstance(value, str)]
        for value in route.parameters.values():
            if isinstance(value, list): entities.extend(str(item) for item in value if isinstance(item, str))
        item.turns.append({"question": question[:300], "resolved": resolved[:300], "tool_id": route.tool_id,
                           "entities": sorted(set(entities))[:20], "parameters": route.parameters,
                           "result_summary": {"status": route.status}})
        item.turns = item.turns[-self.max_turns:]
        item.updated_at = datetime.now(timezone.utc).isoformat()
        return route

    def suggestions(self, conversation_id: str, context: ToolContext) -> list[str]:
        item = self.get(conversation_id, context)
        if not item.turns: return []
        entity = (item.turns[-1].get("entities") or [None])[0]
        return [f"Show dependencies for {entity}", f"Explain {entity} evidence", f"Analyze impact of {entity}"] if entity else []

    def export(self, conversation_id: str, context: ToolContext) -> dict[str, Any]:
        item = self.get(conversation_id, context)
        return {"conversation_id": item.conversation_id, "workspace_id": item.workspace_id, "user_id": item.user_id,
                "graph_fingerprint": item.graph_fingerprint, "snapshot_id": item.snapshot_id,
                "turns": item.turns, "updated_at": item.updated_at}

    def restore(self, payload: dict[str, Any], context: ToolContext) -> Conversation:
        if payload.get("workspace_id") != context.workspace_id or payload.get("user_id") != context.user_id:
            raise ApiError(403, "conversation_forbidden", "Conversation does not belong to this workspace and user")
        if payload.get("snapshot_id") != context.snapshot_id:
            raise ApiError(409, "conversation_stale", "Conversation snapshot context is stale")
        item = Conversation(str(payload["conversation_id"]), context.workspace_id, context.user_id,
                            payload.get("graph_fingerprint"), payload.get("snapshot_id"),
                            list(payload.get("turns", []))[-self.max_turns:], payload.get("updated_at", datetime.now(timezone.utc).isoformat()))
        self._items[item.conversation_id] = item
        return item
