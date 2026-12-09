"""Explicitly allowlisted workflow operations. No request body or raw logs are retained."""
import json
import logging
from datetime import datetime, timedelta, timezone
from time import perf_counter
from uuid import UUID, uuid4

from fastapi.exceptions import RequestValidationError
from fastapi.routing import APIRoute
from starlette.concurrency import run_in_threadpool

from backend.app.core.dependencies import get_current_user
from backend.app.exceptions.handlers import ApiError
from backend.app.repositories import audit
from backend.app.repositories.library import catalog

logger = logging.getLogger(__name__)
SYSTEM_FAULTS = {
    "registry_unavailable": ("system.registry_unavailable", "The PostgreSQL graph registry is unavailable."),
    "graph_read_failed": ("system.neo4j_read_failed", "A Neo4j read failed."),
    "neo4j_unconfigured": ("system.neo4j_unconfigured", "The Neo4j reader is unavailable."),
    "internal_error": ("system.unexpected_error", "An unexpected backend operation failed."),
}


def rules(prefix, category, entries):
    return {(method, prefix + path): (category, kind, message, stage)
            for method, path, kind, message, stage in entries}


SESSION = "/sessions/{session_id}"
PROJECT = "/graph-projects/{project}/versions/{version}"
OPERATIONS = {
    **rules("", "user", [
        ("POST", "/login", "user.signed_in", "Signed in.", None),
        ("POST", "/logout", "user.signed_out", "Signed out.", None),
        ("POST", "/workspaces/{session_id}/reopen", "workspace.opened", "Workspace opened.", None),
        ("DELETE", SESSION, "workspace.archived", "Workspace archived.", None),
    ]),
    **rules("", "change", [
        ("PUT", SESSION + "/scope", "scope.saved", "Scope confirmed.", 1),
    ]),
    **rules(SESSION + "/sources", "change", [
        ("POST", "/postgres", "source.connected", "PostgreSQL connection configured.", 2),
        ("POST", "/upload", "source.uploaded", "Source files uploaded.", 2),
        ("POST", "/connections/upload", "source.uploaded", "Source files uploaded and assets discovered.", 2),
        ("POST", "/test", "source.tested", "Source connection tested.", 2),
        ("POST", "/locations", "source.locations", "Source locations discovered.", 2),
        ("POST", "/connections", "source.discovered", "Source connection established and assets discovered.", 2),
        ("POST", "/connections/{connection_id}/select", "source.confirmed", "Source assets confirmed.", 2),
        ("DELETE", "/connections/{connection_id}", "source.cancelled", "Pending source connection cancelled.", 2),
        ("DELETE", "", "source.disconnected", "Source disconnected.", 2),
    ]),
    **rules(SESSION + "/metadata", "pipeline", [
        ("POST", "/extract", "schema.extracted", "Schema extraction completed.", 3),
        ("POST", "/analyze", "schema.analyzed", "Schema analysis completed.", 4),
    ]),
    **rules(SESSION + "/ontology", "change", [
        ("POST", "/draft", "ontology.created", "Ontology draft generated.", 5),
        ("PUT", "/draft", "ontology.updated", "Ontology draft updated.", 5),
        ("POST", "/draft/revert", "ontology.reverted", "Ontology draft reverted.", 5),
        ("POST", "/draft/save", "ontology.saved", "Ontology draft saved.", 5),
        ("POST", "/classes", "ontology.entity_added", "Entity type added.", 5),
        ("PATCH", "/classes/{class_name}", "ontology.entity_updated", "Entity type updated.", 5),
        ("DELETE", "/classes/{class_name}", "ontology.entity_removed", "Entity type removed.", 5),
        ("PUT", "/classes/{class_name}/attributes", "ontology.properties_updated", "Entity properties updated.", 5),
        ("POST", "/relationships", "ontology.relationship_updated", "Relationship definition saved.", 5),
        ("DELETE", "/relationships", "ontology.relationship_removed", "Relationship definition removed.", 5),
        ("POST", "/review", "ontology.reviewed", "Ontology review applied.", 7),
        ("POST", "/approve", "ontology.approved", "Ontology approved.", 9),
        ("POST", "/versions/{version}/rollback", "ontology.restored", "Ontology version restored.", 9),
    ]),
    **rules(SESSION, "pipeline", [
        ("POST", "/ontology/validate", "ontology.validated", "Ontology validation completed.", 8),
        ("POST", "/builds", "pipeline.requested", "Knowledge graph build requested.", None),
        ("POST", "/builds/published", "publication.requested", "Graph publication requested.", 16),
        ("POST", "/builds/{job_id}/cancel", "pipeline.cancel_requested", "Build cancellation requested.", None),
        ("POST", "/builds/stages/{stage}", "pipeline.manual_stage", "Pipeline stage executed.", None),
        ("POST", "/graphs/graphml/publish", "publication.requested", "GraphML publication requested.", 16),
        ("POST", "/graphs/snapshots", "snapshot.saved", "Graph snapshot saved.", 16),
        ("POST", "/graphs/snapshots/{build_id}/current", "snapshot.promoted", "Current graph snapshot updated.", 16),
    ]),
    **rules(SESSION, "user", [
        ("GET", "/graphs/entities", "graph.entity_search", "Entity search executed.", None),
        ("GET", "/graphs/entity-neighborhood", "graph.traversed", "Entity neighborhood requested.", None),
        ("GET", "/graphs/data", "graph.retrieved", "Workspace graph retrieved.", None),
        ("GET", "/graphs/path", "graph.traversed", "Graph path requested.", None),
        ("POST", "/graphs/questions", "graph.ai_query", "Natural language graph query executed.", None),
        ("GET", "/insights", "insights.generated", "Business insights generated.", None),
    ]),
    **rules(PROJECT, "user", [
        ("GET", "/entities", "published.entity_search", "Published graph entity search executed.", None),
        ("GET", "/entity-neighborhood", "published.traversed", "Published entity neighborhood requested.", None),
        ("GET", "/neighborhood", "published.traversed", "Published graph neighborhood requested.", None),
        ("GET", "/schema", "published.accessed", "Published graph schema accessed.", None),
        ("GET", "/analytics", "published.analytics", "Published graph analytics accessed.", None),
        ("GET", "/query", "published.query", "Published graph template query executed.", None),
        ("POST", "/query", "published.query", "Published graph query executed.", None),
        ("POST", "/graph-rag", "published.ai_query", "Published graph question executed.", None),
        ("POST", "/investigate", "published.ai_query", "Published graph investigation executed.", None),
        ("GET", "/export/{format_name}", "published.export", "Published graph export requested.", None),
        ("DELETE", "", "published.delete_requested", "Published version deletion requested.", None),
        ("PUT", "/current", "published.promoted", "Current published version updated.", None),
    ]),
}


