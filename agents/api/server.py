"""FastAPI bridge between the Next.js UI and the agent pipeline.

Run locally:
    source venv/bin/activate
    uvicorn agents.api.server:app --reload --port 8000

Endpoints:
    POST   /api/cases              kick off a pipeline run, returns {case_id}
    GET    /api/cases              list cases for the dashboard queue
    GET    /api/cases/{id}         full case state + audit log
    GET    /api/cases/{id}/letter  letter + claims + source_registry for citation hovers
    GET    /api/cases/{id}/stream  Server-Sent Events stream of agent progress
    GET    /api/stats              aggregate stats (hours saved counter)
    GET    /api/health             liveness check

The orchestrator is invoked through its existing public surface
(`run_pipeline()`) — we pass an `event_callback` that fans out each
lifecycle event to (a) the asyncio.Queue feeding the SSE generator,
(b) MongoDB's audit_log collection, and (c) an in-memory log used
to replay events to late SSE consumers.

DO NOT replace or weaken the verifier here. When `all_grounded` is
False the case row is marked ``blocked_by_verifier`` and the API
keeps the letter accessible only as a draft preview — never as a
ready-to-ship payload.
"""

from __future__ import annotations

import asyncio
import json
import os
import sys
import threading
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, AsyncIterator, Callable, Optional
from uuid import uuid4

import certifi
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from pymongo import MongoClient
from pymongo.collection import Collection

# ── Repo-local imports ─────────────────────────────────────────
REPO_ROOT = Path(__file__).resolve().parent.parent.parent
AGENTS_DIR = REPO_ROOT / "agents"
DATA_DIR = REPO_ROOT / "data"
if str(AGENTS_DIR) not in sys.path:
    sys.path.insert(0, str(AGENTS_DIR))

from orchestrator import run_pipeline  # noqa: E402

# ─────────────────────────────────────────────────────────────
# Config
# ─────────────────────────────────────────────────────────────

load_dotenv()

DB_NAME = "greenlight"
CASES_COLL = "cases"
AUDIT_COLL = "audit_log"

# How many minutes of clinician time each completed appeal is worth.
# Surfaced on the dashboard hours-saved widget.
HOURS_SAVED_PER_CASE_MIN = int(os.environ.get("HOURS_SAVED_PER_CASE_MIN", "150"))

# ─────────────────────────────────────────────────────────────
# Mongo (lazy singleton)
# ─────────────────────────────────────────────────────────────

_mongo_client: Optional[MongoClient] = None


def _mongo() -> MongoClient:
    global _mongo_client
    if _mongo_client is None:
        uri = os.environ["MONGODB_URI"]
        _mongo_client = MongoClient(uri, tlsCAFile=certifi.where())
    return _mongo_client


def _cases_coll() -> Collection:
    return _mongo()[DB_NAME][CASES_COLL]


def _audit_coll() -> Collection:
    return _mongo()[DB_NAME][AUDIT_COLL]


# ─────────────────────────────────────────────────────────────
# In-memory pub/sub for SSE
# ─────────────────────────────────────────────────────────────
#
# Each in-flight case has a list of consumer queues — one per active
# SSE connection. The pipeline callback fans out every event to (a) the
# canonical _event_log, and (b) every registered consumer queue.
#
# A new SSE consumer atomically (under _case_locks) snapshots the
# event_log and registers its own fresh queue. The snapshot is yielded
# first as history; the queue receives only events that arrive AFTER
# registration. This eliminates the duplicate-event race we'd hit if
# a consumer connected mid-pipeline.

_consumers: dict[str, list[asyncio.Queue[Optional[dict[str, Any]]]]] = {}
_event_log: dict[str, list[dict[str, Any]]] = {}
_completed: set[str] = set()
_case_locks: dict[str, threading.Lock] = {}


def _case_lock(case_id: str) -> threading.Lock:
    """Lazily create a per-case lock used to serialise event publishing
    against new SSE consumer registration."""
    lock = _case_locks.get(case_id)
    if lock is None:
        lock = threading.Lock()
        _case_locks[case_id] = lock
    return lock


# ─────────────────────────────────────────────────────────────
# Lifespan
# ─────────────────────────────────────────────────────────────


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    # Warm Mongo connection so the first request isn't slow.
    try:
        _mongo().admin.command("ping")
    except Exception as e:  # noqa: BLE001
        print(f"WARN: Mongo ping failed at startup: {e}", file=sys.stderr)
    yield
    if _mongo_client is not None:
        _mongo_client.close()


# ─────────────────────────────────────────────────────────────
# App
# ─────────────────────────────────────────────────────────────

app = FastAPI(
    title="Greenlight orchestrator API",
    description="REST + SSE bridge between the Next.js UI and the agent pipeline.",
    lifespan=lifespan,
)

