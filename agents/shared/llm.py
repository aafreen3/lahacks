"""Claude LLM wrapper for the agent pipeline.

Single entry point: ``call(system, user, response_model=None)``.

When ``response_model`` is provided (a pydantic BaseModel subclass), the
wrapper prompts Claude for JSON, parses + validates, and retries once on
failure.  Otherwise it returns the raw text response.

Environment
-----------
Reads ``ANTHROPIC_API_KEY`` from ``os.environ`` — the env is loaded
elsewhere (dotenv in each agent's entrypoint).  This module never
touches ``.env`` directly.
"""

from __future__ import annotations

import json
import os
from typing import TypeVar, overload

from anthropic import Anthropic
from pydantic import BaseModel, ValidationError

# Latest Sonnet as of April 2026 — verified against docs.anthropic.com
DEFAULT_MODEL: str = "claude-sonnet-4-6"
DEFAULT_MAX_TOKENS: int = 4096

T = TypeVar("T", bound=BaseModel)

_client: Anthropic | None = None


def _get_client() -> Anthropic:
    """Return a singleton Anthropic client."""
    global _client
    if _client is None:
        _client = Anthropic(api_key=os.environ["ANTHROPIC_API_KEY"])
    return _client


def _build_json_system_prompt(system: str, response_model: type[BaseModel]) -> str:
    """Append JSON-output instructions to the system prompt."""
    schema_json = json.dumps(response_model.model_json_schema(), indent=2)
    return (
        f"{system}\n\n"
        "You MUST respond with a single valid JSON object and nothing else — "
        "no markdown fences, no commentary.\n"
        f"The JSON must conform to this schema:\n{schema_json}"
    )


def _extract_json(text: str) -> str:
    """Strip optional markdown fences from an LLM response."""
    stripped = text.strip()
    if stripped.startswith("```"):
        # Remove opening fence (```json or ```)
        first_newline = stripped.index("\n")
        stripped = stripped[first_newline + 1 :]
        # Remove closing fence
        if stripped.endswith("```"):
            stripped = stripped[: -3].rstrip()
    return stripped


def _raw_call(
    system: str,
    user: str,
    *,
    model: str = DEFAULT_MODEL,
    max_tokens: int = DEFAULT_MAX_TOKENS,
) -> str:
    """Fire a single Messages API call and return the text content."""
    client = _get_client()
    response = client.messages.create(
        model=model,
        max_tokens=max_tokens,
        system=system,
        messages=[{"role": "user", "content": user}],
    )
    return response.content[0].text


# ── Public API ────────────────────────────────────────────────


@overload
def call(system: str, user: str, response_model: None = None, *, model: str | None = None, max_tokens: int = DEFAULT_MAX_TOKENS) -> str: ...


@overload
def call(system: str, user: str, response_model: type[T], *, model: str | None = None, max_tokens: int = DEFAULT_MAX_TOKENS) -> T: ...


def call(
    system: str,
    user: str,
    response_model: type[T] | None = None,
    *,
    model: str | None = None,
    max_tokens: int = DEFAULT_MAX_TOKENS,
) -> str | T:
    """Call Claude and return either raw text or a validated Pydantic model.

    Parameters
    ----------
    system : str
        The system prompt.
    user : str
        The user message.
    response_model : type[BaseModel] | None
        If provided, Claude is prompted to return JSON matching this schema.
        The response is parsed and validated.  On failure, one retry is
        attempted with the validation error fed back to Claude.
    model : str | None
        Model ID to use.  When None, defaults to DEFAULT_MODEL (Sonnet).
        Pass a Haiku ID for lighter tasks like policy extraction or query
        generation to reduce cost.
    max_tokens : int
        Maximum tokens in the response.  Defaults to 4096.  Bump to 8192
        for long structured outputs (e.g. clinical extraction over many
        criteria).

    Returns
    -------
    str | BaseModel
        Raw text when ``response_model`` is None, otherwise an instance of
        ``response_model``.

    Raises
    ------
    ValidationError
        If the response still fails validation after one retry.
    """
    effective_model = model or DEFAULT_MODEL

    if response_model is None:
        return _raw_call(system, user, model=effective_model, max_tokens=max_tokens)

    # -- structured output path --
    json_system = _build_json_system_prompt(system, response_model)
    raw = _raw_call(json_system, user, model=effective_model, max_tokens=max_tokens)

    try:
        cleaned = _extract_json(raw)
        return response_model.model_validate_json(cleaned)
    except (ValidationError, json.JSONDecodeError) as first_err:
        # Retry once — feed the error back so Claude can self-correct.
        retry_user = (
            f"{user}\n\n"
            f"Your previous response was invalid:\n{first_err}\n\n"
            "Please try again. Respond with ONLY valid JSON."
        )
        raw_retry = _raw_call(json_system, retry_user, model=effective_model, max_tokens=max_tokens)
        cleaned_retry = _extract_json(raw_retry)
        return response_model.model_validate_json(cleaned_retry)


# ═══════════════════════════════════════════════════════════════
#  Smoke test
# ═══════════════════════════════════════════════════════════════

if __name__ == "__main__":
    import sys

    # Check that ANTHROPIC_API_KEY is set (without printing it)
    if "ANTHROPIC_API_KEY" not in os.environ:
        print("ERROR: ANTHROPIC_API_KEY not set in environment.")
        print("Set it and re-run:  ANTHROPIC_API_KEY=sk-... python agents/shared/llm.py")
        sys.exit(1)

    # 1. Plain text call
    print("llm.py smoke test")
    print("=" * 50)
    print("\n1. Plain text call...")
    result = call(
        system="You are a helpful assistant. Reply in one sentence.",
        user="What is prior authorization in healthcare?",
    )
    print(f"   Response: {result[:120]}...")

    # 2. Structured output call
    class TestOutput(BaseModel):
        definition: str
        word_count: int

    print("\n2. Structured output call...")
    structured = call(
        system="You are a helpful assistant.",
        user="Define 'prior authorization' in healthcare. Return JSON with keys: definition (string), word_count (int, count of words in your definition).",
        response_model=TestOutput,
    )
    print(f"   definition: {structured.definition[:100]}...")
    print(f"   word_count: {structured.word_count}")
    print(f"   Type check: {type(structured).__name__} == TestOutput? {isinstance(structured, TestOutput)}")

    print("\nAll smoke tests passed.")
