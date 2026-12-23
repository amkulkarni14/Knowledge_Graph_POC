"""Provider-independent registry for bounded, read-only graph copilot tools."""
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any, Callable, Literal
import networkx as nx
from pydantic import BaseModel, ConfigDict, Field, ValidationError
from backend.app.exceptions.handlers import ApiError


class ToolContext(BaseModel):
    model_config = ConfigDict(extra="forbid", arbitrary_types_allowed=True)
    workspace_id: str
    user_id: str
    ontology_id: str | None = None
    snapshot_id: str | None = None
    as_of: datetime | None = None
    recorded_as_of: datetime | None = None
    hidden_properties: set[str] = Field(default_factory=set)
    max_hops: int = Field(3, ge=1, le=10)
    max_results: int = Field(200, ge=1, le=500)
    timeout_ms: int = Field(5000, ge=100, le=30000)
    graph: Any = Field(default=None, exclude=True)
    comparison_graph: Any = Field(default=None, exclude=True)


class EmptyInput(BaseModel):
    model_config = ConfigDict(extra="forbid")


class EntityInput(BaseModel):
    node_id: str = Field(min_length=1, max_length=300)


class TraversalInput(BaseModel):
    node_id: str = Field(min_length=1, max_length=300)
    mode: Literal["upstream", "downstream", "both"] = "both"
    max_hops: int = Field(3, ge=1, le=10)
    relationship_type: str | None = Field(None, max_length=120)
    entity_type: str | None = Field(None, max_length=120)


class SeedsInput(BaseModel):
    seeds: list[str] = Field(min_length=1, max_length=50)
    max_hops: int = Field(3, ge=1, le=10)
    limit: int = Field(200, ge=1, le=500)


class AnalyticsInput(BaseModel):
    algorithm: str = "all"
    directed: bool = True
    top_k: int = Field(50, ge=1, le=500)


class RelationshipInput(BaseModel):
    source: str = Field(min_length=1, max_length=300)
    target: str = Field(min_length=1, max_length=300)
    key: str = Field(min_length=1, max_length=300)


class ToolResult(BaseModel):
    tool_id: str
    data: Any = None
    evidence_references: list[Any] = Field(default_factory=list)
    provenance: list[Any] = Field(default_factory=list)
    limitations: list[str] = Field(default_factory=list)
    execution: dict[str, Any] = Field(default_factory=dict)


@dataclass(frozen=True)
class ToolSpec:
    tool_id: str
    description: str
    input_model: type[BaseModel]
    handler: Callable[[ToolContext, BaseModel], Any]
    read_only: bool = True


class CopilotToolRegistry:
    def __init__(self):
        self._tools: dict[str, ToolSpec] = {}

    def register(self, spec: ToolSpec):
        if spec.tool_id in self._tools:
            raise ValueError(f"duplicate tool id: {spec.tool_id}")
        if not spec.read_only:
            raise ValueError("copilot tools must be read-only")
        self._tools[spec.tool_id] = spec

    def list(self) -> list[dict[str, str]]:
        return [{"tool_id": spec.tool_id, "description": spec.description} for spec in self._tools.values()]

    def execute(self, tool_id: str, payload: dict[str, Any], context: ToolContext) -> ToolResult:
        spec = self._tools.get(tool_id)
        if spec is None:
            raise ApiError(404, "copilot_tool_unavailable", f"Tool '{tool_id}' is unavailable")
        try:
            arguments = spec.input_model.model_validate(payload)
        except ValidationError as error:
            raise ApiError(422, "copilot_tool_invalid_input", "Tool input failed validation",
                           details=[{"loc": ".".join(map(str, item["loc"])), "msg": item["msg"]} for item in error.errors()]) from None
        started = datetime.now(timezone.utc)
        try:
            value = spec.handler(context, arguments)
        except ApiError:
            raise
        except Exception as error:
            raise ApiError(500, "copilot_tool_execution_failed", "The graph tool failed safely") from error
        if isinstance(value, ToolResult):
            result = value.model_copy(update={"tool_id": tool_id})
        else:
            result = ToolResult(tool_id=tool_id, data=value)
        result.execution = {**result.execution, "workspace_id": context.workspace_id, "snapshot_id": context.snapshot_id,
                            "read_only": True, "duration_ms": max(0, int((datetime.now(timezone.utc) - started).total_seconds() * 1000))}
        return result


