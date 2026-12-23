from backend.app.services.copilot_grounding import ground, validate
from backend.app.services.copilot_tools import ToolResult


def test_grounding_claims_citations_and_privacy():
    result = ToolResult(tool_id="lineage.retrieve", data={"evidence": [{"id": "e1", "quote": "verified"}], "token": "secret"},
                        evidence_references=[{"id": "e1"}], provenance=[{"source": "fixture"}])
    response = ground(result)
    assert response.grounded
    assert "e1" in response.claims[0].citation_ids
    assert "secret" not in str(response)


def test_invalid_citation_and_partial_disclosure():
    result = ToolResult(tool_id="graph.query", data={"value": 3}, evidence_references=[{"id": "e1"}], limitations=["truncated"])
    response = ground(result)
    response.claims[0].citation_ids = ["missing"]
    checked = validate(response)
    assert not checked.grounded
    assert "unsupported citation" in checked.limitations[0]
