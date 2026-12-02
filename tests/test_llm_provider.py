"""Tests for LLM provider selection (Groq first, OpenAI fallback). No network calls."""

import pytest

from config.settings import GROQ_BASE_URL, GROQ_MODEL, LLM_MODEL
from utils import llm

ALL_VARS = ("GROQ_API_key", "GROQ_API_KEY", "GROQ_MODEL", "OPENAI_API_KEY", "OPENAI_MODEL")


@pytest.fixture(autouse=True)
def clean_env(monkeypatch):
    for v in ALL_VARS:
        monkeypatch.delenv(v, raising=False)


def test_groq_preferred_when_both_keys_set(monkeypatch):
    monkeypatch.setenv("GROQ_API_key", "gsk-test")
    monkeypatch.setenv("OPENAI_API_KEY", "sk-test")
    p = llm.get_provider()
    assert (p.name, p.api_key) == ("groq", "gsk-test")
    assert (p.model, p.base_url) == (GROQ_MODEL, GROQ_BASE_URL)


def test_groq_upper_case_name_accepted(monkeypatch):
    monkeypatch.setenv("GROQ_API_KEY", "gsk-upper")
    assert llm.get_provider().api_key == "gsk-upper"


def test_groq_model_override(monkeypatch):
    monkeypatch.setenv("GROQ_API_key", "gsk-test")
    monkeypatch.setenv("GROQ_MODEL", "openai/gpt-oss-120b")
    assert llm.get_provider().model == "openai/gpt-oss-120b"


def test_openai_fallback(monkeypatch):
    monkeypatch.setenv("OPENAI_API_KEY", "sk-test")
    p = llm.get_provider()
    assert (p.name, p.model, p.base_url) == ("openai", LLM_MODEL, None)


def test_openai_model_override(monkeypatch):
    monkeypatch.setenv("OPENAI_API_KEY", "sk-test")
    monkeypatch.setenv("OPENAI_MODEL", "gpt-4.1-mini")
    assert llm.get_provider().model == "gpt-4.1-mini"


def test_no_key_raises_and_reports_none():
    with pytest.raises(ValueError):
        llm.get_provider()
    assert llm.active_provider_name() is None


def test_call_llm_uses_provider_client_and_model(monkeypatch):
    monkeypatch.setenv("GROQ_API_key", "gsk-test")
    seen = {}

    class FakeCompletions:
        def create(self, **kwargs):
            seen.update(kwargs)
            msg = type("M", (), {"content": '  {"ok": true}  '})
            return type("R", (), {"choices": [type("C", (), {"message": msg})]})

    class FakeClient:
        chat = type("Chat", (), {"completions": FakeCompletions()})

    def fake_get_client(provider=None):
        seen["provider"] = provider.name
        return FakeClient()

    monkeypatch.setattr(llm, "get_client", fake_get_client)
    assert llm.call_llm("hi") == '{"ok": true}'
    assert seen["provider"] == "groq"
    assert seen["model"] == GROQ_MODEL


def test_call_llm_without_key_raises():
    with pytest.raises(Exception, match="No LLM key configured"):
        llm.call_llm("hi")
