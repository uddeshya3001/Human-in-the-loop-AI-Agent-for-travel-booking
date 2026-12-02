"""
LLM interaction utilities.

Provider selection: Groq if a Groq key is set (``GROQ_API_key`` in .env), otherwise
OpenAI (``OPENAI_API_KEY``). Groq exposes an OpenAI-compatible API, so the same
``openai`` client is used for both, pointed at Groq's base URL.
"""

import json
import os
from dataclasses import dataclass

from openai import OpenAI

from config.settings import GROQ_BASE_URL, GROQ_MODEL, LLM_MODEL, LLM_TEMPERATURE

# The project's .env uses GROQ_API_key; accept the conventional upper-case name too.
GROQ_KEY_VARS = ("GROQ_API_key", "GROQ_API_KEY")


@dataclass(frozen=True)
class Provider:
    name: str  # "groq" | "openai"
    api_key: str
    model: str
    base_url: str | None = None


def get_provider() -> Provider:
    """Pick the LLM provider from the environment (Groq first, else OpenAI)."""
    groq_key = next((os.getenv(v) for v in GROQ_KEY_VARS if os.getenv(v)), None)
    if groq_key:
        return Provider("groq", groq_key, os.getenv("GROQ_MODEL") or GROQ_MODEL, GROQ_BASE_URL)

    openai_key = os.getenv("OPENAI_API_KEY")
    if openai_key:
        return Provider("openai", openai_key, os.getenv("OPENAI_MODEL") or LLM_MODEL)

    raise ValueError("No LLM key configured: set GROQ_API_key or OPENAI_API_KEY in .env")


def active_provider_name() -> str | None:
    """Name of the provider that would be used, or None if no key is set."""
    try:
        return get_provider().name
    except ValueError:
        return None


_clients: dict[tuple[str, str], OpenAI] = {}


def get_client(provider: Provider | None = None) -> OpenAI:
    """Get (or lazily create) the API client for a provider."""
    provider = provider or get_provider()
    cache_key = (provider.name, provider.api_key)
    if cache_key not in _clients:
        _clients[cache_key] = OpenAI(api_key=provider.api_key, base_url=provider.base_url)
    return _clients[cache_key]


def call_llm(prompt: str, model: str | None = None, temperature: float = LLM_TEMPERATURE) -> str:
    """
    Call the configured LLM with a prompt and return the response text.

    Args:
        prompt: The prompt to send
        model: Model override; defaults to the provider's model
        temperature: Sampling temperature

    Raises:
        Exception: If no key is configured or the API call fails
    """
    try:
        provider = get_provider()
        response = get_client(provider).chat.completions.create(
            model=model or provider.model,
            messages=[{"role": "user", "content": prompt}],
            temperature=temperature,
        )
        return (response.choices[0].message.content or "").strip()
    except Exception as e:
        raise Exception(f"LLM API Error: {e}") from e


def parse_json_response(text: str) -> dict:
    """
    Parse JSON from an LLM response, handling markdown code blocks.

    Raises:
        json.JSONDecodeError: If parsing fails
    """
    if text.startswith("```"):
        lines = text.split("```")
        if len(lines) >= 2:
            text = lines[1].replace("json", "").strip()

    return json.loads(text)
