from typing import Literal
from datetime import datetime
from fastapi import APIRouter, File, Form, Query, Request, Response, UploadFile
from fastapi.responses import FileResponse
import networkx as nx
from kg_pipeline.graph_builder.loaders import s16_graph_persistence as persistence
from backend.app.core.dependencies import CurrentSession, CurrentUser
from backend.app.dto.models import Result, GraphView, Page, SnapshotRequest, Identifier, BuildId
from backend.app.dto.graph_questions import GraphAnswer, GraphQuestionRequest
from backend.app.exceptions.handlers import ApiError
from backend.app.repositories.workspace_recovery import ACTIVE_JOBS, snapshot_reference
from backend.app.services import graphs as service
from backend.app.services import entity_explorer as entities
from backend.app.services import graph_questions as questions
from backend.app.services.graph_intelligence import structural_insights, graph_analytics
from backend.app.services.graph_exports import graphml_response
from backend.app.services.graphml_import import MAX_GRAPHML_BYTES, read_graphml, summarize
from backend.app.services.workflow import current_build_ontology, execute, operation, require
from kg_pipeline.core.temporal import temporal_graph_view, historical_property_values
from kg_pipeline.core.semantic_diff import semantic_diff
from kg_pipeline.core.lineage import RESTRICTED
from kg_pipeline.core.explainability import explain_entity, explain_relationship
from kg_pipeline.core.relationship_semantics import dependency_traversal
from kg_pipeline.core.dependency_impact import analyze_impact, what_if_disruption
from kg_pipeline.core.root_cause import investigate_root_causes

from backend.app.services.audit_capture import AuditRoute

router = APIRouter(route_class=AuditRoute, prefix="/sessions/{session_id}/graphs", tags=["graphs"])


@router.get("/snapshots/compare", response_model=Result[dict])
def compare_snapshots(session: CurrentSession, ontology_id: Identifier, build_a: BuildId, build_b: BuildId,
                      offset: int = Query(0, ge=0), limit: int = Query(50, ge=1, le=200),
                      change_kind: Literal["all", "added", "removed", "modified", "unchanged"] = "all",
                      object_kind: Literal["all", "nodes", "relationships"] = "all",
                      type: str | None = Query(None, max_length=120)):
    with operation(session):
        first_manifest = service.verify_snapshot(session, ontology_id, build_a)
        second_manifest = service.verify_snapshot(session, ontology_id, build_b)
        for key in ("schema_fingerprint", "mapping_fingerprint"):
            left = first_manifest.get(key)
            right = second_manifest.get(key)
            if left and right and left != right:
                raise ApiError(409, "incompatible_snapshots", f"Snapshots have incompatible {key}")
        first = service.load(session, ontology_id, build_a)
        second = service.load(session, ontology_id, build_b)
        diff = semantic_diff(first, second, hidden=service.hidden_properties(session, second))
        if not diff["compatible"]:
            raise ApiError(409, "incompatible_snapshots", "Snapshots use incompatible ontologies")
        def selected(kind, item):
            if type is None:
                return True
            return str(item.get("type", "")).casefold() == type.casefold()
        node_items = []
        for kind in ("added", "removed"):
            if change_kind in ("all", kind) and object_kind in ("all", "nodes"):
                node_items.extend({"kind": kind, "id": item} for item in diff["nodes"][kind])
        if object_kind in ("all", "nodes"):
            if change_kind in ("all", "modified"):
                node_items.extend({"kind": "modified", **item} for item in diff["nodes"]["modified"] if selected("nodes", item))
            if change_kind in ("all", "unchanged"):
                node_items.extend({"kind": "unchanged", "id": item} for item in diff["nodes"]["unchanged"])
        edge_items = []
        for kind in ("added", "removed"):
            if change_kind in ("all", kind) and object_kind in ("all", "relationships"):
                edge_items.extend({"kind": kind, "edge": item} for item in diff["relationships"][kind])
        if object_kind in ("all", "relationships"):
            if change_kind in ("all", "modified"):
                edge_items.extend({"kind": "modified", **item} for item in diff["relationships"]["modified"] if selected("relationships", item))
            if change_kind in ("all", "unchanged"):
                edge_items.extend({"kind": "unchanged", "edge": item} for item in diff["relationships"]["unchanged"])
        items = node_items + edge_items
        return {"data": {"items": items[offset:offset + limit], "total": len(items), "offset": offset, "limit": limit,
                          "summary": diff["summary"], "compatible": diff["compatible"],
                          "snapshots": {"before": {"ontology_id": ontology_id, "build_id": build_a},
                                        "after": {"ontology_id": ontology_id, "build_id": build_b}}}}


