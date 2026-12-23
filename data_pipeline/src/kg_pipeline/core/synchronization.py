"""Deterministic, persisted inputs for future incremental synchronization."""
from __future__ import annotations

import hashlib
import json
import copy
from typing import Any


class DeltaPlanError(ValueError):
    pass


class UnsupportedDeltaError(DeltaPlanError):
    pass


def apply_incremental_graph(committed_graph, refreshed_graph, plan: dict, ownership: dict | None = None):
    """Copy-on-write merge of a filtered semantic build into a committed graph.

    ``refreshed_graph`` must contain only changed records and the endpoint
    dependencies needed by changed relationships.  Unaffected graph objects are
    therefore never rebuilt or replaced.
    """
    candidate = copy.deepcopy(committed_graph)
    changed = {kind: set() for kind in ("inserted", "updated", "deleted")}
    for source in plan.get("sources", {}).values():
        for asset in source.get("assets", {}).values():
            for kind in changed:
                changed[kind].update(asset.get(kind, ()))
    if not changed["inserted"] and not changed["updated"] and not changed["deleted"]:
        return candidate, {"nodes": 0, "edges": 0}

    # Filtered builds carry stable source keys in node/edge metadata. Replace
    # only objects whose source record is in the server-generated delta.
    def source_ref(attrs):
        return str(attrs.get("source_record_id") or attrs.get("source_key") or "")

    changed_refs = changed["inserted"] | changed["updated"] | changed["deleted"]
    node_ids = set()
    for node_id, attrs in refreshed_graph.nodes(data=True):
        # NetworkX creates empty endpoint nodes while adding a filtered edge;
        # those are dependencies, not fresh node contributions.
        if attrs or node_id not in candidate:
            candidate.nodes[node_id].clear() if node_id in candidate else candidate.add_node(node_id)
            candidate.nodes[node_id].update(copy.deepcopy(attrs))
            node_ids.add(node_id)
    edge_ids = set()
    for source, target, key, attrs in refreshed_graph.edges(keys=True, data=True):
        edge_ids.add((source, target, key))
        if candidate.has_edge(source, target, key):
            candidate.edges[source, target, key].clear()
            candidate.edges[source, target, key].update(copy.deepcopy(attrs))
        else:
            candidate.add_edge(source, target, key=key, **copy.deepcopy(attrs))

    # Ownership is authoritative for deletions. Remove only contributions that
    # belong exclusively to deleted source records; shared objects survive.
    deleted = changed["deleted"]
    own = ownership or {}
    for node_id, refs in own.get("nodes", {}).items():
        if deleted.intersection(refs) and set(refs).issubset(deleted) and node_id in candidate:
            candidate.remove_node(node_id)
    for edge_id, refs in own.get("edges", {}).items():
        if deleted.intersection(refs) and set(refs).issubset(deleted):
            parts = str(edge_id).split("|", 2)
            if len(parts) == 3 and candidate.has_edge(parts[0], parts[1], parts[2]):
                candidate.remove_edge(parts[0], parts[1], parts[2])
    return candidate, {"nodes": len(node_ids), "edges": len(edge_ids)}


def _typed(value: Any) -> Any:
    if isinstance(value, dict):
        return {str(key): _typed(value[key]) for key in sorted(value, key=str)}
    if isinstance(value, (list, tuple)):
        return {"__type__": type(value).__name__, "items": [_typed(item) for item in value]}
    if isinstance(value, set):
        return {"__type__": "set", "items": sorted((_typed(item) for item in value), key=repr)}
    if value is None or isinstance(value, (bool, int, float, str)):
        return {"__type__": type(value).__name__, "value": value}
    return {"__type__": type(value).__name__, "value": str(value)}


def fingerprint(value: Any) -> str:
    body = json.dumps(_typed(value), sort_keys=True, separators=(",", ":"), ensure_ascii=False)
    return hashlib.sha256(body.encode("utf-8")).hexdigest()


def source_record_id(namespace: str, asset: str, key: Any) -> str:
    return f"{namespace}:{asset}:{fingerprint(key)[:32]}"


def record_fingerprint(record: dict[str, Any]) -> str:
    return fingerprint(record)


