"""Explicit ontology-driven relationship semantics; never infer causality."""
from __future__ import annotations
from pydantic import BaseModel, ConfigDict
from typing import Any, Literal
from collections import deque


class RelationshipSemantics(BaseModel):
    model_config = ConfigDict(extra="forbid")
    category: Literal["dependency", "association", "containment", "causal", "temporal", "unknown"] = "unknown"
    dependency_direction: Literal["source_to_target", "target_to_source", "bidirectional", "none"] = "none"
    propagation: Literal["forward", "reverse", "both", "none"] = "none"
    provenance: str = "unclassified"


def classify_relationship(metadata: dict[str, Any] | None = None, ontology_definition: dict[str, Any] | None = None) -> dict:
    """Resolve only explicit ontology semantics, with deterministic legacy fallback."""
    source = ontology_definition or metadata or {}
    semantics = source.get("semantics") or source.get("relationship_semantics") or {}
    if not semantics and any(key in source for key in ("semantic_category", "dependency_direction", "propagation")):
        semantics = {"category": source.get("semantic_category", "unknown"),
                     "dependency_direction": source.get("dependency_direction", "none"),
                     "propagation": source.get("propagation", "none")}
    if not isinstance(semantics, dict):
        semantics = {}
    category = semantics.get("category", source.get("semantic_category", "unknown"))
    direction = semantics.get("dependency_direction", source.get("dependency_direction", "none"))
    propagation = semantics.get("propagation", source.get("propagation", "none"))
    allowed = {"dependency", "association", "containment", "causal", "temporal", "unknown"}
    directions = {"source_to_target", "target_to_source", "bidirectional", "none"}
    propagations = {"forward", "reverse", "both", "none"}
    if category not in allowed or direction not in directions or propagation not in propagations:
        return RelationshipSemantics(provenance="invalid_semantics_unclassified").model_dump()
    if category == "unknown":
        direction, propagation = "none", "none"
    return RelationshipSemantics(category=category, dependency_direction=direction,
                                 propagation=propagation,
                                 provenance="ontology_metadata" if semantics or any(k in source for k in (
                                     "semantic_category", "dependency_direction", "propagation")) else "legacy_unclassified").model_dump()


def relationship_semantics(edge: dict[str, Any], ontology_definition: dict[str, Any] | None = None) -> dict:
    """Return privacy-safe semantics while preserving the structural edge direction separately."""
    hidden = {"password", "token", "secret", "api_key", "credential"}
    result = classify_relationship(edge.get("__kg_metadata"), ontology_definition)
    result["structural_source"] = edge.get("source")
    result["structural_target"] = edge.get("target")
    return {key: value for key, value in result.items() if str(key).casefold() not in hidden}


def dependency_traversal(graph, start: str, *, mode: Literal["upstream", "downstream", "both"] = "both",
                         max_hops: int = 3, relationship_type: str | None = None,
                         entity_type: str | None = None, limit: int = 200) -> list[dict]:
    """Traverse only explicitly propagating dependency relationships."""
    if start not in graph:
        return []
    queue = deque([(start, [start], 0)])
    seen = {(start, 0)}
    results = []
    while queue and len(results) < limit:
        node, path, hops = queue.popleft()
        if hops >= max_hops:
            continue
        for left, right, key, attrs in list(graph.out_edges(node, keys=True, data=True)) + list(graph.in_edges(node, keys=True, data=True)):
            for source, target in ((left, right),):
                semantics = relationship_semantics(attrs)
                if semantics["category"] != "dependency" or semantics["propagation"] == "none":
                    continue
                if relationship_type and str(attrs.get("type", key)) != relationship_type:
                    continue
                oriented = semantics["dependency_direction"]
                allowed = (mode in {"upstream", "downstream"} and oriented != "none") or \
                          (mode == "both" and oriented != "none")
                if not allowed:
                    continue
                forward = target if oriented in {"source_to_target", "bidirectional"} else source
                backward = source if oriented in {"source_to_target", "bidirectional"} else target
                next_node = forward if mode == "downstream" else backward if mode == "upstream" else forward
                if entity_type and graph.nodes[next_node].get("label") != entity_type:
                    continue
                if next_node in path:
                    continue
                next_path = path + [next_node]
                results.append({"path": next_path, "hops": hops + 1, "relationship": str(attrs.get("type", key)),
                                "key": str(key), "category": semantics["category"],
                                "provenance": semantics["provenance"]})
                marker = (next_node, hops + 1)
                if marker not in seen:
                    seen.add(marker)
                    queue.append((next_node, next_path, hops + 1))
    return sorted(results, key=lambda item: (item["hops"], item["path"], item["key"]))[:limit]