def _ontology(ontology):
    if ontology is None:
        return {}
    classes = {}
    for item in ontology.classes[:75]:
        mapped = item.mapping
        classes[audit.label(item.name)] = {"table": audit.label(mapped.source_table) if mapped else None,
                              "identifier_columns": [audit.label(key) for key in mapped.key_columns[:15]] if mapped else [],
                              "properties": {audit.label(attr.name): {"column": audit.label(attr.source_column),
                                  "type": attr.data_type.value, "sensitive": attr.pii}
                                  for attr in item.attributes[:35]}}
    relationships = {audit.label(f"{item.source_class}.{item.name}.{item.target_class}"): {
        "table": audit.label(item.mapping.table) if item.mapping else None,
        "source_columns": [audit.label(key) for key in item.mapping.source_key_columns[:15]] if item.mapping else [],
        "target_columns": [audit.label(key) for key in item.mapping.target_key_columns[:15]] if item.mapping else [],
        "properties": {audit.label(attr.name): audit.label(attr.source_column) for attr in item.properties[:35]},
    } for item in ontology.relationships[:100]}
    return {"ontology_id": audit.label(ontology.ontology_id), "name": audit.label(ontology.name),
            "classes": classes, "relationships": relationships}


def _state(session, kind):
    if kind.startswith("ontology.") and kind != "ontology.validated":
        return _ontology(session.editor or session.saved_draft)
    if kind == "scope.saved":
        scope = session.ctx.scope
        if scope is None:
            return {}
        return {"project": audit.label(scope.project), "business_question_count": len(scope.business_questions),
                "tables": [audit.label(item) for item in scope.tables_in_scope[:200]],
                "columns": [audit.label(item) for item in scope.columns_in_scope[:250]],
                "sensitive_column_count": len(scope.sensitive_columns), "domain_id": session.domain_id,
                "_questions": set(scope.business_questions), "_sensitive": set(scope.sensitive_columns)}
    if kind.startswith("source."):
        source = session.ctx.source_info
        return {"source_type": audit.label(source.get("mode")), "asset_count": len(source.get("assets", ())),
                "source_version": session.ctx.source_version}
    if kind == "schema.extracted":
        source = session.ctx.catalog
        return {"_schema": {key: frozenset(table.columns) for key, table in source.tables.items()}} if source else {}
    if kind in {"pipeline.requested", "pipeline.manual_stage"}:
        config = session.build_request or {}
        return {"batch_size": config.get("batch_size"), "business_rule_count":
                sum(map(len, (config.get("business_rules") or {}).values())), "_rules": config.get("business_rules")}
    return {}


