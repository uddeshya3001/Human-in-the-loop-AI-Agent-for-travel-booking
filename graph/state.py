"""
State definition for the LangGraph workflow.
"""

from typing import Any, TypedDict


class State(TypedDict, total=False):
    """Graph state: user request, plan, approval decision, execution results.

    ``plan_error`` is set by the plan node when the LLM call or validation fails,
    so callers can report it instead of silently ending with no plan.
    """

    user_request: str
    plan: dict[str, Any] | None
    plan_error: str | None
    approval: dict[str, Any] | None
    execution: dict[str, Any] | None