def ownership_from_contributions(contributions: list[dict[str, Any]], *, baseline: dict | None = None) -> dict:
    """Build deterministic ownership from source-record contributions, not counters."""
    if baseline is None:
        baseline = {"nodes": {}, "edges": {}, "properties": {}}
    result = {"version": 1, "nodes": {}, "edges": {}, "properties": {}}
    for item in contributions:
        namespace = str(item.get("namespace") or "source")
        record_id = str(item.get("record_id") or "")
        if not record_id:
            raise ValueError("ownership contribution requires a stable source record ID")
        source_ref = record_id if record_id.startswith(f"{namespace}:") else f"{namespace}:{record_id}"
        node_id = item.get("node_id")
        edge_id = item.get("edge_id")
        if node_id is not None:
            result["nodes"].setdefault(str(node_id), set()).add(source_ref)
        if edge_id is not None:
            result["edges"].setdefault(str(edge_id), set()).add(source_ref)
        for prop in item.get("properties", ()):
            if prop in {"password", "token", "secret", "api_key"}:
                continue
            target = str(node_id if node_id is not None else edge_id or "")
            if target:
                result["properties"].setdefault(f"{target}:{prop}", set()).add(source_ref)
    for section in ("nodes", "edges", "properties"):
        result[section] = {key: sorted(values) for key, values in sorted(result[section].items())}
    return result


def apply_node_delta(graph, committed_manifest: dict, delta_plan: dict, contributions: list[dict[str, Any]], *,
                     sensitive: set[str] | None = None, ownership: dict | None = None):
    """Apply node/property contributions to a copy; the input graph is never changed."""
    if delta_plan.get("snapshot") != committed_manifest.get("snapshot"):
        raise DeltaPlanError("stale delta plan")
    sensitive = {str(item).casefold() for item in (sensitive or set())}
    candidate = copy.deepcopy(graph)
    grouped: dict[str, list[dict[str, Any]]] = {}
    edge_groups: dict[str, list[dict[str, Any]]] = {}
    for item in contributions:
        node_id = str(item.get("node_id") or "")
        if not node_id or not item.get("record_id"):
            raise DeltaPlanError("node contribution requires stable record and graph IDs")
        if item.get("identity_key_changed"):
            raise UnsupportedDeltaError(f"identity key changed for {item['record_id']}")
        if item.get("edge_id"):
            edge_groups.setdefault(str(item["edge_id"]), []).append(item)
        grouped.setdefault(node_id, []).append(item)
    for node_id, items in grouped.items():
        attrs = dict(candidate.nodes[node_id]) if node_id in candidate else {"label": items[0].get("label", "Entity")}
        values: dict[str, list[Any]] = {}
        aliases, lineage, evidence = set(), set(), []
        for item in items:
            for name, value in (item.get("properties") or {}).items():
                if str(name).casefold() not in sensitive:
                    values.setdefault(str(name), []).append(value)
            aliases.update(str(value) for value in item.get("aliases", []) if value is not None)
            lineage.add(str(item.get("namespace") or "source"))
            evidence.extend(item.get("evidence", []))
        for name in list(attrs):
            if name not in {"label", "__kg_metadata", "kg_metadata"} and name not in values:
                del attrs[name]
        conflicts = {}
        for name, options in values.items():
            unique = list(dict.fromkeys(options))
            if len(unique) == 1:
                attrs[name] = unique[0]
            else:
                conflicts[name] = [{"value": value} for value in unique]
                attrs.pop(name, None)
        prior_metadata = attrs.get("__kg_metadata", {}) if isinstance(attrs.get("__kg_metadata"), dict) else {}
        metadata = {"aliases": sorted(aliases), "lineage": {"sources": sorted(lineage)},
                    "evidence": evidence}
        for key in ("temporal", "property_contributions", "original_identifiers"):
            if key in prior_metadata:
                metadata[key] = copy.deepcopy(prior_metadata[key])
        for item in items:
            incoming = item.get("metadata") or {}
            if isinstance(incoming, dict):
                for key in ("temporal", "property_contributions", "original_identifiers"):
                    if key in incoming:
                        metadata[key] = copy.deepcopy(incoming[key])
        if conflicts:
            metadata["property_conflicts"] = conflicts
        attrs["__kg_metadata"] = metadata
        attrs["kg_metadata"] = metadata
        if node_id in candidate:
            candidate.nodes[node_id].clear()
            candidate.nodes[node_id].update(attrs)
        else:
            candidate.add_node(node_id, **attrs)
    active_edge_ids = set(edge_groups)
    owned_edges = (ownership or {}).get("edges", {})
    for edge_id in list(candidate.edges(keys=True)):
        source, target, key = edge_id
        stable_edge = f"{source}|{key}|{target}"
        if stable_edge in owned_edges and stable_edge not in active_edge_ids:
            candidate.remove_edge(source, target, key)
    for edge_id, items in edge_groups.items():
        item = items[0]
        source, target, key = item.get("source"), item.get("target"), item.get("key", item.get("type", "RELATED_TO"))
        if source not in candidate or target not in candidate:
            raise DeltaPlanError(f"dangling relationship endpoint: {edge_id}")
        attrs = {str(name): value for name, value in (item.get("properties") or {}).items()
                 if str(name).casefold() not in sensitive}
        attrs.update({"type": item.get("type", key), "source_key": edge_id,
                      "__kg_metadata": {"lineage": {"sources": sorted({str(x.get('namespace') or 'source') for x in items})},
                                        "evidence": [e for x in items for e in x.get("evidence", [])]}})
        if candidate.has_edge(source, target, key):
            candidate.edges[source, target, key].clear()
            candidate.edges[source, target, key].update(attrs)
        else:
            candidate.add_edge(source, target, key=key, **attrs)
    current_nodes = set(grouped)
    for node_id in list(candidate.nodes):
        owned = (ownership or {}).get("nodes", {}).get(str(node_id), [])
        if owned and node_id not in current_nodes and not any(candidate.has_edge(node_id, other) or candidate.has_edge(other, node_id)
                                                             for other in candidate.nodes if other != node_id):
            candidate.remove_node(node_id)
    return candidate


