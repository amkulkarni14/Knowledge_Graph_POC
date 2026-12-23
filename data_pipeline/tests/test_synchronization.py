from types import SimpleNamespace

import pytest
import networkx as nx
from kg_pipeline.graph_builder.loaders.transaction import publication_lock
from kg_pipeline.core.synchronization import (DeltaPlanError, build_manifest, fingerprint,
                                               ownership_from_contributions, plan_delta, record_fingerprint,
                                               source_record_id, apply_node_delta, apply_incremental_graph,
                                               UnsupportedDeltaError)


def test_fingerprints_are_deterministic_and_type_preserving():
    assert fingerprint({"b": 2, "a": 1}) == fingerprint({"a": 1, "b": 2})
    assert fingerprint(1) != fingerprint("1")
    assert record_fingerprint({"score": 10}) != record_fingerprint({"score": "10"})


def test_record_ids_are_namespace_isolated():
    assert source_record_id("structured", "customers", "C1") != source_record_id("documents", "customers", "C1")


def test_manifest_tracks_changed_records_and_watermarks():
    staged = SimpleNamespace(rows={"customers": [{"id": "C1", "score": 10}]})
    extraction = SimpleNamespace(staged=staged, watermarks={"customers": "2026-12-21T00:00:00Z"})
    class Live:
        def iter_batches(self, asset, columns, keys, batch_size):
            yield staged.rows[asset]
    ctx = SimpleNamespace(source_info={"manifest": [{"namespace": "structured", "source_id": "s1", "assets": ["customers"]}]},
                         catalog=None, build_ontology=None, extraction=extraction, source=Live())
    first = build_manifest(ctx)
    staged.rows["customers"][0]["score"] = 11
    second = build_manifest(ctx)
    rid = source_record_id("structured", "customers", "C1")
    assert first["sources"]["structured"]["assets"]["customers"]["records"][rid] != second["sources"]["structured"]["assets"]["customers"]["records"][rid]
    assert second["sources"]["structured"]["assets"]["customers"]["watermark"] == "2026-12-21T00:00:00Z"


def test_source_driven_inventory_detects_insert_update_delete_without_client_records():
    class Live:
        def __init__(self, rows): self.rows = rows
        def iter_batches(self, asset, columns, keys, batch_size): yield self.rows
    source = Live([{"id": "C1", "score": 10}, {"id": "C2", "score": 5}])
    ctx = SimpleNamespace(source_info={"manifest": [{"namespace": "structured", "assets": ["customers"]}]},
                         catalog=None, build_ontology=None, extraction=SimpleNamespace(watermarks={}), source=source)
    baseline = build_manifest(ctx)
    baseline["snapshot"] = {"ontology_id": "o", "build_id": "b"}
    source.rows = [{"id": "C1", "score": 11}, {"id": "C3", "score": 7}]
    current = build_manifest(ctx)
    planned = plan_delta(baseline, current, snapshot=baseline["snapshot"])
    assert planned["summary"] == {"inserted": 1, "updated": 1, "deleted": 1, "unchanged": 0}


def manifests(records, *, namespace="structured", scan_complete=True, schema="s", mapping="m"):
    return {"version": 1, "schema_fingerprint": schema, "mapping_fingerprint": mapping,
            "snapshot": {"ontology_id": "o", "build_id": "b"}, "sources": {
                namespace: {"assets": {"customers": {"scan_complete": scan_complete,
                "records": {key: {"fingerprint": value} for key, value in records.items()}}}}}}


def test_delta_classifies_all_changes_and_is_repeatable():
    old = manifests({"c1": "a", "c2": "b"})
    new = manifests({"c1": "changed", "c3": "new"})
    first = plan_delta(old, new, snapshot=old["snapshot"])
    assert first == plan_delta(old, new, snapshot=old["snapshot"])
    assert first["sources"]["structured"]["assets"]["customers"] == {
        "status": "scanned", "inserted": ["c3"], "updated": ["c1"],
        "deleted": ["c2"], "unchanged": [], "watermark": None}