# Open CORS for local dev — tighten with GREENLIGHT_ALLOWED_ORIGINS in prod.
allowed = os.environ.get("GREENLIGHT_ALLOWED_ORIGINS", "*")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[allowed] if allowed != "*" else ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ─────────────────────────────────────────────────────────────
# Request models
# ─────────────────────────────────────────────────────────────


class CaseCreateBody(BaseModel):
    chart: dict
    denial: dict
    policy_text: str
    treatment: Optional[str] = None
    payer: Optional[str] = None


# ─────────────────────────────────────────────────────────────
# Pipeline runner
# ─────────────────────────────────────────────────────────────


def _build_source_registry(
    criteria: list[dict],
    evidence_map: list[dict],
    citations: list[dict],
) -> dict[str, dict[str, Any]]:
    """Flatten all spans + citations into one lookup keyed by ID.

    The Letter Drafter's [N] markers resolve to claim.source_ids, which
    in turn resolve here. Every entry is shaped:

        { kind: "policy"|"chart"|"literature", ...span_or_citation_fields }
    """
    registry: dict[str, dict[str, Any]] = {}
    for c in criteria:
        sp = c.get("source_span") or {}
        sid = sp.get("span_id")
        if sid:
            registry[sid] = {"kind": "policy", **sp}
    for e in evidence_map:
        sp = e.get("chart_span") or {}
        sid = sp.get("span_id")
        if sid:
            registry[sid] = {"kind": "chart", **sp, "criterion_id": e.get("criterion_id")}
    for cit in citations:
        cid = cit.get("citation_id")
        if cid:
            registry[cid] = {"kind": "literature", **cit}
    return registry


