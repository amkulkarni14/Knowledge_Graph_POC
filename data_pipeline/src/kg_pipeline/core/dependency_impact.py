"""Bounded, read-only impact analysis over explicit semantic dependencies."""
from __future__ import annotations
from collections import deque, Counter
from typing import Any
from .relationship_semantics import relationship_semantics


def analyze_impact(graph, seeds: list[str], *, max_hops: int = 3, limit: int = 500,
                   entity_type: str | None = None, relationship_type: str | None = None,
                   hidden: set[str] | None = None) -> dict[str, Any]:
    hidden = {str(item).casefold() for item in (hidden or set())}
    queue = deque((seed, [seed]) for seed in sorted(set(seeds)) if seed in graph)
    best: dict[str, list[str]] = {seed: [seed] for seed in sorted(set(seeds)) if seed in graph}
    paths = []
    truncated = False
    while queue:
        node, path = queue.popleft()
        if len(path) - 1 >= max_hops:
            continue
        for left, right, key, attrs in graph.out_edges(node, keys=True, data=True):
            semantics = relationship_semantics(attrs)
            if semantics["category"] != "dependency" or semantics["propagation"] not in {"forward", "both"}:
                continue
            if relationship_type and str(attrs.get("type", key)) != relationship_type:
                continue
            next_node = right
            if semantics["dependency_direction"] == "target_to_source":
                continue
            if entity_type and graph.nodes[next_node].get("label") != entity_type:
                continue
            if next_node in path:
                continue
            next_path = path + [next_node]
            if len(paths) >= limit:
                truncated = True
            if next_node in best and len(best[next_node]) <= len(next_path):
                continue
            best[next_node] = next_path
            queue.append((next_node, next_path))
            if len(paths) >= limit:
                truncated = True
                continue
            metadata = attrs.get("__kg_metadata") or {}
            paths.append({"entity": next_node, "path": next_path, "hops": len(next_path) - 1,
                          "relationship": str(attrs.get("type", key)), "key": str(key),
                          "exposure": "direct" if len(next_path) == 2 else "indirect",
                          "impact_status": "potential_exposure",
                          "provenance": semantics["provenance"],
                          "evidence": [] if "evidence" in hidden else metadata.get("evidence", [])})
    counts = Counter(str(graph.nodes[item["entity"]].get("label", "Entity")) for item in paths)
    depths = Counter(item["hops"] for item in paths)
    return {"seeds": sorted(set(seeds)), "affected_entities": sorted(best),
            "affected_count": len(best), "paths": sorted(paths, key=lambda item: (item["hops"], item["entity"])),
            "breakdown_by_type": dict(sorted(counts.items())),
            "breakdown_by_depth": {str(key): value for key, value in sorted(depths.items())},
            "truncated": truncated, "confirmed_impact_count": 0,
            "notice": "Results are potential exposure only; no severity, probability or causal conclusion was inferred."}


def what_if_disruption(graph, seeds: list[str], **kwargs) -> dict[str, Any]:
    result = analyze_impact(graph, seeds, **kwargs)
    result["scenario"] = {"disrupted_seeds": sorted(set(seeds)), "mode": "read_only"}
    return result