def historical_graph(session, ontology_id, build_id, as_of, recorded_as_of, interval_start, interval_end, include_unknown):
    if interval_start is not None and interval_end is None or interval_end is not None and interval_start is None:
        raise ApiError(422, "invalid_temporal_interval", "interval_start and interval_end must be provided together")
    if interval_start is not None and interval_start >= interval_end:
        raise ApiError(422, "invalid_temporal_interval", "interval_start must be earlier than interval_end")
    graph = service.select_graph(session, ontology_id, build_id)
    if all(value is None for value in (as_of, recorded_as_of, interval_start, interval_end)) and not include_unknown:
        return graph, {"as_of": None, "recorded_as_of": None, "interval": None,
                       "include_unknown_validity": False,
                       "snapshot": {"ontology_id": ontology_id, "build_id": build_id} if ontology_id else None,
                       "historical_data_available": False}
    filtered = temporal_graph_view(graph, as_of=as_of, recorded_as_of=recorded_as_of,
                                   overlap=(interval_start, interval_end) if interval_start else None,
                                   include_unknown=include_unknown)
    return filtered, {"as_of": as_of.isoformat() if as_of else None,
                      "recorded_as_of": recorded_as_of.isoformat() if recorded_as_of else None,
                      "interval": {"start": interval_start.isoformat(), "end": interval_end.isoformat()} if interval_start else None,
                      "include_unknown_validity": include_unknown,
                      "snapshot": {"ontology_id": ontology_id, "build_id": build_id} if ontology_id else None,
                      "historical_data_available": any("temporal" in (a.get("__kg_metadata") or {})
                                                        for _, a in graph.nodes(data=True))}


@router.get("/lineage", response_model=Result[dict])
def lineage_retrieval(session: CurrentSession, ontology_id: Identifier | None = None,
                      build_id: BuildId | None = None, node_id: str | None = Query(None, max_length=300),
                      property_name: str | None = Query(None, max_length=200),
                      source_namespace: str | None = Query(None, max_length=120),
                      asset: str | None = Query(None, max_length=200),
                      record_id: str | None = Query(None, max_length=300),
                      document_id: str | None = Query(None, max_length=300),
                      as_of: datetime | None = None, recorded_as_of: datetime | None = None,
                      include_superseded: bool = False, offset: int = Query(0, ge=0),
                      limit: int = Query(50, ge=1, le=200)):
    with operation(session):
        graph, filters = historical_graph(session, ontology_id, build_id, as_of, recorded_as_of, None, None, False)
        hidden = service.hidden_properties(session, graph) | {item.casefold() for item in RESTRICTED}
        items = []
        def accept(lineage):
            if source_namespace and lineage.get("source_namespace") != source_namespace:
                return False
            if asset and lineage.get("asset") != asset:
                return False
            if record_id and lineage.get("record_id") != record_id:
                return False
            locator = lineage.get("locator") or {}
            if document_id and locator.get("document_id") != document_id:
                return False
            return True
        for entity, attrs in graph.nodes(data=True):
            if node_id and str(entity) != node_id:
                continue
            metadata = attrs.get("__kg_metadata") or {}
            records = list(metadata.get("lineage_records", []))
            if not records and isinstance(metadata.get("lineage"), dict):
                records = list(metadata["lineage"].get("records", []))
            for lineage in records:
                if accept(lineage):
                    items.append({"kind": "entity", "id": str(entity), "lineage": lineage})
            contributions = metadata.get("property_contributions", [])
            for contribution in contributions:
                if property_name and contribution.get("property_name") != property_name:
                    continue
                if contribution.get("property_name", "").casefold() in hidden:
                    continue
                if not include_superseded and contribution.get("deleted"):
                    continue
                if record_id and contribution.get("source_record_id") != record_id:
                    continue
                items.append({"kind": "property", "id": str(entity), "property": contribution.get("property_name"),
                              "contribution": contribution})
        for left, right, key, attrs in graph.edges(keys=True, data=True):
            records = attrs.get("lineage_records", [])
            for lineage in records:
                if accept(lineage):
                    items.append({"kind": "relationship", "source": str(left), "target": str(right),
                                  "key": str(key), "lineage": lineage})
        items.sort(key=lambda item: (item.get("kind", ""), item.get("id", item.get("source", "")),
                                     item.get("key", ""), repr(item)))
        return {"data": {"items": items[offset:offset + limit], "total": len(items), "offset": offset,
                          "limit": limit, "filters": filters,
                          "provenance_available": bool(items),
                          "unavailable_reason": None if items else "No matching persisted provenance"}}


def _explanation_graph(session, ontology_id, build_id, as_of, recorded_as_of, include_unknown):
    graph, filters = historical_graph(session, ontology_id, build_id, as_of, recorded_as_of, None, None,
                                      include_unknown)
    return graph, filters