def build_registry(*, handlers: dict[str, Callable[[ToolContext, BaseModel], Any]] | None = None) -> CopilotToolRegistry:
    """Register stable adapters; handlers are injected so services remain directly callable and testable."""
    handlers = handlers or {}
    from kg_pipeline.core.dependency_impact import analyze_impact, what_if_disruption
    from kg_pipeline.core.explainability import explain_entity, explain_relationship
    from kg_pipeline.core.relationship_semantics import dependency_traversal
    from kg_pipeline.core.root_cause import investigate_root_causes
    from kg_pipeline.core.semantic_diff import semantic_diff
    from kg_pipeline.core.temporal import temporal_graph_view
    from backend.app.services.graph_intelligence import graph_analytics
    hidden = lambda context: context.hidden_properties
    def require_graph(context):
        if not isinstance(context.graph, (nx.Graph, nx.MultiGraph)):
            raise ApiError(409, "copilot_graph_unavailable", "The authorized graph is unavailable")
        return context.graph
    defaults = {
        "graph.query": lambda c, _: {"nodes": require_graph(c).number_of_nodes(), "edges": require_graph(c).number_of_edges()},
        "entity.search": lambda c, p: {"items": [str(node) for node in list(require_graph(c).nodes)[:c.max_results]]},
        "dependency.traverse": lambda c, p: dependency_traversal(require_graph(c), p.node_id, mode=p.mode, max_hops=min(p.max_hops, c.max_hops), relationship_type=p.relationship_type, entity_type=p.entity_type, limit=c.max_results),
        "impact.analyze": lambda c, p: analyze_impact(require_graph(c), p.seeds, max_hops=min(p.max_hops, c.max_hops), limit=min(p.limit, c.max_results), hidden=hidden(c)),
        "impact.what_if": lambda c, p: what_if_disruption(require_graph(c), p.seeds, max_hops=min(p.max_hops, c.max_hops), limit=min(p.limit, c.max_results), hidden=hidden(c)),
        "root_cause.investigate": lambda c, p: investigate_root_causes(require_graph(c), p.seeds, max_hops=min(p.max_hops, c.max_hops), limit=min(p.limit, c.max_results), as_of=c.as_of, hidden=hidden(c)),
        "graph.analytics": lambda c, p: graph_analytics(require_graph(c), directed=p.directed, max_nodes=5000, max_edges=20000),
        "graph.temporal": lambda c, _: temporal_graph_view(require_graph(c), as_of=c.as_of, recorded_as_of=c.recorded_as_of),
        "snapshot.compare": lambda c, _: semantic_diff(require_graph(c), c.comparison_graph, hidden=hidden(c)) if c.comparison_graph is not None else {"available": False, "reason": "comparison_snapshot_unavailable"},
        "lineage.retrieve": lambda c, p: {"entity": p.node_id, "lineage": (require_graph(c).nodes[p.node_id].get("__kg_metadata") or {}).get("lineage_records", [])} if p.node_id in require_graph(c) else {"available": False, "reason": "entity_unavailable"},
        "explanation.entity": lambda c, p: explain_entity(require_graph(c), p.node_id, hidden=hidden(c)),
        "explanation.relationship": lambda c, p: explain_relationship(require_graph(c), p.source, p.target, p.key, hidden=hidden(c)),
    }
    definitions = [
        ("graph.query", "Validated deterministic graph query", EmptyInput),
        ("entity.search", "Search authorized graph entities", EmptyInput),
        ("dependency.traverse", "Traverse explicit semantic dependencies", TraversalInput),
        ("impact.analyze", "Analyze potential downstream exposure", SeedsInput),
        ("impact.what_if", "Run a read-only disruption scenario", SeedsInput),
        ("root_cause.investigate", "Investigate explicit dependency or causal contributors", SeedsInput),
        ("graph.analytics", "Compute bounded structural analytics", AnalyticsInput),
        ("graph.temporal", "Retrieve a temporal graph view", EmptyInput),
        ("snapshot.compare", "Compare two saved graph snapshots", EmptyInput),
        ("lineage.retrieve", "Retrieve source lineage", EntityInput),
        ("explanation.entity", "Explain an entity from recorded metadata", EntityInput),
        ("explanation.relationship", "Explain a qualified relationship", RelationshipInput),
    ]
    registry = CopilotToolRegistry()
    for tool_id, description, input_model in definitions:
        registry.register(ToolSpec(tool_id, description, input_model, handlers.get(tool_id, defaults[tool_id])))
    return registry
