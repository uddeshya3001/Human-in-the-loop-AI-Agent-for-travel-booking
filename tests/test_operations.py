"""Tests for database CRUD operations against a temporary SQLite database."""

from database.models import ExecutionResult, TravelPlanDB, User
from database.operations import (
    delete_plan,
    get_execution_result,
    get_or_create_user,
    get_plan_by_id,
    get_plan_by_thread_id,
    get_user_plans,
    save_execution_result,
    save_plan,
    update_plan_status,
)


def test_get_or_create_user_is_idempotent(db_session):
    a = get_or_create_user(db_session, "sess-1")
    b = get_or_create_user(db_session, "sess-1")
    assert a.id == b.id
    assert db_session.query(User).count() == 1


def test_save_plan_creates_then_updates(db_session, sample_plan):
    plan = save_plan(db_session, "sess-1", "thread-1", sample_plan, "go to Paris")
    assert plan.id is not None
    assert plan.status == "draft"
    assert plan.destination == "Paris"

    sample_plan["destination"] = "Lyon"
    updated = save_plan(db_session, "sess-1", "thread-1", sample_plan, "go to Lyon", "approved")
    assert updated.id == plan.id
    assert updated.destination == "Lyon"
    assert updated.status == "approved"
    assert db_session.query(TravelPlanDB).count() == 1


def test_lookups(db_session, sample_plan):
    plan = save_plan(db_session, "sess-1", "thread-1", sample_plan, "req")
    assert get_plan_by_id(db_session, plan.id).thread_id == "thread-1"
    assert get_plan_by_thread_id(db_session, "thread-1").id == plan.id
    assert get_plan_by_id(db_session, 9999) is None


def test_get_user_plans_filters_by_user_and_status(db_session, sample_plan):
    save_plan(db_session, "sess-1", "t1", sample_plan, "r", "draft")
    save_plan(db_session, "sess-1", "t2", sample_plan, "r", "executed")
    save_plan(db_session, "sess-2", "t3", sample_plan, "r", "draft")

    assert len(get_user_plans(db_session, "sess-1")) == 2
    assert [p.thread_id for p in get_user_plans(db_session, "sess-1", status="executed")] == ["t2"]
    assert get_user_plans(db_session, "unknown") == []


def test_update_plan_status(db_session, sample_plan):
    save_plan(db_session, "sess-1", "t1", sample_plan, "r")
    assert update_plan_status(db_session, "t1", "rejected").status == "rejected"
    assert update_plan_status(db_session, "missing", "rejected") is None


def test_save_execution_result_create_and_update(db_session, sample_plan):
    plan = save_plan(db_session, "sess-1", "t1", sample_plan, "r")
    res = save_execution_result(
        db_session, "t1", "executed", {"results": []}, {"flight": 0, "activities": [1, 2]}, 1234.5
    )
    assert res.selected_flight == 0
    assert res.selected_activities == [1, 2]
    assert res.total_cost == 1234.5

    res2 = save_execution_result(db_session, "t1", "executed", {"results": [1]}, total_cost=99.0)
    assert res2.id == res.id
    assert res2.total_cost == 99.0
    assert res2.selected_flight == 0  # untouched when selected_options is None
    assert get_execution_result(db_session, plan.id).id == res.id


def test_save_execution_result_unknown_thread(db_session):
    assert save_execution_result(db_session, "nope", "executed", {}) is None


def test_delete_plan_cascades_execution(db_session, sample_plan):
    plan = save_plan(db_session, "sess-1", "t1", sample_plan, "r")
    save_execution_result(db_session, "t1", "executed", {})
    assert delete_plan(db_session, plan.id) is True
    assert db_session.query(TravelPlanDB).count() == 0
    assert db_session.query(ExecutionResult).count() == 0
    assert delete_plan(db_session, plan.id) is False
