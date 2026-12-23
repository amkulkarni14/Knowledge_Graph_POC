import pytest
from backend.app.repositories import investigations
from backend.app.exceptions.handlers import ApiError


def test_investigation_crud_and_sensitive_state_filter(tmp_path):
    item = investigations.create(tmp_path, "ws-a", "Failure study", payload={"snapshot": {"build_id": "b1"}, "results": {"secret": 1}, "filters": {"hops": 2}})
    loaded = investigations.get(tmp_path, "ws-a", item["id"])
    assert loaded["state"] == {"snapshot": {"build_id": "b1"}, "filters": {"hops": 2}}
    assert len(investigations.list_all(tmp_path, "ws-a")) == 1
    updated = investigations.update(tmp_path, "ws-a", item["id"], description="updated")
    assert updated["description"] == "updated"
    investigations.delete(tmp_path, "ws-a", item["id"])
    assert investigations.list_all(tmp_path, "ws-a") == []


def test_investigation_workspace_isolation_and_duplicate_names(tmp_path):
    item = investigations.create(tmp_path, "ws-a", "Study")
    assert investigations.get(tmp_path, "ws-b", item["id"]) is None
    with pytest.raises(ApiError):
        investigations.create(tmp_path, "ws-a", "Study")


def test_restore_marks_references_for_revalidation(tmp_path):
    investigations.create(tmp_path, "ws-a", "Study", payload={"snapshot": {"ontology_id": "o", "build_id": "b"}})
    restored = investigations.restore(tmp_path, "ws-a")
    assert restored[0]["recovery"]["requires_revalidation"]
    assert restored[0]["recovery"]["snapshot_reference_present"]