def _run_pipeline_sync(
    case_id: str,
    body: CaseCreateBody,
    loop: asyncio.AbstractEventLoop,
) -> None:
    """Run the orchestrator in this worker thread.

    Each event is fanned out to:
      1. The SSE asyncio.Queue (cross-thread via run_coroutine_threadsafe).
      2. MongoDB's audit_log collection.
      3. The in-memory _event_log so late SSE consumers can catch up.

    Captures structured agent payloads into a local `state` dict so the
    final case row gets the source_registry needed for citation hovers.
    """
    lock = _case_lock(case_id)

    # Collected per-agent data — used to assemble the final case row.
    state: dict[str, Any] = {
        "criteria": [],
        "evidence_map": [],
        "citations": [],
        "claims": [],
        "verdicts": [],
        "letter": None,
        "sections": [],
    }

    def _broadcast(event: Optional[dict[str, Any]]) -> None:
        """Push an event (or None close-sentinel) to every active SSE consumer.

        Held under the per-case lock so that snapshot + register in
        ``stream_case`` can't race with us. The lock is held briefly:
        ``run_coroutine_threadsafe`` returns immediately.
        """
        with lock:
            for q in _consumers.get(case_id, []):
                try:
                    asyncio.run_coroutine_threadsafe(q.put(event), loop)
                except Exception:  # noqa: BLE001
                    pass

    def callback(event: dict[str, Any]) -> None:
        # Append to the canonical log + broadcast to consumers, both
        # under the same lock as registration.
        with lock:
            _event_log[case_id].append(event)
            for q in _consumers.get(case_id, []):
                try:
                    asyncio.run_coroutine_threadsafe(q.put(event), loop)
                except Exception:  # noqa: BLE001
                    pass

        # Tap into agent_completed events to pull structured data out.
        if event.get("event") == "agent_completed":
            agent = event.get("agent")
            payload = event.get("payload") or {}
            if agent == "policy_reader":
                state["criteria"] = payload.get("criteria", [])
            elif agent == "literature_retriever":
                state["citations"] = payload.get("citations", [])
            elif agent == "clinical_extractor":
                state["evidence_map"] = payload.get("evidence_map", [])
            elif agent == "letter_drafter":
                state["letter"] = payload.get("full_letter")
                state["claims"] = payload.get("claims", [])
                state["sections"] = payload.get("sections", [])
            elif agent == "verifier":
                state["verdicts"] = payload.get("verdicts", [])

        # Persist to audit_log (outside the broadcast lock so a slow Mongo
        # write doesn't stall consumers).
        try:
            _audit_coll().insert_one({
                "case_id": case_id,
                "event": event.get("event"),
                "agent": event.get("agent"),
                "summary": event.get("summary"),
                "duration_ms": event.get("duration_ms"),
                "elapsed_ms": event.get("elapsed_ms"),
                "payload": event.get("payload"),
                "ts": datetime.now(timezone.utc),
            })
        except Exception as e:  # noqa: BLE001
            print(f"WARN: audit_log insert failed: {e}", file=sys.stderr)

    # Resolve treatment + payer from body or denial.
    body_dict = body.model_dump()
    chart = body_dict["chart"]
    denial = body_dict["denial"]
    policy_text = body_dict["policy_text"]
    treatment = (
        body_dict.get("treatment")
        or denial.get("treatment_requested", {}).get("name")
        or "semaglutide (Ozempic)"
    )
    payer = body_dict.get("payer") or denial.get("payer") or "Unknown Payer"

    try:
        response = run_pipeline(
            chart, denial, treatment, policy_text, payer,
            event_callback=callback,
        )

        source_registry = _build_source_registry(
            state["criteria"], state["evidence_map"], state["citations"],
        )

        ungrounded = sum(1 for v in response.verdicts if not v.grounded)
        final_status = "verified" if response.verified else "blocked_by_verifier"

        _cases_coll().update_one(
            {"_id": case_id},
            {"$set": {
                "status": final_status,
                "verified": response.verified,
                "ungrounded_count": ungrounded,
                "letter": response.full_letter,
                "sections": [json.loads(s.json()) for s in response.sections],
                "claims": state["claims"],
                "verdicts": [json.loads(v.json()) for v in response.verdicts],
                "source_registry": source_registry,
                # Full pipeline outputs preserved so re-verify and per-claim
                # apply-fix can rebuild the verifier's source index without
                # re-running the upstream agents.
                "criteria": state["criteria"],
                "evidence_map": state["evidence_map"],
                "citations": state["citations"],
                "audit_trail": response.audit_trail,
                "updated_at": datetime.now(timezone.utc),
            }},
        )

        # ── Auto-apply phase ──────────────────────────────────────
        # If the verifier blocked and any of its rejections shipped a
        # suggested_fix, run the same iteration loop the user could click
        # manually — but do it inline so the case settles into its final
        # state before the SSE stream closes. Each pass emits a structured
        # event so the audit log and reasoning trace show the convergence.
        if not response.verified:
            fixable_initial = [
                v for v in response.verdicts
                if not v.grounded and v.suggested_fix
            ]
            if fixable_initial:
                callback({
                    "event": "auto_fix_started",
                    "agent": "verifier",
                    "summary": (
                        f"auto-applying {len(fixable_initial)} suggested "
                        f"fix{'es' if len(fixable_initial) != 1 else ''} "
                        f"(max {_DEFAULT_MAX_FIX_ITERATIONS} iterations)"
                    ),
                    "payload": {"fixable_count": len(fixable_initial)},
                })

                def _emit_iter(entry: dict[str, Any]) -> None:
                    callback({
                        "event": "auto_fix_iteration",
                        "agent": "verifier",
                        "summary": (
                            f"pass {entry['iteration']}: applied "
                            f"{len(entry['applied'])}, unmatched "
                            f"{len(entry['unmatched'])}, ungrounded after → "
                            f"{entry['ungrounded_after']}"
                        ),
                        "payload": entry,
                    })

                try:
                    auto_result = _run_apply_all_fixes_loop(
                        case_id,
                        max_iterations=_DEFAULT_MAX_FIX_ITERATIONS,
                        on_iteration=_emit_iter,
                    )
                except Exception as fix_err:  # noqa: BLE001
                    callback({
                        "event": "auto_fix_failed",
                        "agent": "verifier",
                        "summary": f"{type(fix_err).__name__}: {fix_err}",
                    })
                else:
                    if auto_result is not None:
                        callback({
                            "event": "auto_fix_complete",
                            "agent": "verifier",
                            "summary": (
                                f"auto-fix {'cleared all claims' if auto_result['verified'] else 'left ' + str(auto_result['ungrounded_count']) + ' ungrounded'} "
                                f"after {auto_result['iterations_run']} pass{'es' if auto_result['iterations_run'] != 1 else ''} "
                                f"({len(auto_result['applied'])} applied, {len(auto_result['unmatched'])} unmatched)"
                            ),
                            "payload": {
                                "verified": auto_result["verified"],
                                "ungrounded_count": auto_result["ungrounded_count"],
                                "applied": auto_result["applied"],
                                "unmatched": auto_result["unmatched"],
                                "iterations_run": auto_result["iterations_run"],
                                "iteration_log": auto_result["iteration_log"],
                            },
                        })

    except Exception as e:  # noqa: BLE001
        # Surface failure to client + persist.
        err = f"{type(e).__name__}: {e}"
        _broadcast({"event": "pipeline_failed", "error": err})
        try:
            _cases_coll().update_one(
                {"_id": case_id},
                {"$set": {
                    "status": "failed",
                    "error": err,
                    "updated_at": datetime.now(timezone.utc),
                }},
            )
        except Exception:  # noqa: BLE001
            pass
    finally:
        _completed.add(case_id)
        _broadcast(None)  # SSE close sentinel — fans out to every consumer


# ─────────────────────────────────────────────────────────────
# Endpoints
# ─────────────────────────────────────────────────────────────


@app.get("/api/health")
def health() -> dict:
    return {"ok": True, "ts": datetime.now(timezone.utc).isoformat()}