@router.get("/dependency-traversal", response_model=Result[dict])
def dependency_traversal_api(session: CurrentSession, node_id: str = Query(min_length=1, max_length=300),
                             mode: Literal["upstream", "downstream", "both"] = "both",
                             ontology_id: Identifier | None = None, build_id: BuildId | None = None,
                             max_hops: int = Query(3, ge=1, le=10), relationship_type: str | None = Query(None, max_length=120),
                             entity_type: str | None = Query(None, max_length=120),
                             as_of: datetime | None = None, recorded_as_of: datetime | None = None,
                             offset: int = Query(0, ge=0), limit: int = Query(50, ge=1, le=200)):
    with operation(session):
        graph, filters = historical_graph(session, ontology_id, build_id, as_of, recorded_as_of, None, None, False)
        rows = dependency_traversal(graph, node_id, mode=mode, max_hops=max_hops,
                                    relationship_type=relationship_type, entity_type=entity_type,
                                    limit=min(limit + offset, 200))
        return {"data": {"items": rows[offset:offset + limit], "total": len(rows), "offset": offset,
                          "limit": limit, "mode": mode, "filters": filters,
                          "unavailable_reason": None if rows else "No explicit propagating dependency relationships matched"}}


def _impact_request(session, body: dict, *, scenario: bool = False):
    seeds = body.get("seeds")
    if not isinstance(seeds, list) or not seeds or len(seeds) > 50 or any(not isinstance(item, str) or not item.strip() for item in seeds):
        raise ApiError(422, "invalid_seeds", "Provide one to fifty non-empty seed entity IDs")
    max_hops = body.get("max_hops", 3)
    limit = body.get("limit", 500)
    if not isinstance(max_hops, int) or not 1 <= max_hops <= 10 or not isinstance(limit, int) or not 1 <= limit <= 500:
        raise ApiError(422, "invalid_impact_parameters", "max_hops must be 1-10 and limit must be 1-500")
    ontology_id, build_id = body.get("ontology_id"), body.get("build_id")
    try:
        as_of = datetime.fromisoformat(body["as_of"].replace("Z", "+00:00")) if body.get("as_of") else None
        recorded_as_of = datetime.fromisoformat(body["recorded_as_of"].replace("Z", "+00:00")) if body.get("recorded_as_of") else None
    except (TypeError, ValueError):
        raise ApiError(422, "invalid_temporal_filter", "Temporal filters must be ISO timestamps") from None
    graph, filters = historical_graph(session, ontology_id, build_id, as_of, recorded_as_of, None, None, False)
    hidden = service.hidden_properties(session, graph)
    result = (what_if_disruption if scenario else analyze_impact)(
        graph, sorted(set(seeds)), max_hops=max_hops, limit=limit,
        entity_type=body.get("entity_type"), relationship_type=body.get("relationship_type"), hidden=hidden)
    offset = body.get("offset", 0)
    if not isinstance(offset, int) or offset < 0:
        raise ApiError(422, "invalid_offset", "offset must be non-negative")
    result["paths"] = result["paths"][offset:offset + min(limit, 200)]
    result.update({"offset": offset, "limit": min(limit, 200), "filters": filters,
                   "snapshot": {"ontology_id": ontology_id, "build_id": build_id} if ontology_id else None})
    return result


@router.post("/impact-analysis", response_model=Result[dict])
def impact_analysis_api(body: dict, session: CurrentSession):
    with operation(session):
        return {"data": _impact_request(session, body)}


@router.post("/what-if", response_model=Result[dict])
def what_if_api(body: dict, session: CurrentSession):
    with operation(session):
        return {"data": _impact_request(session, body, scenario=True)}


def _root_cause_request(session, body: dict):
    problems = body.get("problems")
    if not isinstance(problems, list) or not problems or len(problems) > 50 \
            or any(not isinstance(item, str) or not item.strip() for item in problems):
        raise ApiError(422, "invalid_problems", "Provide one to fifty non-empty problem entity IDs")
    max_hops, limit, offset = body.get("max_hops", 3), body.get("limit", 100), body.get("offset", 0)
    if not isinstance(max_hops, int) or not 1 <= max_hops <= 10 or not isinstance(limit, int) or not 1 <= limit <= 200:
        raise ApiError(422, "invalid_root_cause_parameters", "max_hops must be 1-10 and limit must be 1-200")
    if not isinstance(offset, int) or offset < 0:
        raise ApiError(422, "invalid_offset", "offset must be non-negative")
    try:
        as_of = datetime.fromisoformat(body["as_of"].replace("Z", "+00:00")) if body.get("as_of") else None
        recorded_as_of = datetime.fromisoformat(body["recorded_as_of"].replace("Z", "+00:00")) if body.get("recorded_as_of") else None
        observed = datetime.fromisoformat(body["observed_problem_at"].replace("Z", "+00:00")) if body.get("observed_problem_at") else None
    except (TypeError, ValueError):
        raise ApiError(422, "invalid_temporal_filter", "Temporal filters must be ISO timestamps") from None
    graph, filters = historical_graph(session, body.get("ontology_id"), body.get("build_id"), as_of, recorded_as_of, None, None, False)
    graph = graph.copy()
    entity_type = body.get("entity_type")
    if entity_type:
        graph.remove_nodes_from([node for node, attrs in graph.nodes(data=True)
                                 if str(attrs.get("type", attrs.get("entity_type", ""))).casefold() != entity_type.casefold()])
    relationship_type = body.get("relationship_type")
    if relationship_type:
        graph.remove_edges_from([(left, right, key) for left, right, key, attrs in graph.edges(keys=True, data=True)
                                 if str(attrs.get("type", key)).casefold() != relationship_type.casefold()])
    hidden = service.hidden_properties(session, graph)
    result = investigate_root_causes(graph, sorted(set(problems)), max_hops=max_hops, limit=offset + limit,
                                     as_of=observed or as_of, hidden=hidden)
    result["candidates"] = result["candidates"][offset:offset + limit]
    result.update({"offset": offset, "limit": limit, "filters": filters,
                   "entity_type": entity_type, "relationship_type": relationship_type,
                   "observed_problem_at": observed.isoformat() if observed else None,
                   "prioritization": "evidence availability, temporal relevance, then hop distance; no causal inference"})
    return result


