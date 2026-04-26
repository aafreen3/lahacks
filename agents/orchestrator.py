"""Orchestrator Agent.

Entry point for the appeal pipeline.  Sequences the five specialist agents
in order and returns the final appeal letter with verification results and
an execution trace.

TODO: Currently uses direct function imports (approach b) for MVP 1 speed.
Switch to uAgents Context.send (approach a) for full agent-to-agent messaging
when Agentverse discoverability is needed for the demo.

Pure orchestration logic lives in ``run_pipeline()``; the uAgents handler
and ASI:One chat protocol are thin wrappers.
"""

from __future__ import annotations

import json
import os
import sys
import time
from concurrent.futures import ThreadPoolExecutor, Future
from pathlib import Path
from typing import Any, Callable, Optional

from uagents import Agent, Context

# ── repo-local imports ────────────────────────────────────────
_AGENTS_DIR = Path(__file__).resolve().parent
if str(_AGENTS_DIR) not in sys.path:
    sys.path.insert(0, str(_AGENTS_DIR))

from shared.models import (  # noqa: E402
    AppealRequest,
    AppealResponse,
    LetterSection,
)

# Direct function imports from specialist agents (approach b)
from policy_reader import extract_criteria, fetch_policy_text  # noqa: E402
from clinical_extractor import extract_evidence  # noqa: E402
from literature_retriever import retrieve_literature  # noqa: E402
from letter_drafter import draft_letter  # noqa: E402
from verifier import verify_letter  # noqa: E402


# ═══════════════════════════════════════════════════════════════
#  Core pipeline logic
# ═══════════════════════════════════════════════════════════════

