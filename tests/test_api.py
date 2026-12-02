"""End-to-end tests for the FastAPI app with a fake LLM and a temporary database."""

import json

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

import graph.nodes
from api.main import create_app
from database import db as db_module
from graph.builder import build_graph

SESSION = {"X-Session-Id": "session-aaaa-1111"}
OTHER = {"X-Session-Id": "session-bbbb-2222"}

PLAN = {
    "trip_title": "Paris Adventure",
    "origin": "New York",
    "destination": "Paris",
    "depart_date": "2026-06-10",
    "return_date": "2026-06-15",
    "budget_usd": 3000,
    "tool_calls": [
        {
            "name": "search_flights",
            "args": {
                "origin": "New York",
                "destination": "Paris",
                "depart_date": "2026-06-10",
                "return_date": "2026-06-15",
                "budget_usd": 1400,
            },
        },
        {"name": "search_hotels", "args": {"city": "Paris", "nights": 5, "budget_usd": 900}},
        {
            "name": "search_cars",
            "args": {
                "city": "Paris",
                "pickup_date": "2026-06-10",
                "return_date": "2026-06-15",
                "budget_usd": 300,
                "days": 5,
            },
        },
        {
            "name": "search_activities",
            "args": {"city": "Paris", "days": 5, "interests": "food, art", "budget_usd": 400},
        },
    ],
}


@pytest.fixture(autouse=True)
def temp_db(tmp_path, monkeypatch):
    """Point the app's engine and session factory at a temp SQLite file."""
    engine = create_engine(
        f"sqlite:///{tmp_path / 'api.db'}", connect_args={"check_same_thread": False}
    )
    monkeypatch.setattr(db_module, "engine", engine)
    monkeypatch.setattr(
        db_module, "SessionLocal", sessionmaker(autocommit=False, autoflush=False, bind=engine)
    )
    yield
    engine.dispose()


@pytest.fixture
def fake_llm(monkeypatch):
    calls = []

    def _fake(prompt, *args, **kwargs):
        calls.append(prompt)
        return "```json\n" + json.dumps(PLAN) + "\n```"

    monkeypatch.setattr(graph.nodes, "call_llm", _fake)
    return calls


@pytest.fixture
def client(fake_llm):
    return TestClient(create_app(build_graph()))


def create(client, headers=SESSION):
    res = client.post("/api/plans", json={"request": "5 days in Paris for $3000"}, headers=headers)
    assert res.status_code == 201, res.text
    return res.json()


def test_health(client):
    assert client.get("/api/health").json()["status"] == "ok"


def test_missing_session_header_rejected(client):
    assert client.get("/api/plans").status_code == 400


def test_create_returns_pending_draft(client):
    body = create(client)
    assert body["status"] == "draft"
    assert body["plan"]["destination"] == "Paris"
    assert body["execution"] is None
    listed = client.get("/api/plans", headers=SESSION).json()
    assert [p["thread_id"] for p in listed] == [body["thread_id"]]


def test_llm_failure_returns_502(monkeypatch):
    def boom(*a, **k):
        raise RuntimeError("upstream down")

    monkeypatch.setattr(graph.nodes, "call_llm", boom)
    client = TestClient(create_app(build_graph()))
    res = client.post("/api/plans", json={"request": "5 days in Paris please"}, headers=SESSION)
    assert res.status_code == 502
    assert "upstream down" in res.json()["detail"]
    assert client.get("/api/plans", headers=SESSION).json() == []


def test_approve_executes_tools_and_stores_edited_plan(client):
    tid = create(client)["thread_id"]
    edited = {**PLAN, "trip_title": "Edited Trip"}
    res = client.post(f"/api/plans/{tid}/approve", json={"plan": edited}, headers=SESSION)
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["status"] == "executed"
    assert body["trip_title"] == "Edited Trip"
    tools = [r["tool"] for r in body["execution"]["results"]]
    assert tools == ["search_flights", "search_hotels", "search_cars", "search_activities"]


