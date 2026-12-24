import pytest

from backend.app.dto.graph_questions import GraphQuestionRequest
from backend.app.services.graph_questions import rules


SCHEMA = {"labels": {"Customer": ["customer_id"], "Loan": ["principal_inr"]},
          "relationships": [("Customer", "HAS_LOAN", "Loan")]}


@pytest.mark.parametrize("question", [
    "Show customers who have taken loans above 10 lakh.",
    "Show customers with loans greater than 1000000.",
    "List customers with individual loans exceeding 1 million.",
])
def test_equivalent_thresholds_are_normalized_before_planning(question):
    plan = rules(GraphQuestionRequest(question=question), SCHEMA)
    query = plan["analytics"]
    assert query["filters"][0]["comparison"] == "gt"
    assert query["filters"][0]["literal"] == "1000000"
    assert query["measure"] == "count_distinct"
    assert query["position"] == 0
