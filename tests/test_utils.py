"""Tests for utils.helpers and utils.llm.parse_json_response."""

import json

import pytest

from utils.helpers import calculate_nights, format_currency, format_date
from utils.llm import parse_json_response


@pytest.mark.parametrize(
    ("depart", "ret", "expected"),
    [
        ("2026-06-10", "2026-06-15", 5),
        ("2026-12-30", "2027-01-02", 3),
        ("2026-06-10", "2026-06-10", 0),
    ],
)
def test_calculate_nights(depart, ret, expected):
    assert calculate_nights(depart, ret) == expected


def test_calculate_nights_invalid_falls_back_to_one():
    assert calculate_nights("not-a-date", "2026-06-15") == 1


def test_format_currency():
    assert format_currency(1500) == "$1,500"
    assert format_currency(0) == "$0"


def test_format_date():
    assert format_date("2026-06-10") == "June 10, 2026"


def test_format_date_invalid_returns_input():
    assert format_date("garbage") == "garbage"


def test_parse_plain_json():
    assert parse_json_response('{"a": 1}') == {"a": 1}


def test_parse_fenced_json():
    text = '```json\n{"trip_title": "Rome", "budget_usd": 100}\n```'
    assert parse_json_response(text) == {"trip_title": "Rome", "budget_usd": 100}


def test_parse_fenced_without_language():
    assert parse_json_response('```\n{"a": [1, 2]}\n```') == {"a": [1, 2]}


def test_parse_invalid_raises():
    with pytest.raises(json.JSONDecodeError):
        parse_json_response("Sure! Here is your plan.")
