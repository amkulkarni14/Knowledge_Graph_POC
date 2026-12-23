"""Deterministic, recorded-only evidence and conflict explanations."""
from __future__ import annotations
import copy

RESTRICTED = {"password", "token", "secret", "api_key", "credential"}


def explain_metadata(metadata: dict | None, *, property_name: str | None = None,
                     hidden: set[str] | None = None) -> dict:
    metadata = metadata or {}
    hidden = {str(item).casefold() for item in (hidden or set())} | RESTRICTED
    def safe(value):
        if isinstance(value, dict):
            return {str(k): safe(v) for k, v in value.items() if str(k).casefold() not in hidden}
        if isinstance(value, list):
            return [safe(v) for v in value]
        return value
    contributions = metadata.get("property_contributions", [])
    if property_name:
        contributions = [item for item in contributions if item.get("property_name") == property_name]
    conflicts = metadata.get("property_conflicts", {})
    if property_name:
        conflicts = {property_name: conflicts.get(property_name, [])} if property_name in conflicts else {}
    return {"evidence": safe(metadata.get("evidence", [])),
            "lineage": safe(metadata.get("lineage_records", metadata.get("lineage"))),
            "temporal": safe(metadata.get("temporal")),
            "confidence": metadata.get("confidence"), "negated": metadata.get("negated"),
            "uncertain": metadata.get("uncertain"), "aliases": safe(metadata.get("aliases", [])),
            "property_contributions": safe(contributions), "property_conflicts": safe(conflicts),
            "conflict_resolution": safe(metadata.get("conflict_resolution")),
            "merge_provenance": safe(metadata.get("merge_provenance", metadata.get("merges"))),
            "available": bool(metadata),
            "unavailable": [] if metadata else ["metadata"]}


def explain_entity(graph, node_id: str, *, property_name: str | None = None,
                   hidden: set[str] | None = None) -> dict:
    if node_id not in graph:
        return {"entity": node_id, "available": False, "unavailable": ["entity"]}
    attrs = graph.nodes[node_id]
    result = explain_metadata(attrs.get("__kg_metadata"), property_name=property_name, hidden=hidden)
    result["entity"] = node_id
    result["label"] = attrs.get("label")
    return result


def explain_relationship(graph, source: str, target: str, key: str, *, hidden: set[str] | None = None) -> dict:
    if not graph.has_edge(source, target, key):
        return {"source": source, "target": target, "key": key, "available": False,
                "unavailable": ["relationship"]}
    attrs = graph.edges[source, target, key]
    result = explain_metadata(attrs.get("__kg_metadata"), hidden=hidden)
    result["source"], result["target"], result["key"] = source, target, key
    result["relationship_type"] = attrs.get("type", key)
    result["relationship_properties"] = {k: v for k, v in attrs.items() if str(k).casefold() not in (hidden or set())}
    return result