def test_delta_namespace_isolation_and_unchanged_source():
    old = manifests({"c1": "a"}, namespace="structured")
    new = manifests({"c1": "a"}, namespace="structured")
    new["sources"]["documents"] = {"assets": {"fixture.txt": {"scan_complete": True, "records": {}}}}
    plan = plan_delta(old, new, snapshot=old["snapshot"])
    assert plan["summary"]["inserted"] == 0 and plan["sources"]["structured"]["assets"]["customers"]["unchanged"] == ["c1"]


@pytest.mark.parametrize("current, message", [
    (manifests({"c1": "b"}, scan_complete=False), "incomplete inventory"),
    (manifests({"c1": "b"}, schema="changed"), "incompatible schema_fingerprint"),
])
def test_delta_rejects_unsafe_or_incompatible_scans(current, message):
    with pytest.raises(DeltaPlanError, match=message):
        plan_delta(manifests({"c1": "a"}), current)


def test_delta_requires_baseline_and_supports_explicit_tombstones():
    current = manifests({"c1": "a"})
    with pytest.raises(DeltaPlanError, match="baseline"):
        plan_delta(None, current)
    current["sources"]["structured"]["assets"]["customers"]["records"] = {}
    current["sources"]["structured"]["assets"]["customers"]["tombstones"] = ["c2"]
    current["sources"]["structured"]["assets"]["customers"]["scan_complete"] = False
    plan = plan_delta(manifests({"c1": "a", "c2": "b"}), current)
    assert plan["sources"]["structured"]["assets"]["customers"]["deleted"] == ["c2"]


def test_ownership_merges_shared_nodes_edges_and_properties_deterministically():
    contributions = [
        {"namespace": "structured", "record_id": "structured:customers:C1", "node_id": "Customer:C1",
         "properties": ["alias", "score"]},
        {"namespace": "documents", "record_id": "documents:doc1:C1", "node_id": "Customer:C1",
         "properties": ["alias", "score"]},
        {"namespace": "structured", "record_id": "structured:rel:r1", "edge_id": "Customer:C1|ASSIGNED_TO|Team:T1",
         "properties": ["role"]},
        {"namespace": "documents", "record_id": "documents:doc1:r1", "edge_id": "Customer:C1|ASSIGNED_TO|Team:T1",
         "properties": ["role"]},
    ]
    ownership = ownership_from_contributions(contributions + [contributions[0]])
    assert ownership["nodes"]["Customer:C1"] == ["documents:doc1:C1", "structured:customers:C1"]
    assert len(ownership["edges"]["Customer:C1|ASSIGNED_TO|Team:T1"]) == 2
    assert "Customer:C1:score" in ownership["properties"]
    assert "password" not in str(ownership)


def test_ownership_requires_source_record_baseline_identity():
    with pytest.raises(ValueError, match="stable source record ID"):
        ownership_from_contributions([{"node_id": "Customer:C1"}])


def test_copy_on_write_updates_shared_properties_and_preserves_stable_id():
    graph = nx.MultiDiGraph()
    graph.add_node("Customer:C1", label="Customer", stale="remove")
    committed = {"snapshot": {"ontology_id": "o", "build_id": "b"}}
    contributions = [
        {"record_id": "structured:C1", "namespace": "structured", "node_id": "Customer:C1",
         "properties": {"score": 10, "alias": "structured-c1"}, "aliases": ["structured-c1"]},
        {"record_id": "documents:C1", "namespace": "documents", "node_id": "Customer:C1",
         "properties": {"score": 20, "alias": "canonical-c1"}, "aliases": ["canonical-c1"],
         "evidence": [{"id": "e1"}]},
    ]
    candidate = apply_node_delta(graph, committed, {"snapshot": committed["snapshot"]}, contributions,
                                 sensitive={"secret"})
    assert graph.nodes["Customer:C1"]["stale"] == "remove"
    assert "stale" not in candidate.nodes["Customer:C1"]
    metadata = candidate.nodes["Customer:C1"]["__kg_metadata"]
    assert set(metadata["aliases"]) == {"structured-c1", "canonical-c1"}
    assert metadata["lineage"]["sources"] == ["documents", "structured"]
    assert metadata["property_conflicts"]["score"]