@app.post("/api/cases")
async def create_case(body: CaseCreateBody) -> dict:
    case_id = uuid4().hex
    now = datetime.now(timezone.utc)

    treatment_resolved = (
        body.treatment
        or body.denial.get("treatment_requested", {}).get("name")
        or "semaglutide (Ozempic)"
    )
    payer_resolved = body.payer or body.denial.get("payer") or "Unknown Payer"
    patient_name = body.chart.get("patient", {}).get("name")
    problem_list = body.chart.get("problem_list") or []
    diagnosis = problem_list[0].get("description") if problem_list else None

    _cases_coll().insert_one({
        "_id": case_id,
        "status": "running",
        "payload": body.model_dump(),
        "treatment": treatment_resolved,
        "payer": payer_resolved,
        "patient_name": patient_name,
        "diagnosis": diagnosis,
        "created_at": now,
        "updated_at": now,
    })

    # Initialise per-case structures BEFORE spawning the worker so the
    # callback can rely on them being present.
    _consumers[case_id] = []
    _event_log[case_id] = []
    _case_lock(case_id)  # warm-create the lock

    loop = asyncio.get_running_loop()
    asyncio.create_task(asyncio.to_thread(_run_pipeline_sync, case_id, body, loop))

    return {"case_id": case_id, "status": "running"}


@app.get("/api/cases")
def list_cases(status: Optional[str] = None, payer: Optional[str] = None) -> dict:
    query: dict[str, Any] = {}
    if status:
        query["status"] = status
    if payer:
        query["payer"] = payer

    docs = list(_cases_coll().find(query).sort("created_at", -1).limit(100))
    out: list[dict] = []
    for d in docs:
        out.append({
            "case_id": d["_id"],
            "status": d.get("status"),
            "verified": d.get("verified"),
            "patient_name": d.get("patient_name"),
            "diagnosis": d.get("diagnosis"),
            "treatment": d.get("treatment"),
            "payer": d.get("payer"),
            "ungrounded_count": d.get("ungrounded_count"),
            "created_at": d["created_at"].isoformat() if isinstance(d.get("created_at"), datetime) else d.get("created_at"),
            "updated_at": d["updated_at"].isoformat() if isinstance(d.get("updated_at"), datetime) else d.get("updated_at"),
        })
    return {"cases": out}


@app.get("/api/cases/{case_id}")
def get_case(case_id: str) -> dict:
    doc = _cases_coll().find_one({"_id": case_id})
    if not doc:
        raise HTTPException(status_code=404, detail="case not found")

    audit = list(_audit_coll().find({"case_id": case_id}).sort("ts", 1))
    audit_out: list[dict] = []
    for a in audit:
        a.pop("_id", None)
        if isinstance(a.get("ts"), datetime):
            a["ts"] = a["ts"].isoformat()
        audit_out.append(a)

    out = {
        "case_id": doc["_id"],
        "status": doc.get("status"),
        "verified": doc.get("verified"),
        "ungrounded_count": doc.get("ungrounded_count"),
        "patient_name": doc.get("patient_name"),
        "diagnosis": doc.get("diagnosis"),
        "treatment": doc.get("treatment"),
        "payer": doc.get("payer"),
        "letter": doc.get("letter"),
        "sections": doc.get("sections") or [],
        "claims": doc.get("claims") or [],
        "verdicts": doc.get("verdicts") or [],
        "source_registry": doc.get("source_registry") or {},
        "audit_trail": doc.get("audit_trail") or [],
        "audit_log": audit_out,
        "error": doc.get("error"),
        "payload": doc.get("payload"),
        "created_at": doc["created_at"].isoformat() if isinstance(doc.get("created_at"), datetime) else doc.get("created_at"),
        "updated_at": doc["updated_at"].isoformat() if isinstance(doc.get("updated_at"), datetime) else doc.get("updated_at"),
    }
    return out


class LetterUpdateBody(BaseModel):
    letter: str


@app.patch("/api/cases/{case_id}/letter")
def update_case_letter(case_id: str, body: LetterUpdateBody) -> dict:
    """Persist a manually-edited letter onto a live case.

    The verifier verdicts are NOT re-run automatically; the case retains
    its previous verdict status until a re-run via /rerun is triggered.
    """
    res = _cases_coll().update_one(
        {"_id": case_id},
        {"$set": {
            "letter": body.letter,
            "updated_at": datetime.now(timezone.utc),
        }},
    )
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="case not found")
    return {"ok": True}


