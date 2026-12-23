"""Bounded, read-only multi-step investigation orchestration."""
from dataclasses import dataclass
from time import monotonic
from typing import Any
from pydantic import BaseModel, Field
from backend.app.exceptions.handlers import ApiError
from backend.app.services.copilot_router import IntentRouter
from backend.app.services.copilot_tools import CopilotToolRegistry, ToolContext


class InvestigationStep(BaseModel):
    step_id: str = Field(pattern=r"^[A-Za-z][A-Za-z0-9_-]{0,40}$")
    tool_id: str
    parameters: dict[str, Any] = Field(default_factory=dict)


class InvestigationPlan(BaseModel):
    steps: list[InvestigationStep] = Field(min_length=1, max_length=10)


class OrchestrationResult(BaseModel):
    status: str
    results: list[Any] = Field(default_factory=list)
    trace: list[dict[str, Any]] = Field(default_factory=list)
    evidence_references: list[Any] = Field(default_factory=list)
    failures: list[dict[str, Any]] = Field(default_factory=list)
    limitations: list[str] = Field(default_factory=list)


@dataclass
class InvestigationOrchestrator:
    registry: CopilotToolRegistry
    max_steps: int = 8
    max_results: int = 500
    timeout_ms: int = 15000

    def _bind(self, value, previous):
        if isinstance(value, str) and value.startswith("$step."):
            _, step_id, *path = value.split(".")
            source = previous.get(step_id)
            for key in path:
                if not isinstance(source, dict) or key not in source:
                    raise ApiError(422, "orchestration_binding_unavailable", f"Binding '{value}' is unavailable")
                source = source[key]
            return source
        if isinstance(value, dict): return {key: self._bind(item, previous) for key, item in value.items()}
        if isinstance(value, list): return [self._bind(item, previous) for item in value]
        return value

    def execute(self, plan: InvestigationPlan, context: ToolContext) -> OrchestrationResult:
        if len(plan.steps) > self.max_steps:
            raise ApiError(422, "orchestration_limit", "Investigation plan exceeds the step limit")
        started, previous, seen = monotonic(), {}, set()
        output, trace, failures, evidence = [], [], [], []
        for step in plan.steps:
            if monotonic() - started > self.timeout_ms / 1000:
                failures.append({"step_id": step.step_id, "code": "time_limit"}); break
            if step.step_id in seen or step.tool_id in {item["tool_id"] for item in trace}:
                failures.append({"step_id": step.step_id, "code": "duplicate_or_cycle"}); break
            seen.add(step.step_id)
            try:
                params = self._bind(step.parameters, previous)
                result = self.registry.execute(step.tool_id, params, context)
                data = result.model_dump(mode="json")
                previous[step.step_id] = data.get("data")
                output.append(data)
                evidence.extend(result.evidence_references)
                trace.append({"step_id": step.step_id, "tool_id": step.tool_id, "status": "completed"})
            except ApiError as error:
                failures.append({"step_id": step.step_id, "tool_id": step.tool_id, "code": error.code})
                trace.append({"step_id": step.step_id, "tool_id": step.tool_id, "status": "failed", "code": error.code})
                break
        status = "completed" if not failures and len(output) == len(plan.steps) else "partial_failure" if output else "failed"
        return OrchestrationResult(status=status, results=output[:self.max_results], trace=trace,
                                   evidence_references=evidence[:self.max_results], failures=failures,
                                   limitations=["Results are read-only and bounded."])

    def plan_local(self, question: str, context: ToolContext, router: IntentRouter) -> InvestigationPlan | None:
        parts = [part.strip() for part in question.split(" then ") if part.strip()]
        steps = []
        for index, part in enumerate(parts):
            route = router.route(part, context)
            if route.status == "clarification" or not route.tool_id:
                return None
            steps.append(InvestigationStep(step_id=f"step_{index + 1}", tool_id=route.tool_id, parameters=route.parameters))
        return InvestigationPlan(steps=steps) if steps else None