@router.post("/root-cause", response_model=Result[dict])
def root_cause_api(body: dict, session: CurrentSession):
    with operation(session):
        return {"data": _root_cause_request(session, body)}


_ANALYTICS_ALGORITHMS = {"degree", "in_degree", "out_degree", "betweenness", "closeness", "pagerank",
                         "communities", "weak_components", "strong_components", "isolated_entities",
                         "articulation_points", "bridges", "density", "all"}


def _analytics_request(session, body: dict):
    algorithm = body.get("algorithm", "all")
    if algorithm not in _ANALYTICS_ALGORITHMS:
        raise ApiError(422, "invalid_algorithm", "Unsupported graph analytics algorithm")
    directed = body.get("directed", True)
    if not isinstance(directed, bool):
        raise ApiError(422, "invalid_directed", "directed must be boolean")
    top_k, offset = body.get("top_k", 50), body.get("offset", 0)
    if not isinstance(top_k, int) or not 1 <= top_k <= 500 or not isinstance(offset, int) or offset < 0:
        raise ApiError(422, "invalid_pagination", "top_k must be 1-500 and offset must be non-negative")
    max_nodes, max_edges = body.get("max_nodes", 5000), body.get("max_edges", 20000)
    if not isinstance(max_nodes, int) or not 1 <= max_nodes <= 10000 or not isinstance(max_edges, int) or not 1 <= max_edges <= 50000:
        raise ApiError(422, "invalid_limits", "max_nodes must be 1-10000 and max_edges must be 1-50000")
    alpha, max_iter = body.get("alpha", 0.85), body.get("max_iter", 100)
    if not isinstance(alpha, (int, float)) or not 0 < alpha < 1 or not isinstance(max_iter, int) or not 1 <= max_iter <= 1000:
        raise ApiError(422, "invalid_parameters", "alpha must be between 0 and 1 and max_iter must be 1-1000")
    graph, filters = historical_graph(session, body.get("ontology_id"), body.get("build_id"),
                                      _parse_timestamp(body.get("as_of")), _parse_timestamp(body.get("recorded_as_of")),
                                      None, None, bool(body.get("include_unknown_validity", False)))
    result = graph_analytics(graph, directed=directed, entity_type=body.get("entity_type"),
                             relationship_type=body.get("relationship_type"), max_nodes=max_nodes,
                             max_edges=max_edges, alpha=alpha, max_iter=max_iter,
                             hidden_properties=service.hidden_properties(session, graph))
    selected = result if algorithm == "all" else {algorithm: result[algorithm]}
    if isinstance(selected.get(algorithm), list):
        selected[algorithm] = selected[algorithm][offset:offset + top_k]
    result.update({"algorithm": algorithm, "results": selected, "offset": offset, "top_k": top_k,
                   "filters": filters, "normalization": "networkx normalized centrality; deterministic tie-break by node ID"})
    return result


def _parse_timestamp(value):
    if not value:
        return None
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00"))
    except (AttributeError, TypeError, ValueError):
        raise ApiError(422, "invalid_temporal_filter", "Temporal filters must be ISO timestamps") from None


@router.post("/analytics", response_model=Result[dict])
def graph_analytics_api(body: dict, session: CurrentSession):
    with operation(session):
        return {"data": _analytics_request(session, body)}


