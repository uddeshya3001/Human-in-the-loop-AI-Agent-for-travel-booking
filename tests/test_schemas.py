"""Tests for pydantic schemas."""

import pytest
from pydantic import ValidationError

from models.schemas import ToolCall, TravelPlan


def test_valid_plan_roundtrip(sample_plan):
    plan = TravelPlan.model_validate(sample_plan)
    assert plan.destination == "Paris"
    assert isinstance(plan.tool_calls[0], ToolCall)
    assert plan.model_dump() == sample_plan


def test_missing_field_rejected(sample_plan):
    del sample_plan["destination"]
    with pytest.raises(ValidationError):
        TravelPlan.model_validate(sample_plan)


def test_non_integer_budget_rejected(sample_plan):
    sample_plan["budget_usd"] = "lots"
    with pytest.raises(ValidationError):
        TravelPlan.model_validate(sample_plan)


def test_tool_call_requires_args():
    with pytest.raises(ValidationError):
        ToolCall.model_validate({"name": "search_hotels"})