def _reverify_case(case_id: str) -> dict:
    """Re-run ONLY the verifier against the case's currently-stored letter.

    Reconstructs minimal Pydantic objects from the persisted criteria,
    evidence_map, and citations so verify_letter() runs over real source
    data (not just the flattened source_registry).

    Returns the new {verdicts, ungrounded_count, verified, status} dict
    and updates Mongo in-place.
    """
    from shared.models import (  # noqa: WPS433
        Citation,
        CoverageCriterion,
        EvidenceItem,
        FactualClaim,
        LetterDraftResponse,
        LiteratureResponse,
        PolicyReaderResponse,
        SourceSpan,
    )
    from verifier import verify_letter  # noqa: WPS433

    doc = _cases_coll().find_one({"_id": case_id})
    if not doc:
        raise HTTPException(status_code=404, detail="case not found")
    if not doc.get("letter"):
        raise HTTPException(
            status_code=400,
            detail="case has no letter to re-verify yet",
        )

    criteria_raw = doc.get("criteria") or []
    evidence_raw = doc.get("evidence_map") or []
    citations_raw = doc.get("citations") or []
    if not (criteria_raw and evidence_raw):
        raise HTTPException(
            status_code=400,
            detail=(
                "case is missing persisted pipeline state; re-run the full "
                "pipeline once before using re-verify (older cases predate "
                "the criteria/evidence_map persistence)."
            ),
        )

    policy = PolicyReaderResponse(
        criteria=[CoverageCriterion(**c) for c in criteria_raw],
        policy_title=doc.get("policy_title", "(stored)"),
    )
    evidence = ClinicalExtractorResponseShim(
        evidence_map=[EvidenceItem(**e) for e in evidence_raw],
    )
    citations = LiteratureResponse(
        citations=[Citation(**c) for c in citations_raw],
    )
    claims = [FactualClaim(**c) for c in doc.get("claims") or []]
    letter = LetterDraftResponse(
        sections=[],
        full_letter=doc["letter"],
        claims=claims,
    )

    response = verify_letter(letter, policy, evidence, citations)
    ungrounded = sum(1 for v in response.verdicts if not v.grounded)
    final_status = "verified" if response.all_grounded else "blocked_by_verifier"

    _cases_coll().update_one(
        {"_id": case_id},
        {"$set": {
            "status": final_status,
            "verified": response.all_grounded,
            "ungrounded_count": ungrounded,
            "verdicts": [json.loads(v.json()) for v in response.verdicts],
            "updated_at": datetime.now(timezone.utc),
        }},
    )

    # Audit-log the re-verification so the case page's audit tab shows it.
    try:
        _audit_coll().insert_one({
            "case_id": case_id,
            "event": "verifier_complete",
            "agent": "verifier",
            "summary": (
                f"Re-verified after edit · {ungrounded} ungrounded "
                f"· ship={response.all_grounded}"
            ),
            "duration_ms": None,
            "elapsed_ms": None,
            "payload": None,
            "ts": datetime.now(timezone.utc),
        })
    except Exception:  # noqa: BLE001
        pass

    return {
        "verdicts": [json.loads(v.json()) for v in response.verdicts],
        "ungrounded_count": ungrounded,
        "verified": response.all_grounded,
        "status": final_status,
    }


def _apply_fix_to_letter(
    letter: str,
    claims: list[dict],
    claim_id: str,
    new_text: str,
) -> tuple[str, list[dict], bool]:
    """Replace one claim's sentence in the letter and the claims list.

    Tolerates whitespace differences between the canonical claim_text and
    the wrapped letter body — the drafter introduces line breaks mid-claim
    that would otherwise cause a verbatim ``in`` check to silently fail.
    Preserves any trailing [N] markers attached to the matched span.

    Returns (new_letter, new_claims, replaced) — the third value tells the
    caller whether the letter body actually changed.
    """
    import re

    target = next((c for c in claims if c.get("claim_id") == claim_id), None)
    if not target:
        raise HTTPException(status_code=404, detail=f"claim {claim_id} not found")

    original = target["claim_text"]
    new_letter = letter
    replaced = False

    # 1. Try the cheap exact match first.
    if original in letter:
        trail_m = re.search(r"((?:\s*\[\d+\])+)\s*$", original)
        trailing = trail_m.group(1) if trail_m else ""
        new_letter = letter.replace(original, new_text + trailing, 1)
        replaced = True
    else:
        # 2. Fall back to a whitespace-tolerant search. The drafter wraps
        #    lines, so a claim like "diagnosed on 2022-03-15 [5]" can
        #    appear as "diagnosed on\n2022-03-15 [5]" in the letter body.
        tokens = original.split()
        if tokens:
            pattern_str = r"\s+".join(re.escape(t) for t in tokens)
            m = re.search(pattern_str, letter)
            if m:
                start, end = m.span()
                matched = letter[start:end]
                trail_m = re.search(r"((?:\s*\[\d+\])+)\s*$", matched)
                trailing = trail_m.group(1) if trail_m else ""
                new_letter = letter[:start] + new_text + trailing + letter[end:]
                replaced = True

    new_claims = [
        {**c, "claim_text": new_text} if c.get("claim_id") == claim_id else c
        for c in claims
    ]
    return new_letter, new_claims, replaced


class ApplyFixBody(BaseModel):
    claim_id: str
    replacement: Optional[str] = None  # override the verifier's stored suggestion


