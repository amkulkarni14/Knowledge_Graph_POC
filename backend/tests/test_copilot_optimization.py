import time
import pytest
from backend.app.exceptions.handlers import ApiError
from backend.app.services.copilot_optimization import CopilotBudget, CopilotCache, usage
from backend.app.services.copilot_tools import ToolContext


def context(workspace="w", user="u", snapshot="s"):
    return ToolContext(workspace_id=workspace, user_id=user, snapshot_id=snapshot)


def test_cache_isolation_and_invalidation():
    cache = CopilotCache(); ctx = context()
    cache.put(ctx, "  Show  graph ", {"answer": "local"}, version="v1")
    assert cache.get(ctx, "show graph")["answer"] == "local"
    assert cache.get(context(user="other"), "show graph") is None
    cache.invalidate(workspace_id="w", version="v1")
    assert cache.get(ctx, "show graph") is None


def test_budget_and_usage_do_not_fabricate_tokens():
    budget = CopilotBudget(max_provider_calls=1)
    budget.check()
    with pytest.raises(ApiError): budget.check()
    result = usage(routing_method="local", cache_hit=False, started=time.monotonic())
    assert "input_tokens" not in result and result["provider_calls"] == 0
