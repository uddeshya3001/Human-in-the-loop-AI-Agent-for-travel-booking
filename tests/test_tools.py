"""Tests for the mock search tools and the TOOLS registry."""

import inspect

from config.settings import (
    MAX_ACTIVITY_OPTIONS,
    MAX_CAR_OPTIONS,
    MAX_FLIGHT_OPTIONS,
    MAX_HOTEL_OPTIONS,
)
from tools import (
    TOOLS,
    tool_search_activities,
    tool_search_cars,
    tool_search_flights,
    tool_search_hotels,
)


def test_registry_names():
    assert set(TOOLS) == {"search_flights", "search_hotels", "search_cars", "search_activities"}


def test_registry_signatures_match_plan_prompt():
    # These arg names are what make_plan asks the LLM to produce.
    expected = {
        "search_flights": ["origin", "destination", "depart_date", "return_date", "budget_usd"],
        "search_hotels": ["city", "nights", "budget_usd"],
        "search_cars": ["city", "pickup_date", "return_date", "budget_usd", "days"],
        "search_activities": ["city", "days", "interests", "budget_usd"],
    }
    for name, params in expected.items():
        assert list(inspect.signature(TOOLS[name]).parameters) == params


def test_flights():
    out = tool_search_flights("NYC", "Paris", "2026-06-10", "2026-06-15", 1000)
    assert out["tool"] == "search_flights"
    prices = [r["price_usd"] for r in out["results"]]
    assert len(prices) == MAX_FLIGHT_OPTIONS
    assert prices == sorted(prices)
    assert all(r["route"] == "NYC → Paris" for r in out["results"])


def test_hotels_sorted_and_totals():
    out = tool_search_hotels("Paris", 4, 800)
    assert out["tool"] == "search_hotels"
    results = out["results"]
    assert len(results) == MAX_HOTEL_OPTIONS
    nightly = [r["nightly_usd"] for r in results]
    assert nightly == sorted(nightly)
    for r in results:
        assert r["total_usd"] >= r["nightly_usd"]


def test_hotels_zero_nights_does_not_divide_by_zero():
    out = tool_search_hotels("Paris", 0, 500)
    assert out["results"]


def test_cars():
    out = tool_search_cars("Paris", "2026-06-10", "2026-06-15", 300, 5)
    assert out["tool"] == "search_cars"
    daily = [r["daily_usd"] for r in out["results"]]
    assert len(daily) == MAX_CAR_OPTIONS
    assert daily == sorted(daily)


def test_activities_sorted_by_rating_and_accepts_string_interests():
    out = tool_search_activities("Paris", 3, "food, culture", 400)
    assert out["tool"] == "search_activities"
    ratings = [r["rating"] for r in out["results"]]
    assert len(ratings) == MAX_ACTIVITY_OPTIONS
    assert ratings == sorted(ratings, reverse=True)


def test_activities_accepts_list_interests():
    out = tool_search_activities("Paris", 3, ["food"], 400)
    assert len(out["results"]) == MAX_ACTIVITY_OPTIONS


def test_tools_are_deterministic():
    a = tool_search_hotels("Rome", 3, 600)
    b = tool_search_hotels("Rome", 3, 600)
    assert a == b