def _safe_diff(before, after):
    keys = {key for key in before.keys() | after.keys() if not key.startswith("_")}
    changed = {key for key in keys if before.get(key) != after.get(key)}
    result = {key: before.get(key) for key in sorted(changed)}, {key: after.get(key) for key in sorted(changed)}
    for key in changed & {"classes", "relationships"}:
        old, new = before.get(key, {}), after.get(key, {})
        entries = {name for name in old.keys() | new.keys() if old.get(name) != new.get(name)}
        result[0][key] = {name: old[name] for name in sorted(entries) if name in old}
        result[1][key] = {name: new[name] for name in sorted(entries) if name in new}
    if len(json.dumps(result)) > 18000:
        return {"changed_fields": sorted(changed)}, {"changed_fields": sorted(changed), "detail_limited": True}
    return result


def _result(response):
    try:
        body = json.loads(response.body)
        return body.get("data", {}) if isinstance(body, dict) else {}
    except (AttributeError, ValueError, TypeError):
        return {}


def _uuid(value):
    try:
        return str(UUID(value))
    except (ValueError, TypeError, AttributeError):
        return None


def _metadata(kind, data):
    if not isinstance(data, dict):
        return {"result_count": len(data)} if isinstance(data, list) else {}
    result = {key: data[key] for key in ("count", "total_nodes", "total_edges", "asset_count", "nodes", "edges", "total_rows")
              if type(data.get(key)) is int}
    for key in ("matches", "rows", "warnings", "errors", "checks", "findings"):
        if isinstance(data.get(key), list):
            result[f"{key}_count"] = len(data[key])
    if kind == "schema.analyzed":
        for key in ("tables", "relationships"):
            if isinstance(data.get(key), list):
                result[f"{key}_count"] = len(data[key])
    if kind == "schema.extracted" and isinstance(data.get("tables"), dict):
        result["table_count"] = len(data["tables"])
        result["column_count"] = sum(len(item.get("columns", {})) for item in data["tables"].values())
        result["primary_key_count"] = sum(bool(item.get("primary_key")) for item in data["tables"].values())
        result["foreign_key_count"] = sum(len(item.get("foreign_keys", [])) for item in data["tables"].values())
    if data.get("provider") in ("gemini", "ollama", "groq", "rules", "enterprise_llm"):
        result["provider"] = data["provider"]
        result["provider_fallback"] = data["provider"] == "rules" and bool(data.get("notice"))
    if kind.startswith("source.") and data.get("source"):
        result["connector"] = audit.label(data["source"])
    return result


