"""
FastAPI application exposing the human-in-the-loop travel planning workflow.

Run locally:  uvicorn api.main:create_app --factory --reload --host 127.0.0.1 --port 8000

Every plan endpoint is scoped to the caller's anonymous session, sent by the
frontend in the ``X-Session-Id`` header. Plans are addressed by their LangGraph
``thread_id``.
"""

import logging
import re
import threading
import uuid
from typing import Annotated

from dotenv import load_dotenv
from fastapi import APIRouter, Depends, FastAPI, Header, HTTPException, Query, status
from langgraph.types import Command
from pydantic import ValidationError
from sqlalchemy.orm import Session

from api.schemas import (
    ApprovePlanRequest,
    CreatePlanRequest,
    ExecutionOut,
    PlanDetail,
    PlanSummary,
    Selections,
    SelectionsRequest,
)
from database import db as db_module
from database.models import TravelPlanDB
from database.operations import (
    delete_plan,
    get_plan_by_thread_id,
    get_user_plans,
    save_execution_result,
    save_plan,
)
from graph.builder import build_graph
from models.schemas import TravelPlan
from utils.llm import active_provider_name

load_dotenv()
logger = logging.getLogger(__name__)

SESSION_RE = re.compile(r"^[A-Za-z0-9-]{8,100}$")

# Cost used for each category when computing the selected total.
COST_FIELD = {
    "search_flights": "price_usd",
    "search_hotels": "total_usd",
    "search_cars": "total_usd",
    "search_activities": "price_usd",
}


# --------------------------------------------------------------------------- helpers


def get_session_id(x_session_id: Annotated[str | None, Header()] = None) -> str:
    if not x_session_id or not SESSION_RE.match(x_session_id):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Missing or invalid X-Session-Id header")
    return x_session_id


def get_db_session():
    db = db_module.get_db()
    try:
        yield db
    finally:
        db.close()


SessionId = Annotated[str, Depends(get_session_id)]
DB = Annotated[Session, Depends(get_db_session)]


def _summary_fields(row: TravelPlanDB) -> dict:
    return {
        "thread_id": row.thread_id,
        "trip_title": row.trip_title,
        "origin": row.origin,
        "destination": row.destination,
        "depart_date": row.depart_date,
        "return_date": row.return_date,
        "budget_usd": row.budget_usd,
        "status": row.status,
        "created_at": row.created_at.isoformat() if row.created_at else "",
        "updated_at": row.updated_at.isoformat() if row.updated_at else None,
        "total_cost": row.execution.total_cost if row.execution else None,
    }


def to_summary(row: TravelPlanDB) -> PlanSummary:
    return PlanSummary(**_summary_fields(row))


def to_detail(row: TravelPlanDB) -> PlanDetail:
    execution = None
    if row.execution:
        ex = row.execution
        execution = ExecutionOut(
            status=ex.status,
            results=(ex.results_data or {}).get("results", []),
            selections=Selections(
                flight=ex.selected_flight,
                hotel=ex.selected_hotel,
                car=ex.selected_car,
                activities=ex.selected_activities or [],
            ),
            total_cost=ex.total_cost,
        )
    return PlanDetail(
        **_summary_fields(row),
        plan=row.plan_data,
        user_request=row.user_request,
        execution=execution,
    )


def get_owned_plan(db: Session, thread_id: str, session_id: str) -> TravelPlanDB:
    row = get_plan_by_thread_id(db, thread_id)
    if not row or row.user.session_id != session_id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Plan not found")
    return row


def selected_total(results: list[dict], sel: SelectionsRequest) -> float:
    """Sum the cost of the selected options; raise 422 on out-of-range indices."""
    by_tool = {r.get("tool"): r.get("results", []) for r in results if "error" not in r}
    picks = {
        "search_flights": [sel.flight] if sel.flight is not None else [],
        "search_hotels": [sel.hotel] if sel.hotel is not None else [],
        "search_cars": [sel.car] if sel.car is not None else [],
        "search_activities": sorted(set(sel.activities)),
    }
    total = 0.0
    for tool, indices in picks.items():
        options = by_tool.get(tool, [])
        for i in indices:
            if not 0 <= i < len(options):
                raise HTTPException(
                    status.HTTP_422_UNPROCESSABLE_CONTENT, f"Invalid option {i} for {tool}"
                )
            total += options[i].get(COST_FIELD[tool], 0)
    return total


# --------------------------------------------------------------------------- app


