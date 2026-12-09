"""HTTP contracts; workflow algorithms and domain models remain in kg_pipeline."""
from typing import Annotated, Any, Generic, Literal, TypeVar
from uuid import UUID
from pydantic import BaseModel, ConfigDict, Field, SecretStr, StringConstraints, model_validator
from kg_pipeline.core.ontology_models import (
    AttributeDef, ClassDef, ClassMapping, Ontology, RelationshipDef, RelationshipMapping)
from kg_pipeline.core.s01_scope import ScopeSheet

Text = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
Identifier = Annotated[str, StringConstraints(pattern=r"^[A-Za-z0-9][A-Za-z0-9_-]{0,62}$")]
Column = Annotated[str, StringConstraints(pattern=r"^[A-Za-z_][A-Za-z0-9_]{0,62}$")]
Table = Annotated[str, StringConstraints(pattern=r"^[A-Za-z_][A-Za-z0-9_]{0,62}\.[A-Za-z_][A-Za-z0-9_]{0,62}$")]
BuildId = Annotated[str, StringConstraints(pattern=r"^[0-9]{8}T[0-9]{12}Z$")]
T = TypeVar("T")


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class Result(BaseModel, Generic[T]):
    data: T


class Page(BaseModel, Generic[T]):
    items: list[T]
    total: int
    offset: int
    limit: int


class StageAdviceRequest(StrictModel):
    question: Annotated[str, StringConstraints(max_length=600)] = ""


class StageAdvice(BaseModel):
    mode: Literal["ai", "guide"]
    provider: Literal["gemini", "groq", "rules"] = "rules"
    suggestions: list[Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=500)]] = Field(
        min_length=1, max_length=3)
    facts: dict[str, bool | int | str]
    notice: str | None = None


class SessionCreate(StrictModel):
    name: Text


class OntologySummary(BaseModel):
    id: str
    name: str
    version: int
    status: str
    classes: int
    relationships: int


class WorkspaceSummary(BaseModel):
    source_type: str | None = None
    source_name: str | None = None
    source_files: int = 0
    tables: int | None = None
    columns: int | None = None
    foreign_keys: int | None = None
    table_types: dict[str, int] = Field(default_factory=dict)
    nodes: int | None = None
    edges: int | None = None
    ontology: OntologySummary | None = None


class SessionView(BaseModel):
    id: UUID
    name: str
    completed_stages: list[int]
    source_version: int
    job: dict[str, Any] | None
    expires_in_seconds: int
    summary: WorkspaceSummary = Field(default_factory=WorkspaceSummary)
    updated_at: str | None = None
    active: bool = True
    domain_id: UUID | None = None
    reconnect_required: bool = False
    historical_stages: list[int] = Field(default_factory=list)
    recovery_issues: list[str] = Field(default_factory=list)
    snapshot: dict[str, str] | None = None
    published_build: dict[str, str] | None = None
    build_configuration: "BuildRequest | None" = None


class WorkspaceDirectoryItem(SessionView):
    graph_source: Literal["memory", "snapshot"] | None = None


class WorkspaceDashboard(BaseModel):
    workspaces: list[WorkspaceDirectoryItem]
    total_workspaces: int
    graphs_built: int
    ontologies_created: int | None
    published_graphs: int | None


class ScopeRequest(StrictModel):
    project: Text
    business_questions: list[Text] = Field(max_length=100)
    scope_notes: Annotated[str, StringConstraints(max_length=4000)] = ""
    columns_in_scope: list[Annotated[str, StringConstraints(pattern=r"^[A-Za-z_][A-Za-z0-9_]{0,62}\.[A-Za-z_][A-Za-z0-9_]{0,62}\.[A-Za-z_][A-Za-z0-9_]{0,62}$")]] = Field(default_factory=list, max_length=1000)
    tables_in_scope: list[Table] = Field(default_factory=list, max_length=200)
    sensitive_columns: list[Annotated[str, StringConstraints(max_length=200)]] = Field(default_factory=list, max_length=1000)
    users: list[Text] = Field(default_factory=list, max_length=100)
    later_list: list[Text] = Field(default_factory=list, max_length=100)
    domain_id: UUID | None = None

    def domain(self):
        return ScopeSheet(**self.model_dump(exclude={"domain_id"}))


class DomainRequest(ScopeRequest):
    name: Text
    business_questions: list[Text] = Field(min_length=1, max_length=100)


class SavedDomain(DomainRequest):
    id: UUID


class SavedOntologyVersion(BaseModel):
    version: int | None
    status: str
    classes: int
    relationships: int


class SavedOntology(BaseModel):
    workspace_id: UUID
    workspace_name: str
    ontology_id: str
    name: str
    versions: list[SavedOntologyVersion]
    updated_at: str | None = None


class PostgresRequest(StrictModel):
    host: Annotated[str, StringConstraints(pattern=r"^[A-Za-z0-9._:-]{1,253}$")]
    port: int = Field(default=5432, ge=1, le=65535, strict=True)
    dbname: Text
    user: Text
    password: SecretStr
    sslmode: Literal["disable", "allow", "prefer", "require", "verify-ca", "verify-full"] = "prefer"
    schemas: list[Column] = Field(default_factory=lambda: ["public"], min_length=1, max_length=20)


