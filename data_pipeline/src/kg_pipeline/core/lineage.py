"""Canonical, privacy-safe source lineage envelopes."""
from __future__ import annotations
import copy

RESTRICTED = {"password", "token", "secret", "api_key", "credential"}


def normalize_lineage(metadata: dict | None, *, source_namespace: str | None = None,
                      source_type: str | None = None, asset: str | None = None,
                      record_id: str | None = None, field: str | None = None,
                      locator: dict | None = None, contribution_id: str | None = None,
                      transformation: str | None = None, identity_resolution: str | None = None) -> dict:
    """Normalize legacy ``lineage.sources`` while retaining all provenance."""
    result = copy.deepcopy(metadata or {})
    legacy = result.get("lineage", {})
    if isinstance(legacy, list):
        sources = [str(item) for item in legacy]
        envelope = {"sources": sorted(set(sources))}
    elif isinstance(legacy, dict):
        envelope = legacy
        sources = list(envelope.get("sources", []))
    else:
        sources, envelope = [], {}
    if source_namespace and source_namespace not in sources:
        sources.append(source_namespace)
    envelope["sources"] = sorted(set(str(item) for item in sources))
    records = envelope.setdefault("records", [])
    if any((source_namespace, asset, record_id, field)) and str(field or "").casefold() not in RESTRICTED:
        item = {"source_namespace": source_namespace, "source_type": source_type, "asset": asset,
                "record_id": record_id, "field": field, "locator": locator,
                "contribution_id": contribution_id, "transformation": transformation,
                "identity_resolution": identity_resolution}
        item = {key: value for key, value in item.items() if value is not None}
        item = {key: value for key, value in item.items() if key.casefold() not in RESTRICTED}
        if item and item not in records:
            records.append(item)
    envelope["records"] = sorted(records, key=lambda item: repr(item))
    result["lineage"] = envelope
    return result