@router.get("/explain/entity", response_model=Result[dict])
def explain_entity_api(session: CurrentSession, node_id: str = Query(min_length=1, max_length=300),
                       ontology_id: Identifier | None = None, build_id: BuildId | None = None,
                       property_name: str | None = Query(None, max_length=200),
                       as_of: datetime | None = None, recorded_as_of: datetime | None = None,
                       include_unknown_validity: bool = False,
                       offset: int = Query(0, ge=0), limit: int = Query(50, ge=1, le=200)):
    with operation(session):
        graph, filters = _explanation_graph(session, ontology_id, build_id, as_of, recorded_as_of,
                                            include_unknown_validity)
        result = explain_entity(graph, node_id, property_name=property_name,
                                hidden=service.hidden_properties(session, graph))
        for key in ("evidence", "property_contributions", "merge_provenance"):
            if isinstance(result.get(key), list):
                result[key] = result[key][offset:offset + limit]
        result.update({"filters": filters, "offset": offset, "limit": limit,
                       "counts": {key: len(value) for key, value in result.items() if isinstance(value, list)}})
        return {"data": result}


@router.get("/explain/property", response_model=Result[dict])
def explain_property_api(session: CurrentSession, node_id: str = Query(min_length=1, max_length=300),
                         property_name: str = Query(min_length=1, max_length=200),
                         ontology_id: Identifier | None = None, build_id: BuildId | None = None,
                         as_of: datetime | None = None, recorded_as_of: datetime | None = None,
                         include_unknown_validity: bool = False,
                         offset: int = Query(0, ge=0), limit: int = Query(50, ge=1, le=200)):
    with operation(session):
        graph, filters = _explanation_graph(session, ontology_id, build_id, as_of, recorded_as_of,
                                            include_unknown_validity)
        result = explain_entity(graph, node_id, property_name=property_name,
                                hidden=service.hidden_properties(session, graph))
        if not result.get("available"):
            return {"data": {"node_id": node_id, "property": property_name, "available": False,
                              "unavailable": result.get("unavailable", ["property"]), "filters": filters}}
        contributions = result.get("property_contributions", [])
        result["property_contributions"] = contributions[offset:offset + limit]
        result.update({"property": property_name, "filters": filters, "offset": offset, "limit": limit,
                       "count": len(contributions)})
        return {"data": result}


@router.get("/explain/relationship", response_model=Result[dict])
def explain_relationship_api(session: CurrentSession, source: str = Query(min_length=1, max_length=300),
                             target: str = Query(min_length=1, max_length=300), key: str = Query(min_length=1, max_length=300),
                             ontology_id: Identifier | None = None, build_id: BuildId | None = None,
                             as_of: datetime | None = None, recorded_as_of: datetime | None = None,
                             include_unknown_validity: bool = False,
                             offset: int = Query(0, ge=0), limit: int = Query(50, ge=1, le=200)):
    with operation(session):
        graph, filters = _explanation_graph(session, ontology_id, build_id, as_of, recorded_as_of,
                                            include_unknown_validity)
        result = explain_relationship(graph, source, target, key, hidden=service.hidden_properties(session, graph))
        if isinstance(result.get("evidence"), list):
            result["evidence"] = result["evidence"][offset:offset + limit]
        result.update({"filters": filters, "offset": offset, "limit": limit,
                       "evidence_count": len(result.get("evidence", []))})
        return {"data": result}


@router.get("/historical/node", response_model=Result[dict])
def historical_node(session: CurrentSession, node_id: str = Query(min_length=1, max_length=300),
                    ontology_id: Identifier | None = None, build_id: BuildId | None = None,
                    as_of: datetime | None = None, recorded_as_of: datetime | None = None,
                    interval_start: datetime | None = None, interval_end: datetime | None = None,
                    include_unknown_validity: bool = False):
    with operation(session):
        graph, filters = historical_graph(session, ontology_id, build_id, as_of, recorded_as_of,
                                          interval_start, interval_end, include_unknown_validity)
        if node_id not in graph:
            raise ApiError(404, "node_not_found", "Node is not available at the requested time")
        metadata = graph.graph.get("entity_ontology", {})
        return {"data": {"id": node_id, "properties": service.node_properties(session, graph.nodes[node_id]),
                          "filters": filters}}


@router.get("/historical/properties", response_model=Result[dict])
def historical_properties(session: CurrentSession, node_id: str = Query(min_length=1, max_length=300),
                          property_name: str = Query(min_length=1, max_length=200),
                          ontology_id: Identifier | None = None, build_id: BuildId | None = None,
                          as_of: datetime | None = None, recorded_as_of: datetime | None = None,
                          include_unknown_validity: bool = False):
    with operation(session):
        graph, filters = historical_graph(session, ontology_id, build_id, as_of, recorded_as_of, None, None,
                                          include_unknown_validity)
        if node_id not in graph:
            raise ApiError(404, "node_not_found", "Node is not available at the requested time")
        values = historical_property_values((graph.nodes[node_id].get("__kg_metadata") or {}), property_name,
                                            as_of=as_of, recorded_as_of=recorded_as_of,
                                            include_unknown=include_unknown_validity,
                                            hidden=service.hidden_properties(session, graph))
        return {"data": {"node_id": node_id, "property": property_name, "values": values, "filters": filters}}


