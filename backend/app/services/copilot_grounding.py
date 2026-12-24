"""Deterministic, evidence-grounded Copilot answer projection."""
from typing import Any
from pydantic import BaseModel, Field
from backend.app.services.copilot_tools import ToolResult
from backend.app.services.copilot_orchestration import OrchestrationResult


class GroundedClaim(BaseModel):
    text: str
    status: str = "documented_fact"
    citation_ids: list[str] = Field(default_factory=list)
    uncertainty: str | None = None


class CopilotResponse(BaseModel):
    answer: str
    claims: list[GroundedClaim] = Field(default_factory=list)
    evidence: list[Any] = Field(default_factory=list)
    lineage: list[Any] = Field(default_factory=list)
    conflicts: list[Any] = Field(default_factory=list)
    visualization: dict[str, Any] | None = None
    trace: list[Any] = Field(default_factory=list)
    limitations: list[str] = Field(default_factory=list)
    rows: list[Any] = Field(default_factory=list)
    total_count: int | None = None
    visualization: dict[str, Any] | None = None
    grounded: bool = True


def _walk(value):
    if isinstance(value, dict):
        yield value
        for item in value.values(): yield from _walk(item)
    elif isinstance(value, list):
        for item in value: yield from _walk(item)


def ground(result: ToolResult | OrchestrationResult, *, question: str = "", hidden: set[str] | None = None) -> CopilotResponse:
    hidden = {str(item).casefold() for item in (hidden or set())} | {"password", "token", "secret", "credential", "api_key"}
    evidence, lineage, conflicts, claims = [], [], [], []
    payload = result.model_dump(mode="json")
    for item in _walk(payload):
        for key, target in (("evidence", evidence), ("evidence_references", evidence), ("lineage", lineage), ("lineage_records", lineage), ("property_conflicts", conflicts)):
            value = item.get(key)
            if value and key.casefold() not in hidden:
                target.extend(value if isinstance(value, list) else [value])
    # Stable citation IDs come only from recorded evidence; no citation is fabricated.
    citations = {str(item.get("id") or item.get("evidence_id")) for item in evidence if isinstance(item, dict) and (item.get("id") or item.get("evidence_id"))}
    data = payload.get("data")
    status = "documented_fact"
    if isinstance(data, dict) and ("potential_exposure" in str(data) or data.get("impact_status") == "potential_exposure"):
        status = "potential_finding"
    if isinstance(data, dict) and data.get("available") is False:
        status = "insufficient_evidence"
    if data is not None:
        claims.append(GroundedClaim(text=f"Verified result returned by {payload.get('tool_id', 'the selected tool')}.", status=status,
                                    citation_ids=sorted(citations), uncertainty="Evidence is unavailable." if not citations else None))
    limitations = list(payload.get("limitations") or [])
    result_rows = data.get("rows", []) if isinstance(data, dict) and isinstance(data.get("rows"), list) else []
    total_count = data.get("count") if isinstance(data, dict) and isinstance(data.get("count"), int) else None
    visualization = data.get("graph") if isinstance(data, dict) and isinstance(data.get("graph"), dict) else None
    if isinstance(result, OrchestrationResult):
        limitations.extend(f"Step {item.get('step_id')} failed: {item.get('code')}" for item in result.failures)
        trace = result.trace
    else:
        trace = [payload.get("execution", {})]
    if payload.get("truncated") or (isinstance(data, dict) and data.get("truncated")):
        limitations.append("The result was truncated by a bounded execution limit.")
    if conflicts:
        limitations.append("Conflicting values are preserved; no unsupported value was selected here.")
    # Calculated graph-question results are already verified by the local executor.
    # Preserve their bounded explanation instead of replacing it with the generic
    # evidence warning used for tools that returned no user-facing result.
    if isinstance(data, dict) and isinstance(data.get("explanation"), str) and data["explanation"]:
        claims[0].text = data["explanation"] if claims else data["explanation"]
        answer = data["explanation"]
    else:
        answer = claims[0].text if claims else "Insufficient verified evidence to answer this request."
    return CopilotResponse(answer=answer, claims=claims, evidence=evidence, lineage=lineage, conflicts=conflicts,
                           trace=trace, limitations=sorted(set(limitations)), rows=result_rows,
                           total_count=total_count, visualization=visualization,
                           grounded=bool(claims and (citations or data is not None)))


def validate(response: CopilotResponse) -> CopilotResponse:
    known = {citation for item in response.evidence if isinstance(item, dict)
             for citation in [str(item.get("id") or item.get("evidence_id"))] if citation not in {"None"}}
    for claim in response.claims:
        if any(citation not in known for citation in claim.citation_ids):
            return CopilotResponse(answer="Insufficient verified evidence to answer this request.",
                                   limitations=["An unsupported citation was rejected."], grounded=False)
    return response