def _apply_one_fix_in_place(
    letter: str,
    claims: list[dict],
    claim_id: str,
    new_text: str,
) -> tuple[str, list[dict], bool]:
    """Apply one fix and only mutate claims[] if the letter actually changed.

    The drafter's wrapped output sometimes makes a verbatim ``in`` lookup miss
    even with the regex fallback. When that happens we MUST NOT update the
    claim text — otherwise the verifier later ratifies a sentence the letter
    still doesn't contain, and a "grounded" verdict ships an ungrounded line.
    """
    new_letter, candidate_claims, replaced = _apply_fix_to_letter(
        letter, claims, claim_id, new_text,
    )
    if not replaced:
        return letter, claims, False
    return new_letter, candidate_claims, True


@app.post("/api/cases/{case_id}/apply-fix")
def apply_fix(case_id: str, body: ApplyFixBody) -> dict:
    """Apply the verifier's suggested fix for one ungrounded claim, then re-verify."""
    doc = _cases_coll().find_one({"_id": case_id})
    if not doc:
        raise HTTPException(status_code=404, detail="case not found")

    verdicts = doc.get("verdicts") or []
    verdict = next((v for v in verdicts if v.get("claim_id") == body.claim_id), None)
    if not verdict:
        raise HTTPException(status_code=404, detail=f"verdict for {body.claim_id} not found")

    new_text = body.replacement or verdict.get("suggested_fix")
    if not new_text:
        raise HTTPException(
            status_code=400,
            detail="no suggested_fix on this verdict; pass `replacement` explicitly",
        )

    new_letter, new_claims, replaced = _apply_one_fix_in_place(
        doc.get("letter") or "",
        doc.get("claims") or [],
        body.claim_id,
        new_text,
    )
    if not replaced:
        # The letter body never contained the original claim text in any
        # whitespace-tolerant form — refuse to touch the case rather than
        # silently desynchronise claims[] from the letter.
        raise HTTPException(
            status_code=409,
            detail=(
                f"Could not locate claim {body.claim_id}'s original text in "
                "the letter — the letter may have been hand-edited since the "
                "last verifier run. Edit the sentence manually then click "
                "Re-verify."
            ),
        )
    _cases_coll().update_one(
        {"_id": case_id},
        {"$set": {
            "letter": new_letter,
            "claims": new_claims,
            "updated_at": datetime.now(timezone.utc),
        }},
    )

    out = _reverify_case(case_id)
    out["applied"] = [body.claim_id]
    out["unmatched"] = []
    return out


# Hard cap: the verifier LLM call is the slow stage (~30s per pass on the
# flagship case). 3 passes covers the empirical convergence we see in the
# demo while keeping wall time under ~2 minutes.
_DEFAULT_MAX_FIX_ITERATIONS = 3


class ApplyAllFixesBody(BaseModel):
    max_iterations: Optional[int] = None  # capped at _DEFAULT_MAX_FIX_ITERATIONS server-side


def _run_apply_all_fixes_loop(
    case_id: str,
    max_iterations: int = _DEFAULT_MAX_FIX_ITERATIONS,
    on_iteration: Optional[Callable[[dict[str, Any]], None]] = None,
) -> Optional[dict]:
    """Pure-Python iteration loop, callable from both the HTTP endpoint and
    the auto-apply phase that fires immediately after the pipeline blocks.

    Returns the final result dict (same shape as the endpoint payload), or
    ``None`` if the case has no ungrounded claims with a ``suggested_fix``
    to begin with — callers that need to surface a 4xx do so themselves.
    """
    doc = _cases_coll().find_one({"_id": case_id})
    if not doc:
        return None

    max_iterations = max(1, min(_DEFAULT_MAX_FIX_ITERATIONS, max_iterations))

    verdicts = doc.get("verdicts") or []
    fixable_now = [
        v for v in verdicts
        if not v.get("grounded") and v.get("suggested_fix")
    ]
    if not fixable_now:
        return None

    letter = doc.get("letter") or ""
    claims = doc.get("claims") or []

    applied_overall: list[str] = []
    unmatched_overall: set[str] = set()
    iteration_log: list[dict[str, Any]] = []

    iterations_run = 0
    final_reverify: dict | None = None

    for iteration in range(1, max_iterations + 1):
        iterations_run = iteration
        applied_this_round: list[str] = []
        unmatched_this_round: list[str] = []

        for v in fixable_now:
            cid = v["claim_id"]
            if cid in unmatched_overall:
                continue  # already known to be un-locatable in the letter
            letter, claims, replaced = _apply_one_fix_in_place(
                letter, claims, cid, v["suggested_fix"],
            )
            if replaced:
                applied_this_round.append(cid)
                applied_overall.append(cid)
            else:
                unmatched_this_round.append(cid)
                unmatched_overall.add(cid)

        if applied_this_round:
            # Persist the rolled-up letter / claims, then reverify against them.
            _cases_coll().update_one(
                {"_id": case_id},
                {"$set": {
                    "letter": letter,
                    "claims": claims,
                    "updated_at": datetime.now(timezone.utc),
                }},
            )
            final_reverify = _reverify_case(case_id)
        else:
            # No progress this round — every remaining ungrounded claim is
            # un-locatable. Stop and either reuse the prior reverify result
            # or run one final pass so the response always reflects the
            # current letter.
            if final_reverify is None:
                final_reverify = _reverify_case(case_id)
            entry = {
                "iteration": iteration,
                "applied": applied_this_round,
                "unmatched": unmatched_this_round,
                "ungrounded_after": final_reverify.get("ungrounded_count", 0),
                "stopped": "no_progress",
            }
            iteration_log.append(entry)
            if on_iteration is not None:
                try:
                    on_iteration(entry)
                except Exception:  # noqa: BLE001
                    pass
            break

        ungrounded_after = final_reverify.get("ungrounded_count", 0)
        entry = {
            "iteration": iteration,
            "applied": applied_this_round,
            "unmatched": unmatched_this_round,
            "ungrounded_after": ungrounded_after,
            "stopped": None,
        }
        iteration_log.append(entry)
        if on_iteration is not None:
            try:
                on_iteration(entry)
            except Exception:  # noqa: BLE001
                pass

        if final_reverify.get("verified"):
            break

        # Refresh fixable list from the freshly-issued verdicts. The
        # verifier regenerates suggested_fix on every pass, so we work
        # from the new payload — including newly-flagged claims.
        fresh_verdicts = final_reverify.get("verdicts") or []
        fixable_now = [
            v for v in fresh_verdicts
            if not v.get("grounded") and v.get("suggested_fix")
            and v.get("claim_id") not in unmatched_overall
        ]
        if not fixable_now:
            break

    if final_reverify is None:  # pragma: no cover — guarded above
        final_reverify = _reverify_case(case_id)

    final_reverify["applied"] = applied_overall
    final_reverify["unmatched"] = sorted(unmatched_overall)
    final_reverify["iterations_run"] = iterations_run
    final_reverify["iteration_log"] = iteration_log
    final_reverify["max_iterations"] = max_iterations
    return final_reverify


