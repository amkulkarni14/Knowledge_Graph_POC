"""Bounded, authorization-scoped Copilot caching and execution budgets."""
from dataclasses import dataclass, field
from hashlib import sha256
import json
from time import monotonic
from typing import Any
from backend.app.exceptions.handlers import ApiError
from backend.app.services.copilot_tools import ToolContext


@dataclass
class CopilotBudget:
    max_provider_calls: int = 1
    max_steps: int = 8
    max_time_ms: int = 15000
    max_result_items: int = 500
    provider_calls: int = 0
    started: float = field(default_factory=monotonic)

    def check(self):
        if self.provider_calls >= self.max_provider_calls:
            raise ApiError(429, "copilot_budget_exhausted", "Copilot provider-call budget exhausted")
        if (monotonic() - self.started) * 1000 > self.max_time_ms:
            raise ApiError(429, "copilot_budget_exhausted", "Copilot execution-time budget exhausted")
        self.provider_calls += 1


class CopilotCache:
    def __init__(self):
        self._values: dict[str, tuple[str, str, Any]] = {}

    def key(self, context: ToolContext, request: str) -> str:
        payload = {"planner_version": "2026-12-23-nlq-3", "workspace": context.workspace_id, "user": context.user_id, "ontology": context.ontology_id,
                   "snapshot": context.snapshot_id, "as_of": context.as_of.isoformat() if context.as_of else None,
                   "recorded_as_of": context.recorded_as_of.isoformat() if context.recorded_as_of else None,
                   "request": " ".join(request.casefold().split())}
        return sha256(json.dumps(payload, sort_keys=True).encode()).hexdigest()

    def get(self, context: ToolContext, request: str):
        item = self._values.get(self.key(context, request))
        return item[2] if item else None

    def put(self, context: ToolContext, request: str, value: Any, *, version: str):
        self._values[self.key(context, request)] = (version, context.workspace_id, value)

    def invalidate(self, *, workspace_id: str, version: str | None = None):
        self._values = {key: value for key, value in self._values.items()
                        if not (value[1] == workspace_id and (version is None or value[0] == version))}


def usage(*, routing_method: str, cache_hit: bool, started: float, provider_calls: int = 0,
          input_tokens: int | None = None, output_tokens: int | None = None) -> dict[str, Any]:
    result = {"routing_method": routing_method, "cache_hit": cache_hit, "provider_calls": provider_calls,
              "execution_ms": int((monotonic() - started) * 1000)}
    if input_tokens is not None: result["input_tokens"] = input_tokens
    if output_tokens is not None: result["output_tokens"] = output_tokens
    return result
