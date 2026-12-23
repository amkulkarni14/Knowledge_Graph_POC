import networkx as nx
import pytest
from backend.app.exceptions.handlers import ApiError
from backend.app.services.copilot_tools import ToolContext, build_registry
from backend.app.services.copilot_orchestration import InvestigationOrchestrator, InvestigationPlan, InvestigationStep
from backend.app.services.copilot_router import IntentRouter


def ctx():
    graph = nx.MultiDiGraph()
    graph.add_nodes_from(["A", "B"])
    return ToolContext(workspace_id="w", user_id="u", graph=graph)


def test_local_plan_and_dependent_execution():
    orchestrator = InvestigationOrchestrator(build_registry())
    plan = InvestigationPlan(steps=[InvestigationStep(step_id="one", tool_id="graph.query"),
                                    InvestigationStep(step_id="two", tool_id="entity.search")])
    result = orchestrator.execute(plan, ctx())
    assert result.status == "completed"
    assert [item["status"] for item in result.trace] == ["completed", "completed"]


def test_binding_failure_and_partial_failure_are_structured():
    orchestrator = InvestigationOrchestrator(build_registry())
    plan = InvestigationPlan(steps=[InvestigationStep(step_id="one", tool_id="graph.query"),
                                    InvestigationStep(step_id="two", tool_id="lineage.retrieve", parameters={"node_id": "$step.one.missing"})])
    result = orchestrator.execute(plan, ctx())
    assert result.status == "partial_failure"
    assert result.failures[0]["code"] == "orchestration_binding_unavailable"


def test_duplicate_tools_and_step_limits():
    orchestrator = InvestigationOrchestrator(build_registry(), max_steps=1)
    plan = InvestigationPlan(steps=[InvestigationStep(step_id="one", tool_id="graph.query"), InvestigationStep(step_id="two", tool_id="entity.search")])
    with pytest.raises(ApiError): orchestrator.execute(plan, ctx())
