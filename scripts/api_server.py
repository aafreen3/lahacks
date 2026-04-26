"""
FastAPI bridge — wraps the orchestrator so the Next.js UI can run real
appeals over HTTP.

Run with:
    source venv/bin/activate
    uvicorn scripts.api_server:app --reload --port 8000

The Next.js UI (src/app/api/appeal/route.ts) proxies POST /appeal here.

For MVP 1, the body is optional — empty body runs the flagship case from
data/. Later: accept arbitrary chart/denial/policy payloads.
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path
from typing import Optional

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

REPO_ROOT = Path(__file__).resolve().parent.parent
AGENTS_DIR = REPO_ROOT / "agents"
DATA_DIR = REPO_ROOT / "data"

# Agents/ uses sibling-module imports (no package), so put it on sys.path.
if str(AGENTS_DIR) not in sys.path:
    sys.path.insert(0, str(AGENTS_DIR))

from orchestrator import run_pipeline  # noqa: E402
from policy_reader import fetch_policy_text  # noqa: E402


app = FastAPI(title="Greenlight orchestrator bridge")

# Permissive CORS for local dev — Next.js dev server runs on a different port.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


# ──────────────────────────────────────────────────────────────────
# Audit-trail parsing
#
# orchestrator.run_pipeline emits log lines shaped like:
#   "[+1234ms] policy_reader: extracted 5 criteria (4234ms)"
# We parse these into structured agent runs the UI can render.
# ──────────────────────────────────────────────────────────────────

_AUDIT_LINE = re.compile(
    r"^\[\+(?P<elapsed>\d+)ms\]\s+(?P<agent>\w+):\s+(?P<summary>.*?)(?:\s+\((?P<dur>\d+)ms\))?$"
)

_AGENT_DISPLAY = {
    "policy_reader": "Policy Reader",
    "clinical_extractor": "Clinical Extractor",
    "literature_retriever": "Literature Retriever",
    "letter_drafter": "Letter Drafter",
    "verifier": "Verifier",
}


def parse_agent_runs(audit_trail: list[str]) -> list[dict]:
    """Convert orchestrator log lines into structured agent runs.

    Returns one entry per real agent (orchestrator's own lines are dropped).
    """
    runs: list[dict] = []
    for line in audit_trail:
        m = _AUDIT_LINE.match(line)
        if not m:
            continue
        agent_key = m.group("agent")
        if agent_key not in _AGENT_DISPLAY:
            continue
        runs.append(
            {
                "name": _AGENT_DISPLAY[agent_key],
                "summary": m.group("summary"),
                "duration_ms": int(m.group("dur")) if m.group("dur") else None,
            }
        )
    return runs


# ──────────────────────────────────────────────────────────────────
# Endpoints
# ──────────────────────────────────────────────────────────────────


class AppealBody(BaseModel):
    case_id: Optional[str] = "flagship"


@app.get("/health")
def health() -> dict:
    return {"ok": True}


@app.post("/appeal")
def appeal(body: AppealBody | None = None) -> dict:
    """Run the orchestrator on a case and return a UI-shaped payload.

    For MVP 1, we hard-code the flagship case. Later: accept inputs in body.
    """
    # Load case inputs from disk.
    chart = json.loads(
        (DATA_DIR / "synthetic_charts" / "flagship_t2dm.json").read_text()
    )
    denial = json.loads(
        (DATA_DIR / "denial_letters" / "flagship_denial.json").read_text()
    )
    policy_text = fetch_policy_text(
        str(DATA_DIR / "policies" / "aetna_glp1_medicaid.md")
    )

    treatment = denial.get("treatment_requested", {}).get(
        "name", "semaglutide (Ozempic)"
    )
    payer = denial.get("payer", "Unknown Payer")

    response = run_pipeline(chart, denial, treatment, policy_text, payer)

    # Pydantic v2 → .model_dump(); v1 → .dict(). Try both.
    if hasattr(response, "model_dump"):
        resp_dict = response.model_dump()
    else:
        resp_dict = response.dict()  # type: ignore[attr-defined]

    return {
        "letter": response.full_letter,
        "verified": response.verified,
        "agents": parse_agent_runs(response.audit_trail),
        "verdicts": [
            {
                "claim_id": v.claim_id,
                "grounded": v.grounded,
                "rationale": v.rationale,
                "severity": v.severity,
            }
            for v in response.verdicts
        ],
        "audit_trail": response.audit_trail,
    }


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "scripts.api_server:app",
        host="0.0.0.0",
        port=8000,
        reload=False,
    )