def test_approve_invalid_plan_is_422_and_stays_draft(client):
    tid = create(client)["thread_id"]
    res = client.post(f"/api/plans/{tid}/approve", json={"plan": {"x": 1}}, headers=SESSION)
    assert res.status_code == 422
    assert client.get(f"/api/plans/{tid}", headers=SESSION).json()["status"] == "draft"


def test_double_approve_conflicts(client):
    tid = create(client)["thread_id"]
    assert client.post(f"/api/plans/{tid}/approve", json={}, headers=SESSION).status_code == 200
    assert client.post(f"/api/plans/{tid}/approve", json={}, headers=SESSION).status_code == 409
    assert client.post(f"/api/plans/{tid}/reject", headers=SESSION).status_code == 409


def test_reject(client):
    tid = create(client)["thread_id"]
    res = client.post(f"/api/plans/{tid}/reject", headers=SESSION)
    assert res.status_code == 200
    assert res.json()["status"] == "rejected"


def test_other_session_cannot_see_or_touch_plan(client):
    tid = create(client)["thread_id"]
    assert client.get(f"/api/plans/{tid}", headers=OTHER).status_code == 404
    assert client.post(f"/api/plans/{tid}/approve", json={}, headers=OTHER).status_code == 404
    assert client.delete(f"/api/plans/{tid}", headers=OTHER).status_code == 404
    assert client.get("/api/plans", headers=OTHER).json() == []


def test_resume_after_restart_uses_stored_draft(fake_llm):
    first = TestClient(create_app(build_graph()))
    tid = create(first)["thread_id"]
    assert len(fake_llm) == 1

    # A new app with a fresh in-memory graph has no checkpoint for this thread.
    second = TestClient(create_app(build_graph()))
    res = second.post(f"/api/plans/{tid}/approve", json={}, headers=SESSION)
    assert res.status_code == 200, res.text
    assert res.json()["status"] == "executed"
    assert len(fake_llm) == 1  # re-seeded from the DB, not re-planned


def test_selections_compute_total(client):
    tid = create(client)["thread_id"]
    results = client.post(f"/api/plans/{tid}/approve", json={}, headers=SESSION).json()
    by_tool = {r["tool"]: r["results"] for r in results["execution"]["results"]}
    expected = (
        by_tool["search_flights"][0]["price_usd"]
        + by_tool["search_hotels"][1]["total_usd"]
        + by_tool["search_activities"][0]["price_usd"]
        + by_tool["search_activities"][2]["price_usd"]
    )
    res = client.put(
        f"/api/plans/{tid}/selections",
        json={"flight": 0, "hotel": 1, "car": None, "activities": [2, 0, 0]},
        headers=SESSION,
    )
    assert res.status_code == 200, res.text
    ex = res.json()["execution"]
    assert ex["total_cost"] == expected
    assert ex["selections"] == {"flight": 0, "hotel": 1, "car": None, "activities": [0, 2]}

    # Clearing a selection is persisted too.
    res = client.put(f"/api/plans/{tid}/selections", json={"flight": None}, headers=SESSION)
    assert res.json()["execution"]["selections"]["flight"] is None


def test_selections_reject_bad_index_and_unexecuted_plan(client):
    tid = create(client)["thread_id"]
    assert client.put(f"/api/plans/{tid}/selections", json={}, headers=SESSION).status_code == 409
    client.post(f"/api/plans/{tid}/approve", json={}, headers=SESSION)
    res = client.put(f"/api/plans/{tid}/selections", json={"flight": 99}, headers=SESSION)
    assert res.status_code == 422


def test_delete(client):
    tid = create(client)["thread_id"]
    assert client.delete(f"/api/plans/{tid}", headers=SESSION).status_code == 204
    assert client.get(f"/api/plans/{tid}", headers=SESSION).status_code == 404
