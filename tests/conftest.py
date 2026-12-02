"""Shared pytest fixtures."""

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

import database.models  # noqa: F401  (registers tables on Base.metadata)
from database.db import Base


@pytest.fixture
def db_session(tmp_path):
    """A session bound to a fresh SQLite file in a temp dir (never the real data/ DB)."""
    engine = create_engine(
        f"sqlite:///{tmp_path / 'test.db'}", connect_args={"check_same_thread": False}
    )
    Base.metadata.create_all(bind=engine)
    session = sessionmaker(autocommit=False, autoflush=False, bind=engine)()
    try:
        yield session
    finally:
        session.close()
        engine.dispose()


@pytest.fixture
def sample_plan():
    return {
        "trip_title": "Paris Adventure",
        "origin": "New York",
        "destination": "Paris",
        "depart_date": "2026-06-10",
        "return_date": "2026-06-15",
        "budget_usd": 3000,
        "tool_calls": [
            {
                "name": "search_hotels",
                "args": {"city": "Paris", "nights": 5, "budget_usd": 900},
            }
        ],
    }
