"""Claude and ASI:One LLM wrappers.

Shared utilities for calling Claude (primary) and ASI:One APIs.
"""

import os
from anthropic import Anthropic


_client: Anthropic | None = None


def get_anthropic_client() -> Anthropic:
    """Return a singleton Anthropic client."""
    global _client
    if _client is None:
        _client = Anthropic(api_key=os.environ["ANTHROPIC_API_KEY"])
    return _client


async def call_claude(
    system_prompt: str,
    user_message: str,
    model: str = "claude-sonnet-4-5-20250929",
    max_tokens: int = 4096,
) -> str:
    """Call Claude and return the text response."""
    client = get_anthropic_client()
    response = client.messages.create(
        model=model,
        max_tokens=max_tokens,
        system=system_prompt,
        messages=[{"role": "user", "content": user_message}],
    )
    return response.content[0].text