def run_pipeline(
    chart: dict,
    denial_letter: dict,
    treatment: str,
    policy_text: str,
    payer_name: str,
    *,
    event_callback: Optional[Callable[[dict[str, Any]], None]] = None,
) -> AppealResponse:
    """Run the full 5-agent appeal pipeline end-to-end.

    Parameters
    ----------
    chart : dict
        Parsed FHIR-lite patient chart.
    denial_letter : dict
        Parsed denial letter JSON.
    treatment : str
        Treatment name being appealed.
    policy_text : str
        Raw text of the payer coverage policy.
    payer_name : str
        Payer name for addressee.
    event_callback : Optional[Callable]
        If provided, called for each pipeline lifecycle event (agent_started,
        agent_completed, agent_failed, verifier_complete, pipeline_complete).
        Used by the FastAPI bridge (agents/api/server.py) to surface live
        progress over Server-Sent Events. Errors raised inside the callback
        are swallowed so they don't kill the pipeline.

    Returns
    -------
    AppealResponse
        Final letter, verification results, and execution trace.
    """
    audit_trail: list[str] = []
    total_start = time.time()

    def _log(agent: str, message: str, duration_ms: int | None = None) -> None:
        elapsed = int((time.time() - total_start) * 1000)
        dur_str = f" ({duration_ms}ms)" if duration_ms is not None else ""
        entry = f"[+{elapsed}ms] {agent}: {message}{dur_str}"
        audit_trail.append(entry)

    def _emit(event: dict[str, Any]) -> None:
        """Publish a structured event. No-op if no callback was provided."""
        if event_callback is None:
            return
        try:
            event_callback({**event, "elapsed_ms": int((time.time() - total_start) * 1000)})
        except Exception:  # noqa: BLE001 — never let consumer errors kill the pipeline
            pass

    def _model_to_dict(model: Any) -> dict:
        """Coerce a uagents/pydantic Model to a JSON-safe plain dict."""
        return json.loads(model.json())

    _log("orchestrator", "pipeline started")
    _emit({"event": "pipeline_started"})

    # ── 1. Policy Reader + Literature Retriever (parallel) ────
    # These two are independent — run concurrently.
    problems = chart.get("problem_list", [])
    diagnosis = "Type 2 diabetes mellitus"
    for p in problems:
        if "diabetes" in p.get("description", "").lower():
            diagnosis = p["description"]
            break

    def _run_policy_reader() -> tuple:
        t0 = time.time()
        resp = extract_criteria(policy_text, treatment)
        dur = int((time.time() - t0) * 1000)
        return resp, dur

    def _run_literature_retriever() -> tuple:
        t0 = time.time()
        try:
            resp, qp = retrieve_literature(treatment, diagnosis)
            dur = int((time.time() - t0) * 1000)
            return resp, qp, dur, None
        except Exception as e:
            dur = int((time.time() - t0) * 1000)
            return None, None, dur, e

    _emit({"event": "agent_started", "agent": "policy_reader"})
    _emit({"event": "agent_started", "agent": "literature_retriever"})

    with ThreadPoolExecutor(max_workers=2) as pool:
        pr_future: Future = pool.submit(_run_policy_reader)
        lr_future: Future = pool.submit(_run_literature_retriever)

    pr_response, pr_dur = pr_future.result()
    pr_summary = f"extracted {len(pr_response.criteria)} criteria"
    _log("policy_reader", pr_summary, pr_dur)
    _emit({
        "event": "agent_completed",
        "agent": "policy_reader",
        "summary": pr_summary,
        "duration_ms": pr_dur,
        "payload": {
            "criteria_count": len(pr_response.criteria),
            "policy_title": pr_response.policy_title,
            "criteria": [_model_to_dict(c) for c in pr_response.criteria],
        },
    })

    lr_result = lr_future.result()
    lr_resp_raw, query_plan, lr_dur, lr_error = lr_result
    if lr_error is None:
        lr_response = lr_resp_raw
        lr_summary = (
            f"retrieved {len(lr_response.citations)} citations from "
            f"{len(query_plan.queries)} queries"
        )
        _log("literature_retriever", lr_summary, lr_dur)
        _emit({
            "event": "agent_completed",
            "agent": "literature_retriever",
            "summary": lr_summary,
            "duration_ms": lr_dur,
            "payload": {
                "citation_count": len(lr_response.citations),
                "citations": [_model_to_dict(c) for c in lr_response.citations],
            },
        })
    else:
        _log("literature_retriever", f"FAILED: {type(lr_error).__name__}: {lr_error}", lr_dur)
        from shared.models import LiteratureResponse  # noqa: E402
        lr_response = LiteratureResponse(citations=[])
        # Failure here is non-fatal — pipeline degrades but continues with no citations.
        _emit({
            "event": "agent_failed",
            "agent": "literature_retriever",
            "summary": f"{type(lr_error).__name__}: {lr_error}",
            "duration_ms": lr_dur,
            "fatal": False,
        })

    # ── 2. Clinical Extractor (needs policy criteria) ────────
    _emit({"event": "agent_started", "agent": "clinical_extractor"})
    t0 = time.time()
    ce_response = extract_evidence(chart, pr_response.criteria)
    dur = int((time.time() - t0) * 1000)
    ce_summary = f"mapped {len(ce_response.evidence_map)} evidence items"
    _log("clinical_extractor", ce_summary, dur)
    _emit({
        "event": "agent_completed",
        "agent": "clinical_extractor",
        "summary": ce_summary,
        "duration_ms": dur,
        "payload": {
            "evidence_count": len(ce_response.evidence_map),
            "patient_summary": ce_response.patient_summary,
            "evidence_map": [_model_to_dict(e) for e in ce_response.evidence_map],
        },
    })

    # ── 4. Letter Drafter ────────────────────────────────────
    _emit({"event": "agent_started", "agent": "letter_drafter"})
    t0 = time.time()
    denial_reason = denial_letter.get("denial_reason_text", "")
    ld_response = draft_letter(
        criteria=pr_response.criteria,
        evidence_map=ce_response.evidence_map,
        citations=lr_response.citations,
        denial_reason=denial_reason,
        patient_summary=ce_response.patient_summary,
    )
    dur = int((time.time() - t0) * 1000)
    ld_summary = (
        f"drafted {len(ld_response.sections)} sections, {len(ld_response.claims)} claims"
    )
    _log("letter_drafter", ld_summary, dur)
    _emit({
        "event": "agent_completed",
        "agent": "letter_drafter",
        "summary": ld_summary,
        "duration_ms": dur,
        "payload": {
            "section_count": len(ld_response.sections),
            "claim_count": len(ld_response.claims),
            "full_letter": ld_response.full_letter,
            "sections": [_model_to_dict(s) for s in ld_response.sections],
            "claims": [_model_to_dict(c) for c in ld_response.claims],
        },
    })

    # ── 5. Verifier ──────────────────────────────────────────
    _emit({"event": "agent_started", "agent": "verifier"})
    t0 = time.time()
    vr_response = verify_letter(ld_response, pr_response, ce_response, lr_response)
    dur = int((time.time() - t0) * 1000)
    vr_summary = f"{vr_response.ungrounded_count} ungrounded, ship={vr_response.all_grounded}"
    _log("verifier", vr_summary, dur)
    _emit({
        "event": "agent_completed",
        "agent": "verifier",
        "summary": vr_summary,
        "duration_ms": dur,
        "payload": {
            "all_grounded": vr_response.all_grounded,
            "ungrounded_count": vr_response.ungrounded_count,
            "verdicts": [_model_to_dict(v) for v in vr_response.verdicts],
        },
    })
    _emit({
        "event": "verifier_complete",
        "verified": vr_response.all_grounded,
        "ungrounded_count": vr_response.ungrounded_count,
        "verdicts": [_model_to_dict(v) for v in vr_response.verdicts],
    })

    total_dur = int((time.time() - total_start) * 1000)
    _log("orchestrator", f"pipeline complete ({total_dur}ms total)")

    response = AppealResponse(
        sections=ld_response.sections,
        full_letter=ld_response.full_letter,
        verified=vr_response.all_grounded,
        verdicts=vr_response.verdicts,
        audit_trail=audit_trail,
    )
    _emit({
        "event": "pipeline_complete",
        "verified": vr_response.all_grounded,
        "ungrounded_count": vr_response.ungrounded_count,
        "duration_ms": total_dur,
    })
    return response