def create_app(graph=None) -> FastAPI:
    """Build the API. Pass a compiled graph to share or isolate workflow state (tests)."""
    db_module.init_db()
    graph = graph or build_graph()
    # Serialises approve/reject so a double click can't resume one thread twice.
    resume_lock = threading.Lock()

    def run_config(thread_id: str, session_id: str) -> dict:
        return {"configurable": {"thread_id": thread_id, "session_id": session_id}}

    def ensure_pending(row: TravelPlanDB, session_id: str) -> None:
        """Make sure the thread is paused at the approval interrupt.

        The checkpointer is in-memory, so after a restart (or for drafts created by
        an earlier process) the thread is gone. Re-seed it with the stored plan:
        the plan node keeps an existing plan, so the run stops at the interrupt again.
        """
        config = run_config(row.thread_id, session_id)
        if graph.get_state(config).next:
            return
        graph.invoke(
            {
                "user_request": row.user_request or "",
                "plan": row.plan_data,
                "plan_error": None,
                "approval": None,
                "execution": None,
            },
            config,
        )

    router = APIRouter(prefix="/api")

    @router.get("/health")
    def health() -> dict:
        provider = active_provider_name()
        return {"status": "ok", "llm_configured": provider is not None, "llm_provider": provider}

    @router.post("/plans", status_code=status.HTTP_201_CREATED)
    def create_plan(body: CreatePlanRequest, session_id: SessionId, db: DB) -> PlanDetail:
        thread_id = str(uuid.uuid4())
        config = run_config(thread_id, session_id)
        graph.invoke(
            {
                "user_request": body.request.strip(),
                "plan": None,
                "plan_error": None,
                "approval": None,
                "execution": None,
            },
            config,
        )
        state = graph.get_state(config)
        if state.values.get("plan_error"):
            raise HTTPException(status.HTTP_502_BAD_GATEWAY, state.values["plan_error"])
        if not state.next:
            raise HTTPException(status.HTTP_502_BAD_GATEWAY, "The planner did not return a plan")

        row = get_plan_by_thread_id(db, thread_id)
        if not row:
            raise HTTPException(status.HTTP_500_INTERNAL_SERVER_ERROR, "Plan was not saved")
        return to_detail(row)

    @router.get("/plans")
    def list_plans(
        session_id: SessionId,
        db: DB,
        status_filter: Annotated[str | None, Query(alias="status")] = None,
    ) -> list[PlanSummary]:
        rows = get_user_plans(db, session_id, limit=200, status=status_filter)
        return [to_summary(r) for r in rows]

    @router.get("/plans/{thread_id}")
    def get_plan(thread_id: str, session_id: SessionId, db: DB) -> PlanDetail:
        return to_detail(get_owned_plan(db, thread_id, session_id))

    @router.post("/plans/{thread_id}/approve")
    def approve_plan(
        thread_id: str, body: ApprovePlanRequest, session_id: SessionId, db: DB
    ) -> PlanDetail:
        with resume_lock:
            row = get_owned_plan(db, thread_id, session_id)
            if row.status != "draft":
                raise HTTPException(status.HTTP_409_CONFLICT, f"Plan is already {row.status}")

            try:
                plan = TravelPlan.model_validate(body.plan or row.plan_data).model_dump()
            except ValidationError as exc:
                raise HTTPException(
                    status.HTTP_422_UNPROCESSABLE_CONTENT,
                    [{"loc": e["loc"], "msg": e["msg"]} for e in exc.errors()],
                ) from exc

            # Store the edited plan so the results page shows what was actually run.
            save_plan(db, session_id, thread_id, plan, row.user_request or "", status="draft")
            ensure_pending(row, session_id)
            graph.invoke(
                Command(resume={"approved": True, "edited_plan": plan}),
                run_config(thread_id, session_id),
            )
            db.refresh(row)
            return to_detail(row)

    @router.post("/plans/{thread_id}/reject")
    def reject_plan(thread_id: str, session_id: SessionId, db: DB) -> PlanDetail:
        with resume_lock:
            row = get_owned_plan(db, thread_id, session_id)
            if row.status != "draft":
                raise HTTPException(status.HTTP_409_CONFLICT, f"Plan is already {row.status}")
            ensure_pending(row, session_id)
            graph.invoke(
                Command(resume={"approved": False, "edited_plan": None}),
                run_config(thread_id, session_id),
            )
            db.refresh(row)
            return to_detail(row)

    @router.put("/plans/{thread_id}/selections")
    def save_selections(
        thread_id: str, body: SelectionsRequest, session_id: SessionId, db: DB
    ) -> PlanDetail:
        row = get_owned_plan(db, thread_id, session_id)
        if row.status != "executed" or not row.execution:
            raise HTTPException(status.HTTP_409_CONFLICT, "Plan has no results yet")
        results_data = row.execution.results_data or {}
        total = selected_total(results_data.get("results", []), body)
        save_execution_result(
            db,
            thread_id,
            status="executed",
            results_data=results_data,
            selected_options={
                "flight": body.flight,
                "hotel": body.hotel,
                "car": body.car,
                "activities": sorted(set(body.activities)),
            },
            total_cost=total,
        )
        db.refresh(row)
        return to_detail(row)

    @router.delete("/plans/{thread_id}", status_code=status.HTTP_204_NO_CONTENT)
    def remove_plan(thread_id: str, session_id: SessionId, db: DB) -> None:
        row = get_owned_plan(db, thread_id, session_id)
        delete_plan(db, row.id)

    logging.basicConfig(level=logging.INFO)
    app = FastAPI(title="AI Travel Agent API", version="1.0.0")
    app.include_router(router)
    return app

