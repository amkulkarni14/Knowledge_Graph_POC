from datetime import datetime, timezone
import pytest
import networkx as nx
from kg_pipeline.core.temporal import (TemporalInterval, effective_at, normalize_temporal, recorded_at_or_before,
                                       make_property_contribution, property_history, point_in_time_value,
                                       overlapping_conflicts)
from kg_pipeline.core.temporal import historical_property_values, temporal_graph_view, interval_overlaps


def test_half_open_interval_and_timezone_normalization():
    value = normalize_temporal({"valid_from": "2026-01-01T00:00:00+05:30", "valid_to": "2026-02-01T00:00:00Z"})
    assert value["normalized"]["valid_from"] == "2025-12-31T18:30:00Z"
    assert effective_at(value, datetime(2026, 1, 31, 23, 59, tzinfo=timezone.utc))
    assert not effective_at(value, datetime(2026, 2, 1, tzinfo=timezone.utc))
    assert value["original"]["valid_from"].startswith("2026-01-01")


def test_invalid_range_is_rejected():
    with pytest.raises(ValueError, match="earlier"):
        normalize_temporal({"valid_from": "2026-02-01", "valid_to": "2026-01-01"})


def test_missing_dates_are_unknown_not_unlimited():
    value = normalize_temporal({})
    assert value["normalized"]["validity_known"] is False
    assert not effective_at(value, datetime.now(timezone.utc))


def test_recorded_time_is_distinct_from_effective_time():
    value = normalize_temporal({"recorded_at": "2026-03-01T00:00:00Z"})
    assert recorded_at_or_before(value, datetime(2026, 3, 1, tzinfo=timezone.utc))
    assert not recorded_at_or_before(value, datetime(2026, 2, 28, tzinfo=timezone.utc))


def test_property_history_is_typed_deterministic_and_idempotent():
    item = make_property_contribution("score", 10, {"valid_from": "2026-01-01"},
                                     source_record_id="structured:C1", evidence_refs=["e1"])
    assert item.value_type == "int"
    assert item.evidence_refs == ["e1"]
    assert len(property_history([item, item.model_dump()])) == 1


def test_non_overlapping_values_are_history_not_conflicts():
    first = make_property_contribution("state", "open", {"valid_from": "2026-01-01", "valid_to": "2026-02-01"},
                                       source_record_id="r1")
    second = make_property_contribution("state", "closed", {"valid_from": "2026-02-01"}, source_record_id="r2")
    assert overlapping_conflicts([first, second]) == []
    assert point_in_time_value([first, second], datetime(2026, 1, 15, tzinfo=timezone.utc)) == "open"
    assert point_in_time_value([first, second], datetime(2026, 3, 15, tzinfo=timezone.utc)) == "closed"


def test_overlapping_corrections_conflict_but_history_is_retained():
    first = make_property_contribution("score", 10, {"valid_from": "2026-01-01", "recorded_at": "2026-02-01"},
                                       source_record_id="r1")
    correction = make_property_contribution("score", 12, {"valid_from": "2026-01-01", "recorded_at": "2026-03-01"},
                                            source_record_id="r2")
    assert len(property_history([first, correction])) == 2
    assert len(overlapping_conflicts([first, correction])) == 1
    assert point_in_time_value([first, correction], datetime(2026, 4, 1, tzinfo=timezone.utc)) == 12


def test_deleted_contribution_remains_in_history_and_legacy_unknown_is_not_effective():
    deleted = make_property_contribution("status", "open", {"valid_from": "2026-01-01"},
                                         source_record_id="r1", deleted=True)
    legacy = make_property_contribution("status", "legacy", {}, source_record_id="legacy")
    assert len(property_history([deleted, legacy])) == 2
    assert point_in_time_value([deleted, legacy], datetime(2026, 4, 1, tzinfo=timezone.utc)) is None


def test_historical_property_selection_and_privacy_filtering():
    first = make_property_contribution("score", 10, {"valid_from": "2026-01-01", "valid_to": "2026-02-01",
                                                      "recorded_at": "2026-02-02"}, source_record_id="r1")
    second = make_property_contribution("score", 12, {"valid_from": "2026-02-01", "recorded_at": "2026-03-01"},
                                       source_record_id="r2")
    metadata = {"property_contributions": [first.model_dump(), second.model_dump()]}
    assert len(historical_property_values(metadata, "score", as_of=datetime(2026, 1, 15, tzinfo=timezone.utc))) == 1
    assert historical_property_values(metadata, "score", hidden={"score"}) == []
    assert interval_overlaps(first.interval.model_dump(), datetime(2026, 1, 31, tzinfo=timezone.utc),
                             datetime(2026, 2, 2, tzinfo=timezone.utc))


def test_temporal_graph_view_keeps_historical_edge_endpoints_consistent():
    graph = nx.MultiDiGraph()
    temporal = normalize_temporal({"valid_from": "2026-01-01", "valid_to": "2026-02-01"})
    graph.add_node("A", __kg_metadata={"temporal": temporal})
    graph.add_node("B", __kg_metadata={"temporal": temporal})
    graph.add_edge("A", "B", key="r", __kg_metadata={"temporal": temporal})
    old = temporal_graph_view(graph, as_of=datetime(2026, 1, 31, tzinfo=timezone.utc))
    new = temporal_graph_view(graph, as_of=datetime(2026, 2, 1, tzinfo=timezone.utc))
    assert old.number_of_nodes() == 2 and old.number_of_edges() == 1
    assert new.number_of_nodes() == 0 and new.number_of_edges() == 0


def test_unknown_validity_is_explicitly_excluded_or_included():
    graph = nx.MultiDiGraph()
    graph.add_node("unknown", __kg_metadata={"temporal": normalize_temporal({})})
    assert temporal_graph_view(graph, as_of=datetime(2026, 1, 1, tzinfo=timezone.utc)).number_of_nodes() == 0
    assert temporal_graph_view(graph, as_of=datetime(2026, 1, 1, tzinfo=timezone.utc), include_unknown=True).number_of_nodes() == 1
