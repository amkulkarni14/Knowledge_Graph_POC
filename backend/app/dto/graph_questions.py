from typing import Literal

from pydantic import Field

from backend.app.dto.models import BuildId, GraphView, Identifier, StrictModel


class GraphQuestionRequest(StrictModel):
    question: str = Field(min_length=1, max_length=600)
    previous_question: str | None = Field(default=None, max_length=600)
    ontology_id: Identifier | None = None
    build_id: BuildId | None = None
    mode: Literal["auto", "standard", "reasoning", "local"] = "auto"


class TraversalStep(StrictModel):
    relationship: str
    label: str
    direction: Literal["out", "in"]


class QueryField(StrictModel):
    position: int = Field(ge=0, le=4, strict=True)
    property: str


class QueryFilter(QueryField):
    comparison: Literal["equals", "contains", "gt", "gte", "lt", "lte"]
    literal: str = Field(min_length=1, max_length=150)


class GraphAnalytics(StrictModel):
    steps: list[TraversalStep] = Field(default_factory=list, max_length=4)
    filters: list[QueryFilter] = Field(default_factory=list, max_length=4)
    measure: Literal["count_distinct", "sum", "average", "min", "max"]
    position: int = Field(ge=0, le=4, strict=True)
    property: str | None = None
    group_by: QueryField | None = None
    order: Literal["asc", "desc"] = "desc"
    limit: int = Field(default=10, ge=1, le=40, strict=True)
    min_value: float | None = Field(default=None, ge=0)
    include_ties: bool = False


class GraphQueryPlan(StrictModel):
    operation: Literal["entities", "relationships", "count_entities", "count_relationships", "path", "insights", "clarify", "analytics"]
    label: str | None = Field(default=None, max_length=100)
    relationship: str | None = Field(default=None, max_length=100)
    target_label: str | None = Field(default=None, max_length=100)
    property: str | None = Field(default=None, max_length=100)
    contains: str | None = Field(default=None, min_length=1, max_length=150)
    source_id: str | None = Field(default=None, max_length=180)
    target_id: str | None = Field(default=None, max_length=180)
    analytics: GraphAnalytics | None = None


class GraphAnswer(StrictModel):
    plan: GraphQueryPlan
    count: int
    explanation: str
    explanation_source: Literal["ai_evidence_selection", "calculated", "gemini_graphrag"]
    graph: GraphView
    rows: list[dict]
    followups: list[str]
    provider: Literal["gemini", "groq", "ollama", "rules", "enterprise_llm"] = "groq"
    model: str | None = None
    notice: str | None = None
    insights: list[str] = Field(default_factory=list)
    graphrag: dict | None = None
    retrieval_engine: Literal["networkx_draft", "networkx_snapshot", "neo4j_text2cypher"] = "networkx_draft"
