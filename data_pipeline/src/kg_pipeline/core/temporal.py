"""Domain-independent temporal normalization for canonical graph metadata."""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Any
import hashlib
import json
from pydantic import BaseModel, ConfigDict, Field, model_validator


class TemporalInterval(BaseModel):
    model_config = ConfigDict(extra="forbid")
    valid_from: datetime | None = None
    valid_to: datetime | None = None
    recorded_at: datetime | None = None
    superseded_at: datetime | None = None
    precision: str | None = None
    validity_known: bool = False

    @model_validator(mode="after")
    def valid_range(self):
        if self.valid_from is not None and self.valid_to is not None and self.valid_from >= self.valid_to:
            raise ValueError("valid_from must be earlier than valid_to under [start, end) semantics")
        return self


class PropertyContribution(BaseModel):
    """One typed source assertion; retained even when superseded or deleted."""
    model_config = ConfigDict(extra="forbid")
    contribution_id: str
    property_name: str
    value: Any
    value_type: str
    interval: TemporalInterval
    source_record_id: str | None = None
    evidence_refs: list[str] = Field(default_factory=list)
    deleted: bool = False


def contribution_id(property_name: str, value: Any, interval: dict[str, Any] | None,
                    source_record_id: str | None = None) -> str:
    body = json.dumps({"property": property_name, "value": value, "interval": interval or {},
                       "source_record_id": source_record_id}, sort_keys=True, default=str,
                      separators=(",", ":"))
    return hashlib.sha256(body.encode("utf-8")).hexdigest()


def make_property_contribution(property_name: str, value: Any, temporal: dict[str, Any] | None = None,
                               *, source_record_id: str | None = None,
                               evidence_refs: list[str] | None = None, deleted: bool = False) -> PropertyContribution:
    normalized = normalize_temporal(temporal)
    interval = TemporalInterval.model_validate(normalized["normalized"])
    return PropertyContribution(
        contribution_id=contribution_id(property_name, value, normalized["original"], source_record_id),
        property_name=property_name, value=value, value_type=type(value).__name__, interval=interval,
        source_record_id=source_record_id, evidence_refs=sorted(set(evidence_refs or [])), deleted=deleted)


def property_history(contributions: list[PropertyContribution | dict[str, Any]]) -> list[PropertyContribution]:
    """Return deterministic, idempotently deduplicated contribution history."""
    unique = {}
    for item in contributions:
        current = item if isinstance(item, PropertyContribution) else PropertyContribution.model_validate(item)
        unique[current.contribution_id] = current
    return sorted(unique.values(), key=lambda item: (item.interval.valid_from or datetime.min.replace(tzinfo=timezone.utc),
                                                     item.contribution_id))


def point_in_time_value(contributions: list[PropertyContribution | dict[str, Any]], instant: datetime) -> Any:
    """Return the latest recorded non-deleted value effective at ``instant``.

    Overlapping assertions remain history; deterministic recorded time and ID
    ordering choose the visible value without discarding either contribution.
    """
    valid = [item for item in property_history(contributions)
             if not item.deleted and item.interval.validity_known and
             ((item.interval.valid_from is None or _timestamp(instant) >= item.interval.valid_from) and
              (item.interval.valid_to is None or _timestamp(instant) < item.interval.valid_to))]
    if not valid:
        return None
    valid.sort(key=lambda item: (item.interval.recorded_at or datetime.min.replace(tzinfo=timezone.utc),
                                 item.contribution_id))
    return valid[-1].value


def overlapping_conflicts(contributions: list[PropertyContribution | dict[str, Any]]) -> list[list[str]]:
    """Identify differing values whose known validity intervals overlap."""
    items = property_history(contributions)
    conflicts = []
    for index, left in enumerate(items):
        for right in items[index + 1:]:
            if left.deleted or right.deleted or left.value == right.value:
                continue
            if not left.interval.validity_known or not right.interval.validity_known:
                continue
            left_end = left.interval.valid_to
            right_end = right.interval.valid_to
            starts_before_end = left_end is None or right.interval.valid_from is None or right.interval.valid_from < left_end
            reverse = right_end is None or left.interval.valid_from is None or left.interval.valid_from < right_end
            if starts_before_end and reverse:
                conflicts.append([left.contribution_id, right.contribution_id])
    return conflicts


def _timestamp(value: Any) -> datetime | None:
    if value in (None, ""):
        return None
    if isinstance(value, datetime):
        stamp = value
    else:
        text = str(value).strip()
        if len(text) == 10 and text[4] == "-":
            stamp = datetime.fromisoformat(text).replace(tzinfo=timezone.utc)
        else:
            stamp = datetime.fromisoformat(text.replace("Z", "+00:00"))
    if stamp.tzinfo is None:
        stamp = stamp.replace(tzinfo=timezone.utc)
    return stamp.astimezone(timezone.utc)