def test_copy_on_write_rejects_stale_identity_and_relationship_changes():
    graph = nx.MultiDiGraph()
    committed = {"snapshot": {"ontology_id": "o", "build_id": "b"}}
    with pytest.raises(DeltaPlanError, match="stale"):
        apply_node_delta(graph, committed, {"snapshot": {"ontology_id": "o", "build_id": "old"}}, [])
    with pytest.raises(UnsupportedDeltaError, match="identity key"):
        apply_node_delta(graph, committed, {"snapshot": committed["snapshot"]},
                         [{"record_id": "r", "node_id": "N", "identity_key_changed": True}])
    with pytest.raises(DeltaPlanError, match="dangling"):
        apply_node_delta(graph, committed, {"snapshot": committed["snapshot"]},
                         [{"record_id": "r", "node_id": "N", "edge_id": "E", "source": "N", "target": "M"}])


def test_publication_lock_rejects_concurrent_commit_and_releases_after_failure():
    with publication_lock("workspace"):
        with pytest.raises(RuntimeError, match="already in progress"):
            with publication_lock("workspace"):
                pass
    with publication_lock("workspace"):
        pass


def test_copy_on_write_recomputes_qualified_shared_edges_and_removes_final_owner():
    graph = nx.MultiDiGraph()
    graph.add_nodes_from(["Customer:C1", "Team:T1"])
    graph.add_edge("Customer:C1", "Team:T1", key="primary", type="ASSIGNED_TO")
    committed = {"snapshot": {"ontology_id": "o", "build_id": "b"}}
    ownership = {"nodes": {"Customer:C1": ["structured:C1"]},
                 "edges": {"Customer:C1|primary|Team:T1": ["structured:r1", "documents:r1"]}}
    active = [{"record_id": "documents:r1", "namespace": "documents", "node_id": "Customer:C1",
               "edge_id": "Customer:C1|primary|Team:T1", "source": "Customer:C1", "target": "Team:T1",
               "key": "primary", "type": "ASSIGNED_TO", "properties": {"role": "primary"},
               "evidence": [{"id": "e1"}]}]
    candidate = apply_node_delta(graph, committed, {"snapshot": committed["snapshot"]}, active, ownership=ownership)
    assert candidate.has_edge("Customer:C1", "Team:T1", "primary")
    assert candidate.edges["Customer:C1", "Team:T1", "primary"]["__kg_metadata"]["lineage"]["sources"] == ["documents"]
    assert graph.has_edge("Customer:C1", "Team:T1", "primary")
    removed = apply_node_delta(candidate, committed, {"snapshot": committed["snapshot"]}, [], ownership=ownership)
    assert not removed.has_edge("Customer:C1", "Team:T1", "primary")


def test_incremental_graph_replaces_only_filtered_contributions_and_preserves_unaffected_graph():
    committed = nx.MultiDiGraph()
    committed.add_node("Customer:C1", score=1)
    committed.add_node("Customer:C2", score=2)
    committed.add_edge("Customer:C2", "Customer:C1", key="unaffected", type="RELATED")
    refreshed = nx.MultiDiGraph()
    refreshed.add_node("Customer:C1", score=9, __kg_metadata={"lineage": {"sources": ["structured"]}})
    refreshed.add_edge("Customer:C1", "Customer:C2", key="qualified", type="ASSIGNED_TO",
                       qualifier="primary")
    plan = {"sources": {"structured": {"assets": {"customers": {"updated": ["r1"],
                                                                        "inserted": [], "deleted": []}}}}}
    candidate, counts = apply_incremental_graph(committed, refreshed, plan)
    assert candidate.nodes["Customer:C1"]["score"] == 9
    assert candidate.nodes["Customer:C2"]["score"] == 2
    assert candidate.has_edge("Customer:C2", "Customer:C1", "unaffected")
    assert candidate.has_edge("Customer:C1", "Customer:C2", "qualified")
    assert counts == {"nodes": 1, "edges": 1}