class DraftRequest(StrictModel):
    mode: Literal["new", "schema"]
    ontology_id: Identifier = "knowledge-graph"
    namespace: Text = "com.example.knowledge-graph"
    name: Text = "Knowledge Graph"
    author: Text = "data.modeller"


class ApiAttribute(AttributeDef):
    model_config = ConfigDict(extra="forbid")
    description: str = Field(default="", max_length=4000)
    source_column: Column | None = None


class ApiClassMapping(ClassMapping):
    model_config = ConfigDict(extra="forbid")
    source_table: Table
    key_columns: list[Column] = Field(min_length=1, max_length=100)
    resolution_columns: list[Column] = Field(default_factory=list, max_length=100)
    watermark_column: Column | None = None


class ApiClass(ClassDef):
    model_config = ConfigDict(extra="forbid")
    description: str = Field(default="", max_length=4000)
    attributes: list[ApiAttribute] = Field(default_factory=list, max_length=500)
    mapping: ApiClassMapping | None = None


class ApiRelationshipMapping(RelationshipMapping):
    model_config = ConfigDict(extra="forbid")
    table: Table
    source_key_columns: list[Column] = Field(min_length=1, max_length=100)
    target_key_columns: list[Column] = Field(min_length=1, max_length=100)
    property_columns: list[Column] = Field(default_factory=list, max_length=500)
    watermark_column: Column | None = None


class ApiRelationship(RelationshipDef):
    model_config = ConfigDict(extra="forbid")
    description: str = Field(default="", max_length=4000)
    properties: list[ApiAttribute] = Field(default_factory=list, max_length=500)
    mapping: ApiRelationshipMapping | None = None


class ApiOntology(Ontology):
    model_config = ConfigDict(extra="forbid")
    ontology_id: Identifier
    namespace: Text
    name: Text
    created_by: Text
    version: int = Field(default=1, ge=1)
    classes: list[ApiClass] = Field(default_factory=list, max_length=500)
    relationships: list[ApiRelationship] = Field(default_factory=list, max_length=2000)
    change_note: str = Field(default="", max_length=4000)


class OntologyRequest(StrictModel):
    ontology: ApiOntology


class SaveDraftRequest(StrictModel):
    name: Text
    ontology: ApiOntology | None = None
    expected_revision: Annotated[str, StringConstraints(pattern=r"^[a-f0-9]{64}$")] | None = None


class CanvasPoint(StrictModel):
    x: float = Field(ge=-1000000, le=1000000)
    y: float = Field(ge=-1000000, le=1000000)


class OntologyLayout(StrictModel):
    positions: dict[Text, CanvasPoint] = Field(default_factory=dict, max_length=500)


class DesignerState(OntologyLayout):
    ontology: Ontology
    revision: str


class ClassRequest(StrictModel):
    definition: ApiClass


class AttributesRequest(StrictModel):
    attributes: list[ApiAttribute] = Field(max_length=500)


class RenameRequest(StrictModel):
    name: Annotated[str, StringConstraints(pattern=r"^[A-Z][A-Za-z0-9_]{0,62}$")]


class RelationshipRequest(StrictModel):
    definition: ApiRelationship


class AIRequest(StrictModel):
    actor: Text
    use_groq: Literal[True] = True
    include_samples: bool = False
    allowed_tables: list[Table] | None = Field(default=None, max_length=200)


class Decision(StrictModel):
    action: Literal["approve", "edit", "reject"]
    payload: dict[str, Any] | None = None

    @model_validator(mode="after")
    def edit_payload(self):
        if self.action == "edit" and not self.payload:
            raise ValueError("Edited decisions require a payload")
        if self.action != "edit" and self.payload is not None:
            raise ValueError("Only edited decisions accept a payload")
        return self


class ReviewRequest(StrictModel):
    actor: Text
    decisions: dict[Text, Decision] = Field(default_factory=dict, max_length=1000)
    acyclic_relationships: list[Text] = Field(default_factory=list, max_length=500)
    watermark_column: Column | None = None


class ApprovalRequest(StrictModel):
    author: Text
    reviewer: Text

    @model_validator(mode="after")
    def distinct_people(self):
        if self.author.casefold() == self.reviewer.casefold():
            raise ValueError("Reviewer must differ from author")
        return self


class ActorRequest(StrictModel):
    actor: Text


class RejectRequest(ActorRequest):
    reason: Annotated[str, StringConstraints(min_length=1, max_length=2000)]


class Rule(StrictModel):
    column: Column
    rule: Literal["non_negative", "allowed_values"]
    values: list[Text] | None = Field(default=None, max_length=100)

    @model_validator(mode="after")
    def allowed_values(self):
        if self.rule == "allowed_values" and not self.values:
            raise ValueError("Allowed values are required")
        if self.rule == "non_negative" and self.values is not None:
            raise ValueError("This rule takes no values")
        return self


class BuildRequest(StrictModel):
    batch_size: int = Field(default=5000, ge=1, le=100000, strict=True)
    business_rules: dict[Table, list[Rule]] | None = Field(default=None, max_length=200)


class SnapshotRequest(StrictModel):
    load_neo4j: bool = False


class GraphNode(BaseModel):
    id: str
    properties: dict[str, Any]


class GraphEdge(BaseModel):
    source: str
    target: str
    key: str
    properties: dict[str, Any]


class GraphView(BaseModel):
    nodes: list[GraphNode]
    edges: list[GraphEdge]
    total_nodes: int
    total_edges: int
    truncated: bool