@router.get("/readiness", response_model=Result[dict])
def readiness(session: CurrentSession):
    with operation(session):
        job = session.job or {}
        if job.get("status") in ACTIVE_JOBS:
            return {"data": {"source": None}}
        unsuccessful = job.get("status") in {"failed", "blocked", "cancelled", "interrupted"}
        if (session.ctx.is_done(15) and session.ctx.graph is not None
                and (session.ctx.graph_report or {}).get("ok") is True):
            return {"data": {"source": "memory", "previous": unsuccessful,
                             "nodes": session.ctx.graph.number_of_nodes(), "edges": session.ctx.graph.number_of_edges()}}
        snapshot = snapshot_reference(session.ctx.snapshot) or session.recovered_snapshot
        if snapshot:
            try:
                manifest = service.verify_snapshot(session, snapshot["ontology_id"], snapshot["build_id"])
                if manifest["validation"]["ok"] is True:
                    return {"data": {"source": "snapshot", "nodes": manifest["nodes"], "edges": manifest["edges"]}}
            except (ApiError, KeyError, TypeError):
                pass
        return {"data": {"source": None}}


@router.get("/entities", response_model=Result[dict])
def entity_search(session: CurrentSession, ontology_id: Identifier | None = None, build_id: BuildId | None = None,
                  q: str = Query("", max_length=300), label: str = Query("", max_length=63), prefix: bool = False):
    with operation(session):
        graph = service.select_graph(session, ontology_id, build_id)
        metadata = graph.graph.get("entity_ontology", {})
        return {"data": entities.local_search(graph, entities.property_filter(session, metadata),
                                              q.strip(), label, prefix, metadata)}


@router.get("/entity-neighborhood", response_model=Result[dict])
def entity_neighborhood(session: CurrentSession, node_id: str = Query(min_length=1, max_length=300),
                        ontology_id: Identifier | None = None, build_id: BuildId | None = None,
                        hops: int = Query(1, ge=0, le=3),
                        direction: Literal["in", "out", "both"] = "both",
                        relationship_type: str | None = Query(None, max_length=120),
                        entity_type: str | None = Query(None, max_length=120),
                        as_of: datetime | None = None, recorded_as_of: datetime | None = None):
    with operation(session):
        graph, _ = historical_graph(session, ontology_id, build_id, as_of, recorded_as_of, None, None, False)
        metadata = graph.graph.get("entity_ontology", {})
        clean = entities.property_filter(session, metadata)
        root = entities.local_node(graph, clean, node_id)
        return {"data": entities.neighborhood(
            root, hops, lambda batch, expanded, limit: entities.local_edges(
                graph, clean, batch, expanded, limit, direction=direction,
                relationship_type=relationship_type, entity_type=entity_type),
            metadata, node_count=graph.number_of_nodes(),
            edge_count=graph.number_of_edges())}


@router.get("/questions/suggestions", response_model=Result[list[str]])
def question_suggestions(session: CurrentSession, ontology_id: Identifier | None = None, build_id: BuildId | None = None):
    with operation(session):
        return {"data": questions.followups(questions.graph_schema(session, service.select_graph(session, ontology_id, build_id)))}


@router.get("/questions/provider", response_model=Result[dict])
def question_provider(session: CurrentSession):
    if session.ctx.source_info.get("mode") == "documents":
        return {"data": {"provider": "rules", "ready": True, "fallback": False,
                         "message": "Document questions are processed locally."}}
    return {"data": questions.availability(session.id)}


@router.post("/questions", response_model=Result[GraphAnswer])
def ask_graph(body: GraphQuestionRequest, session: CurrentSession):
    if not questions.SLOTS.acquire(blocking=False):
        raise ApiError(503, "graph_question_busy", "Graph AI is busy. Try again shortly.")
    try:
        with operation(session):
            graph = service.select_graph(session, body.ontology_id, body.build_id)
            temporal_result = questions.temporal_lineage_answer(
                body.question, graph, snapshot={"ontology_id": body.ontology_id, "build_id": body.build_id}
                if body.ontology_id else None, hidden=service.hidden_properties(session, graph))
            if temporal_result is not None:
                return {"data": {**temporal_result, "provider": "rules", "model": None,
                                  "notice": "Answered from recorded graph metadata; no external provider used."}}
            schema = questions.graph_schema(
                session, graph, include_properties=body.ontology_id is None or questions.gemini_provider.selected())
        plan, name, model, notice, complete = questions.choose_plan(
            body, schema, session.id, local_only=bool(graph.graph.get("local_documents")), graph=graph)
        with operation(session):
            if body.ontology_id is None and session.ctx.graph is not graph:
                raise ApiError(409, "graph_changed", "The workspace graph changed. Ask your question again.")
            result = questions.execute(graph, plan, schema)
            result["retrieval_engine"] = (
                "networkx_snapshot" if body.ontology_id is not None or body.build_id is not None
                else "networkx_draft"
            )
        if name == "gemini":
            result = questions.graphrag_answer(body.question, result)
        if complete and plan.operation not in {"path", "insights", "analytics"}:
            result = questions.explain(result, complete)
        return {"data": {**result, "provider": name, "model": model, "notice": notice}}
    finally:
        questions.SLOTS.release()