# ═══════════════════════════════════════════════════════════════
#  uAgents wiring
# ═══════════════════════════════════════════════════════════════

agent = Agent(
    name="orchestrator",
    seed=os.environ.get("AGENT_SEED_ORCHESTRATOR", "orchestrator-dev-seed"),
)


@agent.on_message(model=AppealRequest)
async def handle_appeal(
    ctx: Context, sender: str, msg: AppealRequest
) -> None:
    """Handle an incoming AppealRequest."""
    ctx.logger.info("Orchestrator: starting appeal pipeline")

    chart = json.loads(msg.patient_chart)
    denial = json.loads(msg.denial_letter) if msg.denial_letter.strip().startswith("{") else {"denial_reason_text": msg.denial_letter}
    policy_text = fetch_policy_text(msg.policy_document)

    # Extract treatment from denial if available
    treatment = denial.get("treatment_requested", {}).get("name", "semaglutide (Ozempic)")
    payer = denial.get("payer", "Unknown Payer")

    response = run_pipeline(chart, denial, treatment, policy_text, payer)

    ctx.logger.info(
        f"Orchestrator: pipeline complete, verified={response.verified}, "
        f"{len(response.verdicts)} verdicts"
    )
    await ctx.send(sender, response)


# ── ASI:One chat protocol ────────────────────────────────────
# TODO: Parse chat messages as orchestrator requests. For now, stub
# handler returns a message directing users to use the structured API.
try:
    from shared.chat_protocol import register_chat_protocol  # noqa: E402

    async def _chat_handler(ctx: Context, sender: str, text: str) -> str:
        """Handle ASI:One chat messages.

        TODO: Parse JSON from chat text and dispatch to run_pipeline().
        For now, return a helpful message about the structured API.
        """
        return (
            "Greenlight Appeal Pipeline is online. "
            "Send a structured AppealRequest message to use the full pipeline. "
            "Chat-based orchestration coming soon."
        )

    register_chat_protocol(agent, _chat_handler)
except ImportError:
    pass  # chat protocol not available — skip


# ═══════════════════════════════════════════════════════════════
#  Smoke test — end-to-end from raw inputs
# ═══════════════════════════════════════════════════════════════

if __name__ == "__main__":
    from dotenv import load_dotenv

    load_dotenv()

    if "ANTHROPIC_API_KEY" not in os.environ:
        print("ERROR: ANTHROPIC_API_KEY not set. Export it or add to .env")
        sys.exit(1)

    repo_root = Path(__file__).resolve().parent.parent

    # Load raw inputs (NOT fixtures — actual end-to-end run)
    chart_path = repo_root / "data" / "synthetic_charts" / "flagship_t2dm.json"
    denial_path = repo_root / "data" / "denial_letters" / "flagship_denial.json"
    policy_path = repo_root / "data" / "policies" / "aetna_glp1_medicaid.md"

    for p in [chart_path, denial_path, policy_path]:
        if not p.exists():
            print(f"ERROR: input not found at {p}")
            sys.exit(1)

    chart = json.loads(chart_path.read_text(encoding="utf-8"))
    denial = json.loads(denial_path.read_text(encoding="utf-8"))
    policy_text = policy_path.read_text(encoding="utf-8")

    treatment = denial.get("treatment_requested", {}).get("name", "semaglutide (Ozempic)")
    payer = denial.get("payer", "Unknown Payer")

    print("Orchestrator — end-to-end smoke test")
    print("=" * 60)
    print(f"  Chart:     {chart_path.name} ({chart['patient']['name']})")
    print(f"  Denial:    {denial['payer']} — {denial['denial_reference_number']}")
    print(f"  Policy:    {policy_path.name}")
    print(f"  Treatment: {treatment}")
    print()

    response = run_pipeline(chart, denial, treatment, policy_text, payer)

    # ── Trace ────────────────────────────────────────────────
    print("EXECUTION TRACE:")
    print("-" * 60)
    for entry in response.audit_trail:
        print(f"  {entry}")
    print()

    # ── Ship decision ────────────────────────────────────────
    ungrounded = sum(1 for v in response.verdicts if not v.grounded)
    print(f"SHIP DECISION: {'APPROVE' if response.verified else 'BLOCK'}")
    print(f"  verified: {response.verified}")
    print(f"  ungrounded: {ungrounded}/{len(response.verdicts)}")
    print()

    # ── Letter preview ───────────────────────────────────────
    print("LETTER PREVIEW (first 500 chars):")
    print("-" * 60)
    print(response.full_letter[:500])
    print("...")
    print()

    # ── Verdict summary ──────────────────────────────────────
    print("VERDICT SUMMARY:")
    print("-" * 60)
    for v in response.verdicts:
        status = "GROUNDED" if v.grounded else "UNGROUNDED"
        sev = f" [{v.severity}]" if v.severity else ""
        print(f"  [{v.claim_id}] {status}{sev} — {v.rationale[:80]}")
