"""Stage 13 - Clean the data and merge duplicates (entity resolution).

What : trim / case rules, type coercion to the ontology data type, required-value and
       business-rule checks, deterministic node ids, and merging of records that share
       an agreed business key (e.g. the same e-mail after cleaning).
Why  : graph algorithms count connections; duplicates and spelling variants give wrong
       counts, wrong "most important" nodes and wrong groups. Stable ids make builds
       comparable over time.
Out  : ctx.clean = CleanResult
         records[node_id] -> node attributes (ready for NetworkX)
         alias[class][source key] -> canonical node id (used to redirect edges)
         merges, changes (before/after), quarantine, per-class stats
"""
from __future__ import annotations

from dataclasses import dataclass, field

from kg_pipeline.core.context import PipelineContext
from kg_pipeline.preprocessing.transform import CoercionError
from kg_pipeline.preprocessing.transform import canon_key
from kg_pipeline.preprocessing.transform import coerce
from kg_pipeline.preprocessing.transform import node_id
from kg_pipeline.preprocessing.transform import normalize
from kg_pipeline.preprocessing.s12_data_quality import RULES
from kg_pipeline.preprocessing.identity_resolution import SharedIdentityIndex, equivalent, resolve_conflict, values as identity_values
from kg_pipeline.core.synchronization import source_record_id
from kg_pipeline.core.temporal import make_property_contribution
import re

def semantic_class(cls):
    """Collapse adapter/source prefixes while retaining the entity's semantic table type."""
    table = cls.mapping.source_table if cls.mapping else cls.name
    match = re.search(r"(?:docs[.]entity_|__docs__entity_)([a-z0-9_]+)$", table, re.I)
    token = match.group(1) if match else re.findall(r"[A-Z][a-z0-9]*", cls.name)[-1] if re.findall(r"[A-Z][a-z0-9]*", cls.name) else cls.name
    token = token.casefold().strip("_") or cls.name.casefold()
    return token[:-1] if token.endswith("s") and not token.endswith("ss") else token


def candidate(properties, name):
    metadata = properties.get("__kg_metadata", {})
    if isinstance(metadata, str):
        import json
        try: metadata = json.loads(metadata)
        except (TypeError, ValueError): metadata = {}
    lineage = metadata.get("lineage", {}) if isinstance(metadata, dict) else {}
    temporal = metadata.get("temporal", {}) if isinstance(metadata, dict) else {}
    return {"value": properties.get(name), "source": lineage.get("document_id") or lineage.get("source"),
            "evidence": metadata.get("evidence", []) if isinstance(metadata, dict) else [],
            "confidence": metadata.get("confidence") if isinstance(metadata, dict) else None,
            "valid_at": temporal.get("valid_from") or temporal.get("valid_to") if isinstance(temporal, dict) else None}


def unique_candidates(items):
    seen, result = set(), []
    for item in items:
        key = repr(sorted(item.items()))
        if key not in seen:
            seen.add(key); result.append(item)
    return result

def merge_semantic_metadata(node, props):
    metadata = node.setdefault("__kg_metadata", {})
    aliases = metadata.setdefault("aliases", [])
    if not isinstance(aliases, list):
        aliases = [aliases]
    for key in (key for key in props if "alias" in str(key).casefold()):
        value = props.get(key)
        alias_values = value if isinstance(value, list) else identity_values(value)
        aliases.extend(item for item in alias_values if item is not None)
    metadata["aliases"] = sorted(set(aliases))
    node_aliases = node.get("aliases", [])
    node_aliases = node_aliases if isinstance(node_aliases, list) else [node_aliases]
    node["aliases"] = sorted(set(item for item in [*node_aliases, *aliases] if item is not None))
    lineage = metadata.setdefault("lineage", {})
    sources = lineage.setdefault("sources", [])
    source = props.get("__source_namespace") or props.get("source")
    if source and source not in sources:
        sources.append(source)
    identifiers = metadata.setdefault("original_identifiers", [])
    for key in ("id", "identifier", "code", "source_id"):
        value = props.get(key)
        if value is not None and value not in identifiers:
            identifiers.append(value)
    temporal = props.get("__kg_metadata", {}).get("temporal", {}) if isinstance(props.get("__kg_metadata"), dict) else {}
    contributions = metadata.setdefault("property_contributions", [])
    for name, value in props.items():
        if name.startswith("_") or name in {"label", "source", "aliases"}:
            continue
        item = make_property_contribution(name, value, temporal,
                                          source_record_id=props.get("source_record_id"),
                                          evidence_refs=[str(e.get("id") or e.get("evidence_id"))
                                                         for e in metadata.get("evidence", [])
                                                         if isinstance(e, dict) and (e.get("id") or e.get("evidence_id"))])
        if not any(existing.get("contribution_id") == item.contribution_id for existing in contributions
                   if isinstance(existing, dict)):
            contributions.append(item.model_dump(mode="json"))