def graphml_upload(file, label_key, relationship_key):
    payload = file.file.read(MAX_GRAPHML_BYTES + 1)
    if len(payload) > MAX_GRAPHML_BYTES:
        raise ApiError(413, "graphml_too_large", "GraphML uploads are limited to 4 MiB")
    return payload, label_key, relationship_key


@router.post("/graphml/preview", response_model=Result[dict])
def preview_graphml(session: CurrentSession, file: UploadFile = File(),
                    label_key: str = Form("label", min_length=1, max_length=63),
                    relationship_key: str = Form("type", min_length=1, max_length=63)):
    payload, label_key, relationship_key = graphml_upload(file, label_key, relationship_key)
    with operation(session):
        ontology = current_build_ontology(session)
        graph = read_graphml(payload, ontology, label_key, relationship_key)
        return {"data": {"project": session.name, "ontology_validated": ontology is not None,
                         **summarize(graph)}}


@router.post("/graphml/publish", status_code=202, response_model=Result[dict])
def publish_graphml(session: CurrentSession, user: CurrentUser, request: Request, file: UploadFile = File(),
                    label_key: str = Form("label", min_length=1, max_length=63),
                    relationship_key: str = Form("type", min_length=1, max_length=63)):
    upload = graphml_upload(file, label_key, relationship_key)
    return {"data": request.app.state.builds.start_graphml(session, user.username, upload)}


@router.get("/intelligence", response_model=Result[dict])
def local_intelligence(session: CurrentSession, node_id: str = Query(min_length=1, max_length=300),
                       target_label: str = Query("", max_length=63)):
    with operation(session):
        graph = service.select_graph(session)
        view = service.graph_view(session, graph, limit=160, edge_limit=200, focus=node_id, hops=2)
        return {"data": structural_insights(view, node_id, target_label)}


@router.get("/graphml/neighborhood")
def local_neighborhood_graphml(session: CurrentSession, node_id: str = Query(min_length=1, max_length=300)):
    with operation(session):
        graph = service.select_graph(session)
        return graphml_response(service.graph_view(session, graph, limit=160, edge_limit=200, focus=node_id, hops=2))


@router.post("/snapshots", response_model=Result[dict],
             responses={202: {"model": Result[dict], "description": "Neo4j publication queued"}})
def save_snapshot(body: SnapshotRequest, session: CurrentSession, user: CurrentUser,
                  request: Request, response: Response):
    if body.load_neo4j:
        job = request.app.state.builds.start_publication(session, user.username)
        response.status_code = 202
        return {"data": job}
    with operation(session):
        require(session, 14)
        if session.ctx.graph_report is None:
            raise ApiError(409, "no_graph_validation", "Validate the graph before saving")
        result = execute(session, 16, persistence.run)
        session.recovered_snapshot = {"ontology_id": result["ontology_id"], "build_id": result["build_id"]}
        session.saved_graph_report = session.ctx.graph_report
        return {"data": {k: v for k, v in result.items() if k != "path"}}


@router.get("/snapshots", response_model=Result[list[dict]])
def snapshots(session: CurrentSession, ontology_id: Identifier):
    with operation(session):
        service.checked_path(session, ontology_id)
        return {"data": persistence.list_builds(ontology_id, root=service.snapshot_root(session))}


@router.post("/snapshots/{build_id}/current", response_model=Result[dict])
def promote(build_id: BuildId, session: CurrentSession, ontology_id: Identifier):
    with operation(session):
        service.load(session, ontology_id, build_id)
        try:
            persistence.set_current(ontology_id, build_id, root=service.snapshot_root(session))
        except ValueError:
            raise ApiError(409, "invalid_snapshot", "Only a valid snapshot can become current") from None
        return {"data": {"build_id": build_id, "current": True}}


@router.get("/snapshots/{build_id}/download/{artifact}")
def download(build_id: BuildId, artifact: Literal["graph.json.gz", "graph.graphml", "manifest.json", "quarantine.json"],
             session: CurrentSession, ontology_id: Identifier):
    with operation(session):
        service.load(session, ontology_id, build_id)
        path = service.checked_path(session, ontology_id, build_id, artifact)
        return FileResponse(path, media_type=service.ARTIFACTS[artifact], filename=artifact)


