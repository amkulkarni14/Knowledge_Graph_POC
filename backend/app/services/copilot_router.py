"""Local-first, schema-constrained routing for the registered copilot tools."""
from dataclasses import dataclass
import re
from typing import Any, Callable
from pydantic import BaseModel, Field
from backend.app.exceptions.handlers import ApiError
from backend.app.services.copilot_tools import CopilotToolRegistry, ToolContext


class RouteResult(BaseModel):
    status: str
    tool_id: str | None = None
    parameters: dict[str, Any] = Field(default_factory=dict)
    clarification: str | None = None
    routing: dict[str, str] = Field(default_factory=dict)
    result: Any = None


@dataclass
class IntentRouter:
    registry: CopilotToolRegistry
    provider: Callable[[str, list[dict[str, str]]], dict[str, Any]] | None = None

    def _entity(self, phrase: str, context: ToolContext) -> tuple[str | None, str | None]:
        graph = context.graph
        if graph is None:
            return None, "The authorized graph is unavailable."
        exact = [str(node) for node in graph.nodes if str(node).casefold() == phrase.casefold()]
        if len(exact) == 1:
            return exact[0], None
        matches = []
        for node, attrs in graph.nodes(data=True):
            values = [node, attrs.get("name"), attrs.get("title"), attrs.get("label")]
            if any(str(value).casefold() == phrase.casefold() for value in values if value is not None):
                matches.append(str(node))
        if len(matches) == 1:
            return matches[0], None
        if len(matches) > 1:
            return None, f"Entity '{phrase}' is ambiguous; choose one of: {', '.join(sorted(matches)[:10])}."
        return None, f"Entity '{phrase}' was not found in the authorized graph."

    def _local(self, question: str, context: ToolContext):
        text = question.strip()
        lower = text.casefold()
        match = re.search(r"(?:entity|node|seed|problem|for|of|what-if)\s+[\"']?([^\"']+?)[\"']?$", text, re.I)
        if "explain" in lower:
            match = re.search(r"explain\s+[\"']?(.+?)(?:\s+evidence|\s+conflict)?[\"']?$", text, re.I)
        phrase = match.group(1).strip() if match else None
        if any(word in lower for word in ("root cause", "root-cause", "contributor")):
            if not phrase: return None, None, "Name the problem entity for root-cause investigation."
            node, issue = self._entity(phrase, context)
            return ("root_cause.investigate", {"seeds": [node]}, None) if node else (None, None, issue)
        if "what-if" in lower or "disruption scenario" in lower:
            if not phrase: return None, None, "Name at least one seed entity for the what-if scenario."
            node, issue = self._entity(phrase, context)
            return ("impact.what_if", {"seeds": [node]}, None) if node else (None, None, issue)
        if "impact" in lower or "affected" in lower or "blast radius" in lower:
            if not phrase: return None, None, "Name at least one seed entity for impact analysis."
            node, issue = self._entity(phrase, context)
            return ("impact.analyze", {"seeds": [node]}, None) if node else (None, None, issue)
        if "analytics" in lower or "centrality" in lower or "pagerank" in lower or "community" in lower:
            return "graph.analytics", {"algorithm": "pagerank" if "pagerank" in lower else "all"}, None
        if "lineage" in lower or "source attribution" in lower:
            if not phrase: return None, None, "Name the entity for lineage retrieval."
            node, issue = self._entity(phrase, context)
            return ("lineage.retrieve", {"node_id": node}, None) if node else (None, None, issue)
        if "explain" in lower or "evidence" in lower or "conflict" in lower:
            if not phrase: return None, None, "Name the entity to explain."
            node, issue = self._entity(phrase, context)
            return ("explanation.entity", {"node_id": node}, None) if node else (None, None, issue)
        if "dependenc" in lower or "upstream" in lower or "downstream" in lower:
            if not phrase: return None, None, "Name the entity for dependency traversal."
            node, issue = self._entity(phrase, context)
            mode = "upstream" if "upstream" in lower else "downstream" if "downstream" in lower else "both"
            return ("dependency.traverse", {"node_id": node, "mode": mode}, None) if node else (None, None, issue)
        if "temporal" in lower or "historical" in lower or "as of" in lower:
            return "graph.temporal", {}, None
        if "snapshot" in lower and "compar" in lower:
            return "snapshot.compare", {}, None
        if "search" in lower or "find" in lower and "entity" in lower:
            return "entity.search", {}, None
        if ("relationship" in lower or "graph" in lower or "how many" in lower or "show" in lower
                or "list" in lower or "give me" in lower or "total" in lower or "highest" in lower
                or "top " in lower or "multiple" in lower or "above" in lower or "over " in lower):
            return "graph.query", {}, None
        return None, None, "I could not identify a supported graph operation."

    def route(self, question: str, context: ToolContext, *, execute: bool = False) -> RouteResult:
        tool_id, parameters, clarification = self._local(question, context)
        method, reason = "local", "matched a supported deterministic intent"
        if tool_id is None and self.provider is not None:
            candidate = self.provider(question, self.registry.list())
            if candidate.get("tool_id") not in {item["tool_id"] for item in self.registry.list()}:
                return RouteResult(status="clarification", clarification="The provider returned an unsupported tool.", routing={"method": "provider_rejected", "reason": "tool is not registered"})
            tool_id, parameters = candidate.get("tool_id"), candidate.get("parameters", {})
            method, reason = "provider", "local routing was unresolved"
            clarification = None
        if tool_id is None:
            return RouteResult(status="clarification", clarification=clarification, routing={"method": method, "reason": reason})
        try:
            spec = next(item for item in self.registry._tools.values() if item.tool_id == tool_id)
            validated = spec.input_model.model_validate(parameters).model_dump(mode="json")
        except Exception as error:
            return RouteResult(status="clarification", clarification="The request is missing valid parameters.", routing={"method": method, "reason": str(error)})
        result = self.registry.execute(tool_id, validated, context) if execute else None
        return RouteResult(status="executed" if execute else "planned", tool_id=tool_id, parameters=validated,
                           routing={"method": method, "reason": reason}, result=result)
