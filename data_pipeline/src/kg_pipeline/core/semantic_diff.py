"""Deterministic, privacy-safe semantic comparison of immutable graph snapshots."""
from __future__ import annotations

from typing import Any
import copy

VOLATILE_GRAPH_KEYS = {"built_at", "created_at", "build_id", "path", "checksum", "files"}
SENSITIVE = {"password", "token", "secret", "api_key"}


def _clean(value: Any, hidden: set[str]) -> Any:
    if isinstance(value, dict):
        return {str(k): _clean(v, hidden) for k, v in sorted(value.items(), key=lambda x: str(x[0]))
                if str(k).casefold() not in hidden and str(k).casefold() not in SENSITIVE}
    if isinstance(value, (list, tuple)):
        return [_clean(item, hidden) for item in value]
    if isinstance(value, set):
        return sorted((_clean(item, hidden) for item in value), key=repr)
    return value


def _changes(before: dict, after: dict, hidden: set[str]) -> dict:
    left, right = _clean(before, hidden), _clean(after, hidden)
    keys = sorted(set(left) | set(right))
    return {key: {"before": left.get(key), "after": right.get(key)}
            for key in keys if left.get(key) != right.get(key)}


def semantic_diff(before, after, *, hidden: set[str] | None = None) -> dict:
    """Compare two NetworkX graphs without mutating either input."""
    hidden = {str(item).casefold() for item in (hidden or set())}
    hidden |= SENSITIVE
    before_nodes, after_nodes = set(before.nodes), set(after.nodes)
    added_nodes, removed_nodes = sorted(after_nodes - before_nodes), sorted(before_nodes - after_nodes)
    modified_nodes = []
    for node in sorted(before_nodes & after_nodes, key=str):
        changes = _changes(dict(before.nodes[node]), dict(after.nodes[node]), hidden)
        if changes:
            modified_nodes.append({"id": str(node), "changes": changes,
                                   "type": str(after.nodes[node].get("label", before.nodes[node].get("label", "Entity")))})

    def edge_map(graph):
        return {(str(left), str(key), str(right)): dict(attrs)
                for left, right, key, attrs in graph.edges(keys=True, data=True)}
    left_edges, right_edges = edge_map(before), edge_map(after)
    edge_added = sorted(set(right_edges) - set(left_edges))
    edge_removed = sorted(set(left_edges) - set(right_edges))
    edge_modified = []
    for edge in sorted(set(left_edges) & set(right_edges)):
        changes = _changes(left_edges[edge], right_edges[edge], hidden)
        if changes:
            edge_modified.append({"source": edge[0], "key": edge[1], "target": edge[2], "changes": changes,
                                  "type": str(right_edges[edge].get("type", edge[1]))})
    unchanged_nodes = sorted(before_nodes & after_nodes - {item["id"] for item in modified_nodes}, key=str)
    unchanged_edges = sorted(set(left_edges) & set(right_edges) -
                             {(item["source"], item["key"], item["target"]) for item in edge_modified})
    summary = {"nodes": {}, "relationships": {}}
    for item in modified_nodes:
        summary["nodes"][item["type"]] = summary["nodes"].get(item["type"], 0) + 1
    for edge in edge_added + edge_removed:
        attrs = right_edges.get(edge, left_edges.get(edge, {}))
        kind = str(attrs.get("type", edge[1]))
        summary["relationships"][kind] = summary["relationships"].get(kind, 0) + 1
    for item in edge_modified:
        summary["relationships"][item["type"]] = summary["relationships"].get(item["type"], 0) + 1
    return {"nodes": {"added": [str(x) for x in added_nodes], "removed": [str(x) for x in removed_nodes],
                       "modified": modified_nodes, "unchanged": [str(x) for x in unchanged_nodes]},
            "relationships": {"added": [list(x) for x in edge_added], "removed": [list(x) for x in edge_removed],
                              "modified": edge_modified, "unchanged": [list(x) for x in unchanged_edges]},
            "summary": summary,
            "compatible": before.graph.get("ontology_id") == after.graph.get("ontology_id") or
                          not before.graph.get("ontology_id") or not after.graph.get("ontology_id")}
