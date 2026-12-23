import networkx as nx
import pytest
from backend.app.exceptions.handlers import ApiError
from backend.app.services.copilot_context import ConversationStore
from backend.app.services.copilot_router import IntentRouter
from backend.app.services.copilot_tools import ToolContext, build_registry


def context(snapshot=None):
    graph = nx.MultiDiGraph(); graph.add_node("A", name="Pump A")
    return ToolContext(workspace_id="w", user_id="u", graph=graph, snapshot_id=snapshot)


def test_followup_resolution_suggestions_and_compact_state():
    store = ConversationStore(max_turns=2)
    ctx = context("s1"); conversation = store.create(ctx)
    router = IntentRouter(build_registry())
    store.turn(conversation.conversation_id, "show dependencies for Pump A", ctx, router)
    result = store.turn(conversation.conversation_id, "what about it?", ctx, router)
    assert result.tool_id == "dependency.traverse"
    assert store.suggestions(conversation.conversation_id, ctx)
    assert len(store.export(conversation.conversation_id, ctx)["turns"]) == 2


def test_workspace_snapshot_isolation_and_restart_recovery():
    store = ConversationStore(); ctx = context("s1"); item = store.create(ctx)
    payload = store.export(item.conversation_id, ctx)
    restored = ConversationStore().restore(payload, ctx)
    assert restored.conversation_id == item.conversation_id
    with pytest.raises(ApiError): store.get(item.conversation_id, context("s2"))


def test_privacy_and_reset():
    store = ConversationStore(); ctx = context("s1"); item = store.create(ctx)
    router = IntentRouter(build_registry())
    store.turn(item.conversation_id, "show dependencies for Pump A", ctx, router)
    assert "secret" not in str(store.export(item.conversation_id, ctx))
    store.reset(item.conversation_id, ctx)
    with pytest.raises(ApiError): store.get(item.conversation_id, ctx)