@dataclass
class CleanResult:
    records: dict = field(default_factory=dict)
    alias: dict = field(default_factory=dict)
    merges: list = field(default_factory=list)
    changes: list = field(default_factory=list)
    quarantine: list = field(default_factory=list)
    stats: dict = field(default_factory=dict)


def run(ctx: PipelineContext, max_changes_shown: int = 500, conflict_policy: dict | None = None) -> CleanResult:
    if not ctx.is_done(12):
        raise RuntimeError("Stage 12 must pass first (no blocking data quality findings)")
    onto, source = ctx.build_ontology, ctx.extraction.staged
    rules = ctx.dq_report.get("rules", {})
    res = CleanResult()
    identities = SharedIdentityIndex()
    conflict_policy = conflict_policy or getattr(ctx, "conflict_policy", None)

    for cls in onto.classes:
        if not cls.mapping:
            continue
        m = cls.mapping
        identity_class = semantic_class(cls)
        st = res.stats.setdefault(cls.name, dict(rows=0, nodes=0, merged=0, quarantined=0, values_changed=0))
        alias = res.alias.setdefault(cls.name, {})
        canonical: dict[tuple, str] = {}
        cols = [a.source_column for a in cls.attributes if a.source_column] + m.resolution_columns
        for batch in source.iter_batches(m.source_table, cols, m.key_columns):
            for row in batch:
                st["rows"] += 1
                key = canon_key(row[k] for k in m.key_columns)
                nid = node_id(cls.name, key)
                try:
                    props = {}
                    for a in cls.attributes:
                        raw = row.get(a.source_column) if a.source_column else None
                        val = coerce(normalize(raw, a.normalize), a.data_type)
                        if a.required and val is None:
                            raise CoercionError(f"required attribute '{a.name}' is NULL")
                        if val is not None:
                            props[a.name] = val
                        if isinstance(raw, str) and val != raw:
                            st["values_changed"] += 1
                            if len(res.changes) < max_changes_shown:
                                res.changes.append({"node": nid, "attribute": a.name, "before": repr(raw),
                                                    "after": repr(val), "rule": a.normalize or "trim"})
                    for col, rule, *arg in rules.get(m.source_table, []):
                        if not RULES[rule](row.get(col), arg[0] if arg else None):
                            raise CoercionError(f"business rule {rule} failed on {col}={row.get(col)!r}")
                except CoercionError as e:
                    st["quarantined"] += 1
                    res.quarantine.append({"stage": "node", "class": cls.name, "table": m.source_table,
                                           "key": "|".join(key), "reason": str(e)})
                    continue

                identity_props = {**row, **props}
                match = identities.match(identity_class, row, identity_props)
                if match and match.canonical_id != nid:
                    target = match.canonical_id
                    alias[key] = target
                    node = res.records[target]
                    # A shared identity may arrive through a different adapter
                    # class; the latest semantic class label keeps ontology
                    # relationship validation aligned with the unified node.
                    node["label"] = cls.name
                    merge_semantic_metadata(node, {**row, **props})
                    node.setdefault("merged_ids", []).append(nid)
                    for name, value in props.items():
                        if name not in node: node[name] = value
                        elif not equivalent(value, node[name], props.get(f"{name}_unit"), node.get(f"{name}_unit")):
                            candidates = node.setdefault("property_conflicts", {}).setdefault(name, [])
                            candidates.extend([candidate(node, name), candidate(props, name)])
                            node["property_conflicts"][name] = unique_candidates(candidates)
                            node.setdefault("__kg_metadata", {})["property_conflicts"] = node["property_conflicts"]
                            resolved = resolve_conflict(node["property_conflicts"][name], conflict_policy)
                            if resolved:
                                node[name] = resolved[0]
                                node.setdefault("conflict_resolution", {})[name] = resolved[1]
                    st["merged"] += 1
                    res.merges.append({"class": cls.name, "merged": nid, "into": target,
                                       "because": match.reason, "attributes filled": "preserved conflicts"})
                    continue
                if identities.ambiguous_alias(identity_class, row, identity_props):
                    st["quarantined"] += 1
                    res.quarantine.append({"stage": "node", "class": cls.name, "table": m.source_table,
                                           "key": "|".join(key), "reason": "ambiguous identity alias"})
                    continue
                if m.resolution_columns:
                    rk = tuple(normalize(row.get(c), "lower") for c in m.resolution_columns)
                    if None not in rk:
                        target = canonical.get(rk)
                        if target and target != nid:
                            alias[key] = target
                            node = res.records[target]
                            node["label"] = cls.name
                            merge_semantic_metadata(node, {**row, **props})
                            node.setdefault("merged_ids", []).append(nid)
                            for name, value in props.items():
                                if name not in node: node[name] = value
                                elif not equivalent(value, node[name], props.get(f"{name}_unit"), node.get(f"{name}_unit")):
                                    candidates = node.setdefault("property_conflicts", {}).setdefault(name, [])
                                    candidates.extend([candidate(node, name), candidate(props, name)])
                                    node["property_conflicts"][name] = unique_candidates(candidates)
                                    node.setdefault("__kg_metadata", {})["property_conflicts"] = node["property_conflicts"]
                                    resolved = resolve_conflict(node["property_conflicts"][name], conflict_policy)
                                    if resolved:
                                        node[name] = resolved[0]
                                        node.setdefault("conflict_resolution", {})[name] = resolved[1]
                            st["merged"] += 1
                            res.merges.append({"class": cls.name, "merged": nid, "into": target,
                                               "because": f"{', '.join(m.resolution_columns)} = {'|'.join(rk)}",
                                               "attributes filled": "preserved conflicts"})
                            continue
                        canonical[rk] = nid
                        props["_resolution_key"] = "|".join(rk)
                if nid in res.records:
                    node = res.records[nid]
                    merge_semantic_metadata(node, {**row, **props})
                    for name, value in props.items():
                        if name not in node:
                            node[name] = value
                        elif not equivalent(value, node[name], props.get(f"{name}_unit"), node.get(f"{name}_unit")):
                            candidates = node.setdefault("property_conflicts", {}).setdefault(name, [])
                            candidates.extend([candidate(node, name), candidate(props, name)])
                            node["property_conflicts"][name] = unique_candidates(candidates)
                            node.setdefault("__kg_metadata", {})["property_conflicts"] = node["property_conflicts"]
                    alias[key] = nid
                    continue
                alias[key] = nid
                record = {"label": cls.name, "source_table": m.source_table,
                          "source_key": "|".join(key), **props,
                          "source_record_id": source_record_id(ctx.source_info.get("name", "source"), m.source_table,
                                                               "|".join(key)),
                          "__kg_metadata": {"aliases": [], "original_identifiers": ["|".join(key)],
                                            "lineage": {"sources": [ctx.source_info.get("name", "source")],
                                                        "source_table": m.source_table}}}
                merge_semantic_metadata(record, props)
                res.records[nid] = record
                identities.register(identity_class, row, {**row, **props}, nid)
                st["nodes"] += 1

    ctx.invalidate_from(13)
    ctx.clean = res
    ctx.log(13, f"Cleaning: {len(res.records)} canonical records, {len(res.merges)} merged duplicate(s), "
                f"{len(res.quarantine)} row(s) quarantined, "
                f"{sum(s['values_changed'] for s in res.stats.values())} value(s) normalised")
    for mg in res.merges:
        ctx.log(13, f"Entity resolution: {mg['merged']} merged into {mg['into']} ({mg['because']})")
    ctx.mark_done(13)
    return res