def ownership_from_graph(ctx) -> dict:
    """Derive ownership from persisted source lineage and stable graph metadata."""
    contributions = []
    for node_id, attrs in (ctx.graph.nodes(data=True) if ctx.graph is not None else ()):
        metadata = attrs.get("__kg_metadata", {})
        lineage = metadata.get("lineage", {}) if isinstance(metadata, dict) else {}
        for source in lineage.get("sources", []) if isinstance(lineage, dict) else []:
            contributions.append({"namespace": source, "record_id": attrs.get("source_record_id") or
                                 source_record_id(source, attrs.get("source_table", "entity"), attrs.get("source_key", node_id)),
                                 "node_id": node_id, "properties": attrs.keys()})
    for source, target, key, attrs in (ctx.graph.edges(keys=True, data=True) if ctx.graph is not None else ()):
        metadata = attrs.get("__kg_metadata", {})
        lineage = metadata.get("lineage", {}) if isinstance(metadata, dict) else {}
        for origin in lineage.get("sources", []) if isinstance(lineage, dict) else []:
            contributions.append({"namespace": origin, "record_id": attrs.get("source_record_id") or
                                 source_record_id(origin, attrs.get("source_table", "relationship"), attrs.get("source_key", key)),
                                 "edge_id": f"{source}|{key}|{target}", "properties": attrs.keys()})
    return ownership_from_contributions(contributions)


