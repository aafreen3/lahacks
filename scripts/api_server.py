"""DEPRECATED — replaced by agents/api/server.py.

This file used to wrap the orchestrator behind a single sync POST /appeal
endpoint. The new server (agents/api/server.py) is a full REST + SSE
surface with MongoDB persistence and per-agent live progress events.

If you're trying to run the bridge:

    uvicorn agents.api.server:app --reload --port 8000

Importing this module re-exports the new app under the old `app` name so
any stale `uvicorn scripts.api_server:app` invocations still boot the
new server.
"""
from agents.api.server import app  # noqa: F401
