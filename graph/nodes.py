"""
Node functions for the LangGraph workflow.

Nodes read ``thread_id`` and ``session_id`` from the run config
(``config["configurable"]``), so they run without any UI framework.
"""

import logging

from langchain_core.runnables import RunnableConfig
from langgraph.types import interrupt

from database.db import get_db
from database.operations import save_execution_result, save_plan, update_plan_status
from graph.state import State
from models.schemas import TravelPlan
from tools import TOOLS
from utils.llm import call_llm, parse_json_response

logger = logging.getLogger(__name__)

PLAN_PROMPT = """
You are a travel planner.

Return ONLY valid JSON.
Do not include explanations.
Do not include markdown.
Do not include backticks.

Required JSON structure:
{{
    "trip_title": "string",
    "origin": "string",
    "destination": "string",
    "depart_date": "YYYY-MM-DD",
    "return_date": "YYYY-MM-DD",
    "budget_usd": integer,
    "tool_calls": [
        {{
            "name": "search_flights",
            "args": {{
                "origin": "string",
                "destination": "string",
                "depart_date": "YYYY-MM-DD",
                "return_date": "YYYY-MM-DD",
                "budget_usd": integer
            }}
        }},
        {{
            "name": "search_hotels",
            "args": {{
                "city": "string",
                "nights": integer,
                "budget_usd": integer
            }}
        }},
        {{
            "name": "search_cars",
            "args": {{
                "city": "string",
                "pickup_date": "YYYY-MM-DD",
                "return_date": "YYYY-MM-DD",
                "budget_usd": integer,
                "days": integer
            }}
        }},
        {{
            "name": "search_activities",
            "args": {{
                "city": "string",
                "days": integer,
                "interests": "string or list",
                "budget_usd": integer
            }}
        }}
    ]
}}

User request:
{user_request}

Important: Distribute the budget reasonably across flights (40-50%), hotels (25-30%),
cars (10-15%), and activities (10-20%).
"""


def _ids(config: RunnableConfig) -> tuple[str | None, str | None]:
    configurable = (config or {}).get("configurable", {})
    return configurable.get("thread_id"), configurable.get("session_id")


def make_plan(state: State, config: RunnableConfig) -> dict:
    """Generate a travel plan with the LLM and save it as a draft.

    If the state already holds a plan (e.g. re-seeding a stored draft after a
    restart), it is kept as-is so the graph goes straight to the approval interrupt.
    """
    if state.get("plan"):
        return {}

    user_request = state.get("user_request")
    if not user_request:
        return {"plan_error": "No trip request was provided."}

    try:
        text = call_llm(PLAN_PROMPT.format(user_request=user_request))
        plan_dict = TravelPlan.model_validate(parse_json_response(text)).model_dump()
    except Exception as exc:  # LLM, JSON and validation failures all end up here
        logger.exception("Plan generation failed")
        return {"plan_error": f"Plan generation failed: {exc}"}

    thread_id, session_id = _ids(config)
    if thread_id and session_id:
        db = get_db()
        try:
            save_plan(
                db=db,
                session_id=session_id,
                thread_id=thread_id,
                plan_data=plan_dict,
                user_request=user_request,
                status="draft",
            )
        finally:
            db.close()

    return {"plan": plan_dict, "plan_error": None}


def approval_node(state: State) -> dict:
    """Pause the graph until a human approves, edits or rejects the plan."""
    plan = state.get("plan")
    if not plan:
        return {}

    decision = interrupt({"plan": plan})
    return {"approval": decision}


def _run_tool_calls(tool_calls: list[dict]) -> list[dict]:
    results = []
    for call in tool_calls:
        name = call.get("name")
        args = call.get("args", {})
        tool_fn = TOOLS.get(name)

        if not tool_fn:
            results.append({"tool": name, "error": "Unknown tool"})
            continue

        try:
            results.append(tool_fn(**args))
        except TypeError as exc:
            results.append({"tool": name, "error": f"Invalid arguments: {exc}"})
        except Exception as exc:
            results.append({"tool": name, "error": f"Execution failed: {exc}"})
    return results


def execute_node(state: State, config: RunnableConfig) -> dict:
    """Run the approved tool calls and store the results."""
    approval = state.get("approval")
    if not approval:
        return {}

    thread_id, _ = _ids(config)

    if not approval.get("approved"):
        if thread_id:
            db = get_db()
            try:
                update_plan_status(db, thread_id, "rejected")
            finally:
                db.close()
        return {"execution": {"status": "rejected"}}

    plan = approval.get("edited_plan") or state.get("plan")
    if not plan:
        return {"execution": {"status": "error", "reason": "No plan available"}}
    if not plan.get("tool_calls"):
        return {"execution": {"status": "error", "reason": "No tool calls in approved plan"}}

    execution_data = {"status": "executed", "results": _run_tool_calls(plan["tool_calls"])}

    if thread_id:
        db = get_db()
        try:
            update_plan_status(db, thread_id, "executed")
            save_execution_result(
                db=db, thread_id=thread_id, status="executed", results_data=execution_data
            )
        finally:
            db.close()

    return {"plan": plan, "execution": execution_data}