def plan_delta(committed: dict[str, Any] | None, current: dict[str, Any], *,
               snapshot: dict[str, Any] | None = None) -> dict[str, Any]:
    """Return a read-only delta plan; never infers deletes from an incomplete scan."""
    if not committed:
        raise DeltaPlanError("synchronization baseline is required before planning changes")
    for field in ("schema_fingerprint", "mapping_fingerprint"):
        if committed.get(field) != current.get(field):
            raise DeltaPlanError(f"incompatible {field}")
    expected_snapshot = committed.get("snapshot")
    if snapshot is not None and expected_snapshot != snapshot:
        raise DeltaPlanError("delta plan does not match the committed snapshot")
    plan = {"version": 1, "snapshot": expected_snapshot, "sources": {},
            "summary": {"inserted": 0, "updated": 0, "deleted": 0, "unchanged": 0}}
    for namespace, source in sorted(current.get("sources", {}).items()):
        if source.get("available") is False:
            plan["sources"][namespace] = {"status": "unavailable", "assets": {}}
            continue
        old_source = committed.get("sources", {}).get(namespace, {})
        assets = {}
        for asset, current_asset in sorted(source.get("assets", {}).items()):
            if current_asset.get("scan_complete") is False and not current_asset.get("tombstones"):
                raise DeltaPlanError(f"incomplete inventory: {namespace}/{asset}")
            old_records = old_source.get("assets", {}).get(asset, {}).get("records", {})
            new_records = current_asset.get("records", {})
            inserted = sorted(set(new_records) - set(old_records))
            deleted = sorted(set(old_records) - set(new_records)) if current_asset.get("scan_complete", True) else []
            updated = sorted(key for key in set(new_records) & set(old_records)
                             if new_records[key].get("fingerprint") != old_records[key].get("fingerprint"))
            unchanged = sorted(set(new_records) & set(old_records) - set(updated))
            if current_asset.get("tombstones"):
                deleted = sorted(set(deleted) | set(current_asset["tombstones"]))
            for key in (inserted, updated, deleted, unchanged):
                if len(key) != len(set(key)):
                    raise DeltaPlanError(f"duplicate record IDs: {namespace}/{asset}")
            counts = {"inserted": inserted, "updated": updated, "deleted": deleted, "unchanged": unchanged}
            assets[asset] = {"status": "scanned", **counts,
                             "watermark": current_asset.get("watermark")}
            for kind in ("inserted", "updated", "deleted", "unchanged"):
                plan["summary"][kind] += len(counts[kind])
        plan["sources"][namespace] = {"status": "scanned", "assets": assets}
    return plan


def build_manifest(ctx) -> dict[str, Any]:
    source = ctx.source_info or {}
    manifest: dict[str, Any] = {
        "version": 1,
        "sources": {},
        "schema_fingerprint": fingerprint(ctx.catalog.model_dump(mode="json") if ctx.catalog is not None else {}),
        "mapping_fingerprint": fingerprint(ctx.build_ontology.model_dump(mode="json") if ctx.build_ontology is not None else {}),
        "snapshot": None,
        "ownership": {"version": 1, "nodes": {}, "edges": {}, "properties": {}},
    }
    entries = source.get("manifest") or [{"namespace": source.get("name", "source"),
                                          "assets": source.get("assets", [])}]
    rows_by_asset = getattr(getattr(ctx, "extraction", None), "staged", None)
    for entry in entries:
        namespace = str(entry.get("namespace") or "source")
        assets = entry.get("assets") or []
        asset_map = {}
        for asset in assets:
            rows = []
            live_source = getattr(ctx, "source", None)
            live_available = live_source is not None and hasattr(live_source, "iter_batches")
            scan_complete = True
            if live_source is not None and hasattr(live_source, "iter_batches"):
                try:
                    for batch in live_source.iter_batches(asset, [], [], 5000):
                        rows.extend(list(batch))
                except Exception:
                    live_available = False
                    scan_complete = False
            if not live_available:
                rows = []
                scan_complete = False
            if live_available is False and rows_by_asset is not None and hasattr(rows_by_asset, "rows"):
                # Staged data is intentionally not used for synchronization authorization.
                rows = []
            if live_available and not rows and rows_by_asset is not None and hasattr(rows_by_asset, "rows"):
                rows = list(rows_by_asset.rows.get(asset, []))
            records = {}
            for index, row in enumerate(rows):
                key = next((row.get(name) for name in ("id", "identifier", "code", "source_id")
                            if row.get(name) not in (None, "")), index)
                rid = source_record_id(namespace, asset, key)
                records[rid] = {"fingerprint": record_fingerprint(row), "state": "seen"}
            asset_map[str(asset)] = {"records": records, "watermark":
                                     getattr(getattr(ctx, "extraction", None), "watermarks", {}).get(asset),
                                     "scan_complete": scan_complete}
        manifest["sources"][namespace] = {"assets": asset_map, "source_id": entry.get("source_id"),
                                           "available": all(item.get("scan_complete") for item in asset_map.values())}
    return manifest

