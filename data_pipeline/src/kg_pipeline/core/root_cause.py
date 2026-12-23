"""Evidence-constrained, deterministic root-cause investigation."""
from __future__ import annotations
from collections import deque
from datetime import datetime
from .relationship_semantics import relationship_semantics


def _recorded_at(metadata):
    temporal = (metadata or {}).get("temporal") or {}
    return temporal.get("recorded_at") or (temporal.get("normalized") or {}).get("recorded_at")


def _temporal_rank(recorded_at, as_of):
    if not recorded_at:
        return 0, "unknown"
    try:
        point = datetime.fromisoformat(str(recorded_at).replace("Z", "+00:00"))
        if point.tzinfo is None and as_of is not None:
            point = point.replace(tzinfo=as_of.tzinfo)
        if as_of is None:
            return 1, "recorded"
        return (2 if point <= as_of else 1), ("before_or_at_as_of" if point <= as_of else "after_as_of")
    except (TypeError, ValueError):
        return 0, "unknown"


def investigate_root_causes(graph, problems: list[str], *, max_hops: int = 3, limit: int = 100,
                            as_of: datetime | None = None, hidden: set[str] | None = None) -> dict:
    hidden = {str(item).casefold() for item in (hidden or set())}
    queue = deque((item, [item]) for item in sorted(set(problems)) if item in graph)
    seen = {(item, 0) for item in problems}
    candidates = {}
    truncated = False
    while queue:
        problem, path = queue.popleft()
        if len(path) - 1 >= max_hops:
            continue
        for left, right, key, attrs in list(graph.in_edges(problem, keys=True, data=True)) + list(graph.out_edges(problem, keys=True, data=True)):
            semantics = relationship_semantics(attrs)
            if semantics["category"] not in {"dependency", "causal"} or semantics["dependency_direction"] == "none":
                continue
            candidate = left if right == problem else right
            if candidate in path:
                continue
            next_path = path + [candidate]
            metadata = attrs.get("__kg_metadata") or {}
            evidence = [] if "evidence" in hidden else metadata.get("evidence", [])
            supporting = [] if "evidence" in hidden else metadata.get("supporting_evidence", evidence)
            contradictory = [] if "evidence" in hidden else metadata.get("contradictory_evidence", [])
            temporal_rank, temporal_relevance = _temporal_rank(_recorded_at(metadata), as_of)
            causal = bool(metadata.get("causal_finding") or semantics["category"] == "causal")
            item = {"candidate": candidate, "problem": problem, "path": next_path,
                    "hops": len(next_path) - 1, "relationship": str(attrs.get("type", key)),
                    "classification": "documented_causal_finding" if causal else "potential_contributor",
                    "provenance": semantics["provenance"], "evidence": evidence,
                    "supporting_evidence": supporting, "contradictory_evidence": contradictory,
                    "lineage": metadata.get("lineage_records", metadata.get("lineage")),
                    "temporal": metadata.get("temporal"),
                    "temporal_relevance": temporal_relevance, "temporal_rank": temporal_rank,
                    "missing_evidence": not bool(evidence),
                    "unknown_validity": not bool(metadata.get("temporal"))}
            existing = candidates.get(candidate)
            if existing is None or (len(item["evidence"]) > len(existing["evidence"])
                                   or item["temporal_rank"] > existing["temporal_rank"]
                                   or item["hops"] < existing["hops"]):
                candidates[candidate] = item
            marker = (candidate, len(next_path) - 1)
            if marker not in seen:
                seen.add(marker)
                queue.append((candidate, next_path))
    rows = list(candidates.values())
    rows.sort(key=lambda item: (-len(item["evidence"]), -item["temporal_rank"], item["hops"], item["candidate"]))
    if len(rows) > limit:
        truncated = True
        rows = rows[:limit]
    return {"problems": sorted(set(problems)), "candidates": rows, "candidate_count": len(rows),
            "truncated": truncated, "confirmed_causal_count": sum(item["classification"] == "documented_causal_finding" for item in rows),
            "notice": "Connectivity and temporal relevance identify potential contributors only; causality requires recorded causal evidence."}