@app.post("/api/cases/{case_id}/apply-all-fixes")
def apply_all_fixes(case_id: str, body: Optional[ApplyAllFixesBody] = None) -> dict:
    """Iteratively apply every ungrounded claim's suggested_fix and re-verify.

    Each round:
      1. Read current verdicts.
      2. For every ungrounded claim with a suggested_fix that has not already
         failed text-replacement in this run, replace its sentence in the
         letter and rewrite its claim_text in claims[].
      3. Re-verify against the (now-edited) letter — the verifier regenerates
         suggested_fix from the new claim text, so a partially-resolved claim
         gets a fresh, more conservative attempt next iteration.

    Stops on verified, no progress, or max_iterations.
    """
    if not _cases_coll().find_one({"_id": case_id}):
        raise HTTPException(status_code=404, detail="case not found")

    requested = (body.max_iterations if body else None) or _DEFAULT_MAX_FIX_ITERATIONS
    result = _run_apply_all_fixes_loop(case_id, max_iterations=requested)
    if result is None:
        raise HTTPException(
            status_code=400,
            detail="no ungrounded claims with suggested_fix to apply",
        )
    return result


@app.post("/api/cases/{case_id}/reverify")
def reverify(case_id: str) -> dict:
    """Re-run only the verifier against the current letter (no other agents)."""
    return _reverify_case(case_id)


# Local shim so we don't depend on the orchestrator import path for this
# narrow re-verification flow.
class ClinicalExtractorResponseShim:
    """Minimal stand-in for ClinicalExtractorResponse — verify_letter only
    accesses .evidence_map, so a lightweight wrapper avoids reconstructing
    the patient_summary string we'd otherwise have to round-trip."""

    def __init__(self, evidence_map: list) -> None:
        self.evidence_map = evidence_map


@app.post("/api/cases/{case_id}/rerun")
async def rerun_case(case_id: str) -> dict:
    """Re-run the agent pipeline against an existing case's stored payload.

    Resets per-case in-memory pub/sub state so SSE consumers see a fresh
    run from the start. Persists status=running and clears prior letter
    output so the UI reflects the in-flight state.
    """
    doc = _cases_coll().find_one({"_id": case_id})
    if not doc:
        raise HTTPException(status_code=404, detail="case not found")
    payload = doc.get("payload")
    if not payload:
        raise HTTPException(
            status_code=400,
            detail="case has no stored payload; can only re-run cases created via POST /api/cases",
        )

    body = CaseCreateBody.model_validate(payload)

    # Reset in-memory state so existing SSE consumers don't see a mix of
    # the old run's events and the new run.
    _consumers[case_id] = []
    _event_log[case_id] = []
    _completed.discard(case_id)
    _case_lock(case_id)

    _cases_coll().update_one(
        {"_id": case_id},
        {"$set": {
            "status": "running",
            "letter": None,
            "sections": [],
            "claims": [],
            "verdicts": [],
            "source_registry": {},
            "criteria": [],
            "evidence_map": [],
            "citations": [],
            "ungrounded_count": None,
            "verified": None,
            "error": None,
            "updated_at": datetime.now(timezone.utc),
        }},
    )

    loop = asyncio.get_running_loop()
    asyncio.create_task(asyncio.to_thread(_run_pipeline_sync, case_id, body, loop))

    return {"case_id": case_id, "status": "running"}


