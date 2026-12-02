"""Request and response models for the HTTP API."""

from typing import Any

from pydantic import BaseModel, Field


class CreatePlanRequest(BaseModel):
    request: str = Field(min_length=10, max_length=4000, description="Free-text trip request")


class ApprovePlanRequest(BaseModel):
    plan: dict[str, Any] | None = Field(
        default=None, description="Edited plan; omit to approve the stored plan unchanged"
    )


class SelectionsRequest(BaseModel):
    flight: int | None = None
    hotel: int | None = None
    car: int | None = None
    activities: list[int] = Field(default_factory=list)


class Selections(BaseModel):
    flight: int | None = None
    hotel: int | None = None
    car: int | None = None
    activities: list[int] = Field(default_factory=list)


class ExecutionOut(BaseModel):
    status: str
    results: list[dict[str, Any]]
    selections: Selections
    total_cost: float | None = None


class PlanSummary(BaseModel):
    thread_id: str
    trip_title: str
    origin: str
    destination: str
    depart_date: str
    return_date: str
    budget_usd: int
    status: str
    created_at: str
    updated_at: str | None = None
    total_cost: float | None = None


class PlanDetail(PlanSummary):
    plan: dict[str, Any] | None
    user_request: str | None
    execution: ExecutionOut | None = None
