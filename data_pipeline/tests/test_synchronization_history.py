from pathlib import Path
from kg_pipeline.core.synchronization_history import append, load, new_run_id, reconcile

def test_history_is_idempotent_and_workspace_scoped(tmp_path: Path):
    rid = new_run_id()
    entry = {"run_id": rid, "status": "completed", "snapshot": {"build_id": "b1"}, "summary": {"inserted": 1}}
    assert append(tmp_path, "w1", entry) == append(tmp_path, "w1", entry)
    assert len(load(tmp_path, "w1")) == 1 and load(tmp_path, "w2") == []

def test_interrupted_recovery_only_reconciles_committed_snapshot(tmp_path: Path):
    run = {"run_id": new_run_id(), "status": "running", "snapshot": {"build_id": "b1"}}
    assert reconcile(tmp_path, "w", run, {"build_id": "b1"})["status"] == "completed"
    other = {"run_id": new_run_id(), "status": "running", "snapshot": {"build_id": "b2"}}
    assert reconcile(tmp_path, "w", other, {"build_id": "b1"})["status"] == "interrupted"