def normalize_temporal(value: dict[str, Any] | None) -> dict[str, Any]:
    """Normalize legacy fields without deleting the original temporal payload."""
    original = dict(value or {})
    if "normalized" in original and isinstance(original["normalized"], dict):
        # Canonical documents may be validated more than once during staging;
        # normalization is deliberately idempotent.
        TemporalInterval.model_validate(original["normalized"])
        return original
    interval = TemporalInterval(
        valid_from=_timestamp(original.get("valid_from")),
        valid_to=_timestamp(original.get("valid_to")),
        recorded_at=_timestamp(original.get("recorded_at")),
        superseded_at=_timestamp(original.get("superseded_at")),
        precision=original.get("precision"),
        # Missing dates mean unknown validity; they are not an unlimited interval.
        validity_known=bool(original.get("valid_from") or original.get("valid_to")),
    )
    normalized = interval.model_dump(mode="json")
    return {**original, "normalized": normalized, "original": original}


def effective_at(temporal: dict[str, Any], instant: datetime) -> bool:
    interval = TemporalInterval.model_validate(temporal.get("normalized", temporal))
    instant = _timestamp(instant)
    if instant is None or not interval.validity_known:
        return False
    return ((interval.valid_from is None or instant >= interval.valid_from) and
            (interval.valid_to is None or instant < interval.valid_to))


def recorded_at_or_before(temporal: dict[str, Any], instant: datetime) -> bool:
    interval = TemporalInterval.model_validate(temporal.get("normalized", temporal))
    stamp = _timestamp(instant)
    return interval.recorded_at is not None and stamp is not None and interval.recorded_at <= stamp


def interval_overlaps(temporal: dict[str, Any], start: datetime, end: datetime) -> bool:
    """Return whether a known [start, end) validity interval overlaps a query."""
    item = TemporalInterval.model_validate(temporal.get("normalized", temporal))
    if not item.validity_known or _timestamp(start) >= _timestamp(end):
        return False
    return ((item.valid_to is None or _timestamp(start) < item.valid_to) and
            (item.valid_from is None or item.valid_from < _timestamp(end)))


def historical_property_values(metadata: dict[str, Any], property_name: str, *, as_of: datetime | None = None,
                               recorded_as_of: datetime | None = None, include_unknown: bool = False,
                               hidden: set[str] | None = None) -> list[dict[str, Any]]:
    """Read property contribution history without changing the graph metadata."""
    if property_name.casefold() in {str(item).casefold() for item in (hidden or set())}:
        return []
    result = []
    for item in property_history(metadata.get("property_contributions", [])):
        if item.property_name != property_name or item.deleted:
            continue
        if as_of is not None and (not item.interval.validity_known and not include_unknown):
            continue
        if as_of is not None and item.interval.validity_known and not effective_at({"normalized": item.interval.model_dump()}, as_of):
            continue
        if recorded_as_of is not None and not recorded_at_or_before({"normalized": item.interval.model_dump()}, recorded_as_of):
            continue
        result.append(item.model_dump(mode="json"))
    return result


def temporal_graph_view(graph, *, as_of: datetime | None = None, recorded_as_of: datetime | None = None,
                        overlap: tuple[datetime, datetime] | None = None, include_unknown: bool = False,
                        hidden: set[str] | None = None):
    """Return a filtered copy of a graph, retaining only temporally valid endpoints/edges."""
    import copy
    result = graph.__class__()
    for node, attrs in graph.nodes(data=True):
        temporal = (attrs.get("__kg_metadata") or {}).get("temporal", {})
        known = bool(temporal.get("normalized", {}).get("validity_known", temporal.get("valid_from") or temporal.get("valid_to")))
        valid = include_unknown or known
        if as_of is not None and known:
            valid = effective_at(temporal, as_of)
        if recorded_as_of is not None and valid:
            valid = recorded_at_or_before(temporal, recorded_as_of) if temporal.get("recorded_at") else False
        if overlap is not None and valid:
            valid = interval_overlaps(temporal, overlap[0], overlap[1])
        if valid:
            result.add_node(node, **copy.deepcopy(attrs))
    for left, right, key, attrs in graph.edges(keys=True, data=True):
        if left not in result or right not in result:
            continue
        temporal = (attrs.get("__kg_metadata") or {}).get("temporal", {})
        known = bool(temporal.get("normalized", {}).get("validity_known", temporal.get("valid_from") or temporal.get("valid_to")))
        valid = include_unknown or known
        if as_of is not None and known:
            valid = effective_at(temporal, as_of)
        if recorded_as_of is not None and valid:
            valid = recorded_at_or_before(temporal, recorded_as_of) if temporal.get("recorded_at") else False
        if overlap is not None and valid:
            valid = interval_overlaps(temporal, overlap[0], overlap[1])
        if valid:
            result.add_edge(left, right, key=key, **copy.deepcopy(attrs))
    result.graph.update(copy.deepcopy(graph.graph))
    return result