class AuditRoute(APIRoute):
    def get_route_handler(self):
        handle = super().get_route_handler()
        template = self.path.removeprefix("/api/v1")

        async def audited(request):
            operation = OPERATIONS.get((request.method, template))
            if not operation or (template.endswith("/entities") and not request.query_params.get("q")):
                return await handle(request)
            category, kind, message, stage = operation
            root = request.app.state.config.storage_root
            repo = request.app.state.sessions
            params = request.path_params
            if kind == "pipeline.manual_stage" and params.get("stage", "").isdigit():
                stage = int(params["stage"])
            sid = _uuid(params.get("session_id"))
            project = _uuid(params.get("project"))
            version = _uuid(params.get("version")) if project else None
            actor = None
            if kind != "user.signed_in":
                try:
                    actor = get_current_user(request).username
                except ApiError:
                    return await handle(request)
            name, previous = None, {}
            previous_run = None
            prior_active = False
            if sid and actor:
                try:
                    session = await run_in_threadpool(repo.get, UUID(sid), actor)
                    prior_active = True
                    name, previous = session.name, _state(session, kind)
                    previous_run = (session.job or {}).get("id")
                except ApiError:
                    if kind == "workspace.opened":
                        def lookup():
                            with catalog(root) as db:
                                return db.execute("SELECT name FROM workspace WHERE id=? AND owner=?", (sid, actor)).fetchone()
                        try:
                            row = await run_in_threadpool(lookup)
                            name = row[0] if row else None
                        except Exception:
                            logger.warning("Could not read workspace audit context", exc_info=False)
                except Exception:
                    logger.warning("Could not read pre-operation audit context", exc_info=False)
            began, began_at, correlation = perf_counter(), audit.now(), str(uuid4())
            if actor and prior_active and kind in {"schema.extracted", "schema.analyzed", "ontology.validated", "pipeline.manual_stage"}:
                await run_in_threadpool(audit.record, root, owner=actor, actor=actor, workspace_id=sid,
                    workspace_name=name, category=category, event_type=kind + ".started",
                    message="Operation started.", status="started", stage=stage, correlation=correlation, timestamp=began_at)
            result, code, status = {}, None, "success"
            try:
                response = await handle(request)
                result = _result(response)
                if isinstance(result, dict) and result.get("ok") is False:
                    code, status = "stage_validation_failed", "failed"
                elif stage == 12 and isinstance(result, dict) and any(
                    item.get("severity") == "block" for item in result.get("findings", [])
                ):
                    code, status = "data_quality_blocked", "failed"
                elif response.status_code >= 400:
                    code, status = "operation_failed", "failed"
                return response
            except ApiError as error:
                code = error.code
                status = "denied" if error.status in {401, 403, 404} else "failed"
                raise
            except RequestValidationError:
                status, code = "failed", "validation_error"
                raise
            except Exception:
                status, code = "failed", "internal_error"
                raise
            finally:
                try:
                    if kind == "user.signed_in" and status == "success":
                        actor = json.loads(response.body)["user"]["username"]
                    if actor and status != "denied" and (not sid or name is not None or status == "success"):
                        if kind == "workspace.opened" and status == "success" and not prior_active:
                            kind, message = "workspace.recovered", "Workspace recovered."
                        if kind == "source.confirmed" and status == "success" and previous.get("source_type"):
                            kind, message = "source.reconnected", "Source connection replaced or reconnected."
                        current = {}
                        if sid and status == "success":
                            try:
                                session = await run_in_threadpool(repo.get, UUID(sid), actor)
                                name, current = session.name, _state(session, kind)
                            except ApiError:
                                pass
                        before, after = _safe_diff(previous, current) if current else ({}, {})
                        stage = stage or (int(params["stage"]) if params.get("stage", "").isdigit() else None)
                        run = _uuid(params.get("job_id"))
                        if isinstance(result, dict) and kind in {"pipeline.requested", "publication.requested"}:
                            run = _uuid(result.get("id"))
                        meta = _metadata(kind, result)
                        if current:
                            old_questions = previous.get("_questions", set())
                            new_questions = current.get("_questions", set())
                            if old_questions != new_questions:
                                meta.update(questions_added=len(new_questions - old_questions),
                                            questions_removed=len(old_questions - new_questions))
                            if previous.get("_sensitive") != current.get("_sensitive"):
                                meta["sensitive_configuration_updated"] = True
                            if previous.get("_rules") != current.get("_rules"):
                                meta["business_rules_updated"] = True
                            if "_schema" in previous and previous["_schema"] != current.get("_schema"):
                                meta["schema_changed"] = True
                        if kind == "pipeline.requested" and run and _uuid(previous_run) and previous_run != run:
                            meta["previous_run_id"] = previous_run
                        if status == "success" and (meta.get("warnings_count") or meta.get("provider_fallback")):
                            severity = "warning"
                        else:
                            severity = "success" if status == "success" else "error"
                        await run_in_threadpool(audit.record, root, owner=actor, actor=actor, workspace_id=sid,
                            workspace_name=name, project=project, version=version, run=run, stage=stage,
                            correlation=run or correlation, category=category, event_type=kind, status=status,
                            severity=severity, message=message if status == "success" else {
                                "registry_unavailable": "The published graph registry is unavailable. Check PostgreSQL connectivity.",
                                "graph_read_failed": "Neo4j could not complete the graph read. Check the graph database connection.",
                                "neo4j_unconfigured": "The Neo4j connection is not configured.",
                                "stage_validation_failed": "Validation found blocking issues. Review the stage report.",
                                "data_quality_blocked": "Data quality checks blocked the stage. Review the quality report.",
                                "dependency_failure": "A source or storage operation failed. Check connectivity before retrying.",
                                "internal_error": "An unexpected application error prevented the operation.",
                            }.get(code, "Operation failed. Review the connection or stage configuration and try again."),
                            duration=round((perf_counter() - began) * 1000), metadata=meta,
                            before=before or None, after=after or None, error_code=code,
                            dedup_after=(datetime.now(timezone.utc) - timedelta(seconds=2)).isoformat()
                                if request.method == "GET" else None)
                        fault = SYSTEM_FAULTS.get(code)
                        fallback = meta.get("provider_fallback")
                        if fallback:
                            fault = ("system.ai_provider_fallback", "The configured AI provider failed. Rules were used.")
                        if fault:
                            await run_in_threadpool(audit.record, root, owner=actor, workspace_id=sid,
                                workspace_name=name, category="system", event_type=fault[0], message=fault[1],
                                severity="warning" if fallback else "error", status="warning" if fallback else "failed",
                                correlation=run or correlation, stage=stage, error_code=code,
                                dedup_after=(datetime.now(timezone.utc) - timedelta(seconds=10)).isoformat())
                except Exception:
                    logger.warning("Could not capture an audit event", exc_info=False)
        return audited