@router.get("/data", response_model=Result[GraphView])
def data(session: CurrentSession, ontology_id: Identifier | None = None, build_id: BuildId | None = None,
         limit: int = Query(300, ge=1, le=500), edge_limit: int = Query(1000, ge=1, le=2000),
         labels: list[str] | None = Query(None, max_length=100),
         focus: str | None = Query(None, min_length=1, max_length=300), hops: int = Query(1, ge=1, le=3),
         as_of: datetime | None = None, recorded_as_of: datetime | None = None,
         interval_start: datetime | None = None, interval_end: datetime | None = None,
         include_unknown_validity: bool = False):
    with operation(session):
        graph, _ = historical_graph(session, ontology_id, build_id, as_of, recorded_as_of,
                                    interval_start, interval_end, include_unknown_validity)
        return {"data": service.graph_view(session, graph, limit, edge_limit, labels, focus, hops)}


@router.get("/nodes", response_model=Result[Page[dict]])
def nodes(session: CurrentSession, ontology_id: Identifier | None = None, build_id: BuildId | None = None,
          search: str = Query("", max_length=200), label: str | None = Query(None, max_length=63),
          offset: int = Query(0, ge=0), limit: int = Query(50, ge=1, le=200)):
    with operation(session):
        graph = service.select_graph(session, ontology_id, build_id)
        search_text = search.casefold()
        searchable = {"name", "title", "display_name"} - service.hidden_properties(session)
        matched = (n for n, props in graph.nodes(data=True) if (not label or props.get("label") == label)
                   and (search_text in str(n).casefold() or any(
                       isinstance(props.get(key), str) and search_text in props[key].casefold()
                       for key in searchable)))
        total, items = 0, []
        for node in matched:
            if offset <= total < offset + limit:
                items.append({"id": str(node), "properties": service.node_properties(session, graph.nodes[node])})
            total += 1
        return {"data": {"items": items, "total": total, "offset": offset, "limit": limit}}


@router.get("/node", response_model=Result[dict])
def node(session: CurrentSession, node_id: str = Query(min_length=1, max_length=300),
         ontology_id: Identifier | None = None, build_id: BuildId | None = None,
         limit: int = Query(100, ge=1, le=500)):
    with operation(session):
        graph = service.select_graph(session, ontology_id, build_id)
        if node_id not in graph:
            raise ApiError(404, "node_not_found", "Node does not exist")
        from itertools import chain, islice
        edges = chain(graph.out_edges(node_id, keys=True, data=True), graph.in_edges(node_id, keys=True, data=True))
        items = [{"source": str(u), "target": str(v), "key": str(k),
                  "properties": service.node_properties(session, d)} for u, v, k, d in islice(edges, limit)]
        return {"data": {"id": node_id, "properties": service.node_properties(session, graph.nodes[node_id]),
                         "relationships": items, "limit": limit}}


@router.get("/path", response_model=Result[dict])
def path(session: CurrentSession, source: str = Query(min_length=1, max_length=300),
         target: str = Query(min_length=1, max_length=300),
         ontology_id: Identifier | None = None, build_id: BuildId | None = None,
         max_hops: int = Query(20, ge=1, le=100),
         direction: Literal["in", "out", "both"] = "both",
         relationship_type: str | None = Query(None, max_length=120),
         entity_type: str | None = Query(None, max_length=120),
         as_of: datetime | None = None, recorded_as_of: datetime | None = None):
    with operation(session):
        graph, _ = historical_graph(session, ontology_id, build_id, as_of, recorded_as_of, None, None, False)
        if source not in graph or target not in graph:
            raise ApiError(404, "node_not_found", "Path endpoints must exist")
        allowed = graph.__class__()
        allowed.add_nodes_from(graph.nodes(data=True))
        for left, right, key, attrs in graph.edges(keys=True, data=True):
            if relationship_type and str(attrs.get("type", key)) != relationship_type:
                continue
            if entity_type and graph.nodes[right if direction == "out" else left].get("label") != entity_type:
                continue
            if direction in {"out", "both"}:
                allowed.add_edge(left, right, key=key)
            if direction in {"in", "both"}:
                allowed.add_edge(right, left, key=key)
        traversal_graph = allowed.to_undirected(as_view=True) if direction == "both" else allowed
        # Use a depth cutoff; no enumeration of all simple paths.
        paths = nx.single_source_shortest_path(traversal_graph, source, cutoff=max_hops)
        found = paths.get(target)
        return {"data": {"connected": found is not None, "nodes": found or [], "max_hops": max_hops}}


@router.get("/metrics", response_model=Result[dict])
def metrics(session: CurrentSession, ontology_id: Identifier | None = None, build_id: BuildId | None = None,
            limit: int = Query(15, ge=1, le=100)):
    with operation(session):
        graph = service.select_graph(session, ontology_id, build_id)
        simple = nx.Graph(graph.to_undirected())
        degree = nx.degree_centrality(simple)
        rows = [{"node": str(n), "class": graph.nodes[n].get("label"), "degree_centrality": score,
                 "links": simple.degree(n)} for n, score in sorted(degree.items(), key=lambda pair: -pair[1])[:limit]]
        return {"data": {"nodes": graph.number_of_nodes(), "edges": graph.number_of_edges(),
                         "components": nx.number_connected_components(simple), "most_connected": rows}}
