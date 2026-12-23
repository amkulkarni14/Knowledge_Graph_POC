"""Deterministic, domain-independent identity resolution shared by source rows."""
from __future__ import annotations
import json
import re
from dataclasses import dataclass, field
from typing import Any

def token(value: Any) -> str:
    return re.sub(r"[^a-z0-9]", "", str(value or "").casefold())

def semantic_token(value: Any) -> str:
    """Normalize source-qualified semantic types without adding domain mappings."""
    raw = str(value or "").casefold()
    parts = [part for part in re.split(r"(?:__|[:/.])", raw) if part]
    result = token(parts[-1] if parts else raw)
    return result[:-1] if result.endswith("s") and not result.endswith("ss") else result

def values(value: Any) -> list[str]:
    if isinstance(value, str):
        try: value = json.loads(value)
        except (TypeError, ValueError): return [value]
    if isinstance(value, (list, tuple, set)): return [str(item) for item in value if item not in (None, "")]
    return [str(value)] if value not in (None, "") else []

def equivalent(left: Any, right: Any, left_unit: Any = None, right_unit: Any = None) -> bool:
    if isinstance(left, (int, float)) and isinstance(right, (int, float)):
        return float(left) == float(right) and token(left_unit) == token(right_unit)
    return token(left) == token(right) and token(left_unit) == token(right_unit)

def resolve_conflict(candidates: list[dict[str, Any]], policy: dict[str, Any] | None) -> tuple[Any, str] | None:
    """Resolve only with an explicit, applicable policy; otherwise remain unresolved."""
    if not policy or not candidates:
        return None
    mode = policy.get("mode")
    if mode == "source_precedence":
        order = [token(item) for item in policy.get("sources", [])]
        ranked = sorted((item for item in candidates if token(item.get("source")) in order),
                        key=lambda item: order.index(token(item["source"])))
        return (ranked[0]["value"], f"source precedence: {ranked[0]['source']}") if ranked else None
    if mode == "latest_valid":
        ranked = sorted((item for item in candidates if item.get("valid_at")), key=lambda item: str(item["valid_at"]), reverse=True)
        return (ranked[0]["value"], f"latest valid: {ranked[0]['valid_at']}") if ranked else None
    if mode == "confidence":
        ranked = sorted((item for item in candidates if item.get("confidence") is not None),
                        key=lambda item: float(item["confidence"]), reverse=True)
        return (ranked[0]["value"], f"highest confidence: {ranked[0]['confidence']}") if ranked else None
    return None

@dataclass
class IdentityMatch:
    canonical_id: str
    reason: str

@dataclass
class SharedIdentityIndex:
    stable: dict[tuple[str, str, str], str] = field(default_factory=dict)
    aliases: dict[tuple[str, str], set[str]] = field(default_factory=dict)

    def _metadata(self, props: dict[str, Any]) -> dict[str, Any]:
        value = props.get("__kg_metadata", {})
        if isinstance(value, str):
            try: value = json.loads(value)
            except (TypeError, ValueError): value = {}
        return value if isinstance(value, dict) else {}

    def candidates(self, class_name: str, row: dict[str, Any], props: dict[str, Any]):
        metadata = self._metadata(props)
        semantic_type = semantic_token(metadata.get("entity_type") or props.get("entity_type") or class_name)
        namespace = token(metadata.get("identifier_namespace") or props.get("identifier_namespace"))
        id_like = next((value for name, value in row.items()
                        if value not in (None, "") and (name.casefold().endswith("_id") or name.casefold().endswith("_key"))), None)
        stable = next((str(value) for value in (metadata.get("canonical_id"), row.get("canonical_id"),
                                                 row.get("source_key"), row.get("identifier"), row.get("code"),
                                                 row.get("id"), id_like)
                      if value not in (None, "")), "")
        mapped_aliases = [value for name, value in {**row, **props}.items()
                          if "alias" in str(name).casefold()]
        aliases = values(metadata.get("aliases")) + values(row.get("aliases"))
        for value in mapped_aliases:
            aliases.extend(values(value))
        return (semantic_type, namespace, token(stable)), [token(value) for value in aliases if token(value)]

    def register(self, class_name: str, row: dict[str, Any], props: dict[str, Any], canonical_id: str) -> None:
        semantic_type, namespace, stable, = self.candidates(class_name, row, props)[0]
        if stable: self.stable[(semantic_type, namespace, stable)] = canonical_id
        for alias in self.candidates(class_name, row, props)[1]:
            self.aliases.setdefault((semantic_type, alias), set()).add(canonical_id)

    def match(self, class_name: str, row: dict[str, Any], props: dict[str, Any]) -> IdentityMatch | None:
        (semantic_type, namespace, stable), aliases = self.candidates(class_name, row, props)
        if stable and (target := self.stable.get((semantic_type, namespace, stable))):
            return IdentityMatch(target, f"stable identifier {stable}")
        matches = {target for alias in aliases for target in self.aliases.get((semantic_type, alias), set())}
        return IdentityMatch(next(iter(matches)), "unambiguous alias") if len(matches) == 1 else None

    def ambiguous_alias(self, class_name: str, row: dict[str, Any], props: dict[str, Any]) -> bool:
        aliases = self.candidates(class_name, row, props)[1]
        matches = {target for alias in aliases for target in self.aliases.get((self.candidates(class_name, row, props)[0], alias), set())}
        return len(matches) > 1
