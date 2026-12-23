"""Versioned, domain-independent intermediate knowledge representation."""
from typing import Any
from pydantic import BaseModel, ConfigDict, Field, model_validator
from kg_pipeline.core.temporal import normalize_temporal

SCHEMA_VERSION = "kgstudio.canonical-knowledge/v1"

class Evidence(BaseModel):
    model_config = ConfigDict(extra="forbid")
    document_id: str
    block: int = Field(ge=0)
    locator: dict[str, str | int] = Field(default_factory=dict)
    quote: str = Field(min_length=1, max_length=12000)

class Entity(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id: str = Field(min_length=1, max_length=240)
    type: str = Field(min_length=1, max_length=120)
    properties: dict[str, Any] = Field(default_factory=dict)
    evidence: list[Evidence] = Field(min_length=1)
    confidence: float = Field(ge=0, le=1)
    negated: bool = False
    uncertain: bool = False
    temporal: dict[str, Any] = Field(default_factory=dict)

    @model_validator(mode="after")
    def normalize_temporal_metadata(self):
        self.temporal = normalize_temporal(self.temporal)
        return self

class Relationship(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id: str = Field(min_length=1, max_length=240)
    type: str = Field(min_length=1, max_length=120)
    source: str = Field(min_length=1)
    target: str = Field(min_length=1)
    properties: dict[str, Any] = Field(default_factory=dict)
    evidence: list[Evidence] = Field(min_length=1)
    confidence: float = Field(ge=0, le=1)
    negated: bool = False
    uncertain: bool = False
    temporal: dict[str, Any] = Field(default_factory=dict)

    @model_validator(mode="after")
    def normalize_temporal_metadata(self):
        self.temporal = normalize_temporal(self.temporal)
        return self

class KnowledgeDocument(BaseModel):
    model_config = ConfigDict(extra="forbid")
    schema_version: str = SCHEMA_VERSION
    metadata: dict[str, Any] = Field(default_factory=dict)
    entities: list[Entity] = Field(default_factory=list)
    relationships: list[Relationship] = Field(default_factory=list)

    @model_validator(mode="after")
    def valid_endpoints(self):
        ids = {entity.id for entity in self.entities}
        bad = [edge.id for edge in self.relationships if edge.source not in ids or edge.target not in ids]
        if bad:
            raise ValueError(f"relationship endpoints are missing: {', '.join(bad[:5])}")
        return self

def schema() -> dict:
    return KnowledgeDocument.model_json_schema()

def transform(instruction: str, document_id: str, blocks: list[dict], metadata: dict) -> KnowledgeDocument:
    from backend.app.services import gemini_provider
    text = "\n".join(f"[{i}] {block['text']}" for i, block in enumerate(blocks))
    for attempt in range(2):
        try:
            result = gemini_provider.complete(instruction, {"document_id": document_id, "metadata": metadata,
                                                             "text": text[:280000]}, schema=schema())
            break
        except Exception:
            if attempt == 1:
                raise
    result.setdefault("schema_version", SCHEMA_VERSION)
    result.setdefault("metadata", metadata)
    return KnowledgeDocument.model_validate(result)

def transform_chunks(instruction: str, document_id: str, blocks: list[dict], metadata: dict,
                     chunk_size: int = 40) -> KnowledgeDocument:
    """Retry bounded chunks and merge only schema-valid, evidence-backed results."""
    entities, relationships = {}, {}
    for offset in range(0, len(blocks), chunk_size):
        result = transform(instruction, document_id, blocks[offset:offset + chunk_size], metadata)
        for entity in result.entities:
            entities.setdefault((entity.type, entity.id), entity)
        for relationship in result.relationships:
            relationships.setdefault((relationship.type, relationship.source, relationship.target), relationship)
    entity_ids = set(entities)
    valid_relationships = [relationship for relationship in relationships.values()
                           if (next((key for key in entity_ids if key[1] == relationship.source), None) is not None
                               and next((key for key in entity_ids if key[1] == relationship.target), None) is not None)]
    return KnowledgeDocument(schema_version=SCHEMA_VERSION, metadata=metadata,
                             entities=list(entities.values()), relationships=valid_relationships)