@app.get("/api/cases/{case_id}/letter")
def get_case_letter(case_id: str) -> dict:
    doc = _cases_coll().find_one({"_id": case_id})
    if not doc:
        raise HTTPException(status_code=404, detail="case not found")
    return {
        "case_id": case_id,
        "status": doc.get("status"),
        "verified": doc.get("verified"),
        "ungrounded_count": doc.get("ungrounded_count"),
        "letter": doc.get("letter"),
        "claims": doc.get("claims") or [],
        "verdicts": doc.get("verdicts") or [],
        "source_registry": doc.get("source_registry") or {},
    }


@app.get("/api/cases/{case_id}/stream")
async def stream_case(case_id: str, request: Request) -> StreamingResponse:
    """Server-Sent Events stream of pipeline progress.

    Late consumers receive any events the case has already emitted, then
    attach to the live queue. When the pipeline finishes, the SSE stream
    terminates after the final event.
    """

    async def event_gen() -> AsyncIterator[bytes]:
        # Atomically snapshot history + register a fresh per-consumer queue.
        # Without the lock, a callback firing between the snapshot and the
        # register would deliver the same event to both the history replay
        # AND the queue, surfacing as a duplicate on the wire.
        consumer_q: asyncio.Queue[Optional[dict[str, Any]]] = asyncio.Queue()
        lock = _case_lock(case_id)
        with lock:
            history = list(_event_log.get(case_id, []))
            consumers = _consumers.setdefault(case_id, [])
            consumers.append(consumer_q)

        try:
            # Replay history first so a connecting browser sees the full run
            # even if it joined late.
            for ev in history:
                yield f"data: {json.dumps(ev)}\n\n".encode()

            if case_id in _completed:
                # Pipeline already finished before we attached. Nothing else coming.
                return

            while True:
                if await request.is_disconnected():
                    return
                try:
                    event = await asyncio.wait_for(consumer_q.get(), timeout=20.0)
                except asyncio.TimeoutError:
                    # Heartbeat — keeps proxies + browsers from closing the stream.
                    yield b": keepalive\n\n"
                    continue
                if event is None:
                    return
                yield f"data: {json.dumps(event)}\n\n".encode()
        finally:
            # De-register so the runner doesn't try to push to a dead queue.
            with lock:
                if consumer_q in consumers:
                    consumers.remove(consumer_q)

    return StreamingResponse(
        event_gen(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",  # disable buffering on nginx-style proxies
        },
    )


@app.get("/api/stats")
def stats() -> dict:
    """Aggregate stats for the dashboard hours-saved counter."""
    completed_query = {"status": {"$in": ["verified", "approved", "sent"]}}
    completed = _cases_coll().count_documents(completed_query)
    total = _cases_coll().count_documents({})
    blocked = _cases_coll().count_documents({"status": "blocked_by_verifier"})
    minutes_saved = completed * HOURS_SAVED_PER_CASE_MIN
    return {
        "completed_cases": completed,
        "blocked_cases": blocked,
        "total_cases": total,
        "hours_saved": round(minutes_saved / 60, 1),
        "minutes_per_case": HOURS_SAVED_PER_CASE_MIN,
    }


# ─────────────────────────────────────────────────────────────
# Convenience: load flagship inputs from disk
# ─────────────────────────────────────────────────────────────


@app.get("/api/flagship-payload")
def flagship_payload() -> dict:
    """Return a ready-to-POST CaseCreateBody for the flagship demo case.

    The Next.js intake form's "Run flagship example" button hits this.
    """
    chart_path = DATA_DIR / "synthetic_charts" / "flagship_t2dm.json"
    denial_path = DATA_DIR / "denial_letters" / "flagship_denial.json"
    policy_path = DATA_DIR / "policies" / "aetna_glp1_medicaid.md"

    for p in (chart_path, denial_path, policy_path):
        if not p.exists():
            raise HTTPException(status_code=500, detail=f"flagship fixture missing: {p}")

    chart = json.loads(chart_path.read_text(encoding="utf-8"))
    denial = json.loads(denial_path.read_text(encoding="utf-8"))
    policy_text = policy_path.read_text(encoding="utf-8")

    return {
        "chart": chart,
        "denial": denial,
        "policy_text": policy_text,
        "treatment": denial.get("treatment_requested", {}).get("name"),
        "payer": denial.get("payer"),
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("agents.api.server:app", host="0.0.0.0", port=8000, reload=False)
