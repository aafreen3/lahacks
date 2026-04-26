"""Verifier Agent.

Two-stage verification of appeal letter claims:

  Stage 1 (pure code) — Resolution check: every source_id in every claim
  must resolve to a known chart span, policy span, or citation slug from
  the pipeline outputs.  Unresolvable → auto-ungrounded.

  Stage 2 (LLM) — Semantic grounding check: for each resolved claim, the
  LLM checks whether the source content actually supports the specific
  factual content of the claim.  Numerical claims require exact matches;
  qualitative claims allow reasonable paraphrase.

Pure verification logic lives in ``verify_letter()``; the uAgents handler
is a thin wrapper so ``__main__`` can test the real path.
"""

from __future__ import annotations

import json
import os
import sys
from pathlib import Path

from pydantic import BaseModel
from uagents import Agent, Context

# ── repo-local imports ────────────────────────────────────────
_AGENTS_DIR = Path(__file__).resolve().parent
if str(_AGENTS_DIR) not in sys.path:
    sys.path.insert(0, str(_AGENTS_DIR))

from shared.llm import call as llm_call  # noqa: E402
from shared.models import (  # noqa: E402
    Citation,
    ClaimVerdict,
    ClinicalExtractorResponse,
    FactualClaim,
    LetterDraftResponse,
    LiteratureResponse,
    PolicyReaderResponse,
    SourceSpan,
    SourceType,
    VerifierRequest,
    VerifierResponse,
)


# ═══════════════════════════════════════════════════════════════
#  LLM response models (intermediate — pure pydantic)
# ═══════════════════════════════════════════════════════════════

class _VerdictLLM(BaseModel):
    """Per-claim verdict from the LLM."""
    claim_id: str
    grounded: bool
    rationale: str
    severity: str | None = None  # "minor" | "major" | None (when grounded)
    suggested_fix: str | None = None  # rewrite the human can paste in for ungrounded claims


class _VerificationResultLLM(BaseModel):
    """Batch verification output."""
    verdicts: list[_VerdictLLM]


# ═══════════════════════════════════════════════════════════════
#  System prompt for semantic grounding check
# ═══════════════════════════════════════════════════════════════

_SYSTEM_PROMPT = """\
You are an independent fact-checker for medical prior-authorization appeal \
letters.  You are paranoid about hallucinated statistics, fabricated \
guideline language, and unsupported clinical assertions.  Your default \
posture is to REJECT — only confirm grounding when the source text \
genuinely and specifically supports the claim.

For each claim you receive, you also receive the concatenated source texts \
that the claim cites.  Your job is to determine whether those sources \
actually support the specific factual content of the claim.

═══ RULES ═══

NUMERICAL CLAIMS: The exact number (or a number the claim explicitly \
derives from with stated arithmetic) MUST appear verbatim in the source \
text.  Examples:
  - Claim: "1.6% reduction"  Source contains "1.6%"  →  GROUNDED
  - Claim: "1.6% reduction"  Source contains "1.5%"  →  NOT GROUNDED (major)
  - Claim: "HR 0.86"  Source contains "HR 0.86"  →  GROUNDED
  - Claim: "reduced by 14%"  Source contains "HR 0.86"  →  NOT GROUNDED \
unless the source also states "14%" explicitly

QUOTED CLAIMS: If the claim contains text presented as a direct quote \
(in quotation marks), that exact text must appear in the source.  Slight \
paraphrase = minor; fabrication = major.

QUALITATIVE CLAIMS: Allow reasonable paraphrase and clinical inference.  \
"Inadequately controlled" supported by an A1c of 8.7% when the target is \
<7.0% is fine.  "The patient's condition is deteriorating" when the source \
only shows stable values is NOT grounded.

ABSENCE CLAIMS: Claims about what is NOT in the chart (e.g., "no Type 1 \
diabetes diagnosis is present") are grounded if the source text lists \
diagnoses and the claimed-absent item is indeed absent.  The source does \
not need to explicitly state the negative.

POLICY THRESHOLD CLAIMS: Claims comparing a value to a policy threshold \
(e.g., "8.7% exceeds the ≥ 6.5% threshold") require BOTH the value AND \
the threshold to appear in their respective sources (chart and policy).

Do NOT reject for tone, style, or argumentation — only for factual \
grounding.  If a claim contains multiple facts, ALL must be grounded.

For severity on ungrounded claims:
  - "major": fabricated number, non-existent guideline, or factual claim \
with no basis in the source
  - "minor": unsupported descriptor, paraphrase that slightly overreaches, \
or a minor detail not confirmed by the source

For ungrounded claims ONLY, also produce a `suggested_fix` — a concrete \
rewrite of the claim that a human can paste directly into the letter to \
make it grounded.  The rewrite must use ONLY information present in the \
provided source text.  If the source genuinely doesn't support the claim \
at all, the suggested_fix should be a more conservative version of the \
claim that drops the unsupported portion (or the literal word "REMOVE \
this claim" if no defensible version exists).  Keep the rewrite in the \
same voice as the original — first-person clinical, professional.

For grounded claims, leave `suggested_fix` as null.

Output one verdict per claim.  Keep rationale to 1-2 sentences.\
"""


# ═══════════════════════════════════════════════════════════════
#  Source resolution helpers
# ═══════════════════════════════════════════════════════════════

def _build_source_index(
    policy: PolicyReaderResponse,
    evidence: ClinicalExtractorResponse,
    citations: LiteratureResponse,
) -> dict[str, str]:
    """Build a mapping of source_id → source text content.

    Returns a dict where keys are span_ids / citation_ids and values
    are the text content the Verifier LLM will check claims against.
    """
    index: dict[str, str] = {}

    # Policy spans: verbatim policy language
    for crit in policy.criteria:
        span = crit.source_span
        index[span.span_id] = (
            f"[Policy criterion {crit.criterion_id}] {crit.description}\n"
            f"Verbatim: {span.text}"
        )

    # Chart spans: evidence text from patient chart
    for ev in evidence.evidence_map:
        span = ev.chart_span
        index[span.span_id] = (
            f"[Chart evidence for {ev.criterion_id}, met={ev.met}] "
            f"{span.text}\n"
            f"Location: {span.location}\n"
            f"Reasoning: {ev.reasoning}"
        )

    # Citations: title + supporting quote
    for cit in citations.citations:
        index[cit.citation_id] = (
            f"[Citation: {cit.title}]\n"
            f"Reference: {cit.reference}\n"
            f"Supporting quote: {cit.supporting_quote}"
        )

    return index


# ═══════════════════════════════════════════════════════════════
#  Core verification logic
# ═══════════════════════════════════════════════════════════════

def verify_letter(
    letter: LetterDraftResponse,
    policy: PolicyReaderResponse,
    evidence: ClinicalExtractorResponse,
    citations: LiteratureResponse,
) -> VerifierResponse:
    """Verify all claims in the appeal letter against source materials.

    Stage 1: Resolution check (pure code — no LLM).
    Stage 2: Semantic grounding check (single batched LLM call).

    Parameters
    ----------
    letter : LetterDraftResponse
        The draft letter with claims to verify.
    policy : PolicyReaderResponse
        Coverage criteria with policy source spans.
    evidence : ClinicalExtractorResponse
        Per-criterion chart evidence with chart spans.
    citations : LiteratureResponse
        Supporting literature citations.

    Returns
    -------
    VerifierResponse
        Per-claim verdicts, all_grounded flag, and ungrounded_count.
    """
    source_index = _build_source_index(policy, evidence, citations)
    valid_ids = set(source_index.keys())

    # ── Stage 1: Resolution check ────────────────────────────
    resolution_failed: list[ClaimVerdict] = []
    resolved_claims: list[FactualClaim] = []

    for claim in letter.claims:
        unresolved = [sid for sid in claim.source_ids if sid not in valid_ids]
        if unresolved:
            resolution_failed.append(
                ClaimVerdict(
                    claim_id=claim.claim_id,
                    grounded=False,
                    rationale=(
                        f"RESOLUTION_FAILED: source_id(s) not found in "
                        f"pipeline outputs: {unresolved}"
                    ),
                    severity="major",
                    suggested_fix=(
                        "REMOVE this claim — the cited source(s) "
                        f"{unresolved} do not exist in this case's "
                        "extracted spans/citations."
                    ),
                )
            )
        else:
            resolved_claims.append(claim)

    # ── Stage 2: Semantic grounding (single batched LLM call) ─
    llm_verdicts: list[ClaimVerdict] = []

    if resolved_claims:
        # Build the batch input for the LLM
        claim_entries: list[dict] = []
        for claim in resolved_claims:
            source_texts = "\n---\n".join(
                source_index[sid] for sid in claim.source_ids
            )
            claim_entries.append({
                "claim_id": claim.claim_id,
                "claim_text": claim.claim_text,
                "source_text": source_texts,
            })

        user_prompt = (
            "Verify each claim against its source text.  For each claim, "
            "determine whether the source genuinely supports the specific "
            "factual content.\n\n"
            f"CLAIMS TO VERIFY:\n{json.dumps(claim_entries, indent=2)}"
        )

        result: _VerificationResultLLM = llm_call(
            system=_SYSTEM_PROMPT,
            user=user_prompt,
            response_model=_VerificationResultLLM,
            max_tokens=8192,
        )

        # Convert LLM verdicts to shared models
        for v in result.verdicts:
            # Find the first matching source span to attach as matched_span
            matched_span: SourceSpan | None = None
            if v.grounded:
                claim = next(
                    (c for c in resolved_claims if c.claim_id == v.claim_id),
                    None,
                )
                if claim:
                    matched_span = _find_matched_span(
                        claim.source_ids, policy, evidence, citations
                    )

            llm_verdicts.append(
                ClaimVerdict(
                    claim_id=v.claim_id,
                    grounded=v.grounded,
                    rationale=v.rationale,
                    severity=v.severity if not v.grounded else None,
                    matched_span=matched_span,
                    suggested_fix=v.suggested_fix if not v.grounded else None,
                )
            )

    # ── Combine results ──────────────────────────────────────
    all_verdicts = resolution_failed + llm_verdicts
    # Sort by claim_id to maintain stable ordering
    all_verdicts.sort(key=lambda v: v.claim_id)

    ungrounded_count = sum(1 for v in all_verdicts if not v.grounded)

    return VerifierResponse(
        verdicts=all_verdicts,
        all_grounded=(ungrounded_count == 0),
        ungrounded_count=ungrounded_count,
    )


def _find_matched_span(
    source_ids: list[str],
    policy: PolicyReaderResponse,
    evidence: ClinicalExtractorResponse,
    citations: LiteratureResponse,
) -> SourceSpan | None:
    """Find the first SourceSpan matching any of the given source_ids."""
    for sid in source_ids:
        # Check chart spans
        for ev in evidence.evidence_map:
            if ev.chart_span.span_id == sid:
                return ev.chart_span
        # Check policy spans
        for crit in policy.criteria:
            if crit.source_span.span_id == sid:
                return crit.source_span
        # Citations don't have SourceSpan objects — skip
    return None


# ═══════════════════════════════════════════════════════════════
#  uAgents wiring
# ═══════════════════════════════════════════════════════════════

agent = Agent(
    name="verifier",
    seed=os.environ.get("AGENT_SEED_VERIFIER", "verifier-dev-seed"),
)


@agent.on_message(model=VerifierRequest)
async def handle_verify_request(
    ctx: Context, sender: str, msg: VerifierRequest
) -> None:
    """Handle an incoming VerifierRequest.

    Note: VerifierRequest carries flat lists (claims, policy_spans,
    chart_spans, citations) rather than the upstream Response objects.
    For the handler path we reconstruct minimal wrappers.  The pure
    function verify_letter() takes the richer Response objects directly.
    """
    ctx.logger.info(
        f"Verifier: checking {len(msg.claims)} claims against "
        f"{len(msg.policy_spans)} policy spans, "
        f"{len(msg.chart_spans)} chart spans, "
        f"{len(msg.citations)} citations"
    )

    # Reconstruct minimal upstream response objects from flat lists
    # so verify_letter() can use its standard interface.
    from shared.models import CoverageCriterion  # noqa: E402

    mini_policy = PolicyReaderResponse(
        criteria=[
            CoverageCriterion(
                criterion_id=f"from_span_{s.span_id}",
                description="(reconstructed from span)",
                source_span=s,
            )
            for s in msg.policy_spans
        ],
        policy_title="(from VerifierRequest)",
    )

    from shared.models import EvidenceItem  # noqa: E402

    mini_evidence = ClinicalExtractorResponse(
        evidence_map=[
            EvidenceItem(
                criterion_id=f"from_span_{s.span_id}",
                met=True,
                chart_span=s,
                reasoning="(reconstructed from span)",
            )
            for s in msg.chart_spans
        ],
        patient_summary="(from VerifierRequest)",
    )

    mini_citations = LiteratureResponse(citations=msg.citations)

    mini_letter = LetterDraftResponse(
        sections=[],
        full_letter="",
        claims=msg.claims,
    )

    response = verify_letter(mini_letter, mini_policy, mini_evidence, mini_citations)

    ctx.logger.info(
        f"Verifier: {response.ungrounded_count} ungrounded claims, "
        f"ship={response.all_grounded}"
    )
    await ctx.send(sender, response)


# ═══════════════════════════════════════════════════════════════
#  Smoke test — run directly against the flagship fixtures
# ═══════════════════════════════════════════════════════════════

if __name__ == "__main__":
    from dotenv import load_dotenv

    load_dotenv()

    if "ANTHROPIC_API_KEY" not in os.environ:
        print("ERROR: ANTHROPIC_API_KEY not set. Export it or add to .env")
        sys.exit(1)

    repo_root = Path(__file__).resolve().parent.parent

    # Load all four fixtures
    pr_path = repo_root / "data" / "fixtures" / "policy_reader_flagship.json"
    ce_path = repo_root / "data" / "fixtures" / "clinical_extractor_flagship.json"
    lr_path = repo_root / "data" / "fixtures" / "literature_retriever_flagship.json"
    ld_path = repo_root / "data" / "fixtures" / "letter_drafter_flagship.json"

    for p in [pr_path, ce_path, lr_path, ld_path]:
        if not p.exists():
            print(f"ERROR: fixture not found at {p}")
            sys.exit(1)

    pr_resp = PolicyReaderResponse.parse_raw(pr_path.read_text(encoding="utf-8"))
    ce_resp = ClinicalExtractorResponse.parse_raw(ce_path.read_text(encoding="utf-8"))
    lr_resp = LiteratureResponse.parse_raw(lr_path.read_text(encoding="utf-8"))
    ld_resp = LetterDraftResponse.parse_raw(ld_path.read_text(encoding="utf-8"))

    print("Verifier — smoke test")
    print("=" * 60)
    print(f"  Claims to verify: {len(ld_resp.claims)}")
    print(f"  Policy spans:     {len(pr_resp.criteria)}")
    print(f"  Chart spans:      {len(ce_resp.evidence_map)}")
    print(f"  Citations:        {len(lr_resp.citations)}")
    print()

    # Build source index for the claim_19 pre-check
    source_index = _build_source_index(pr_resp, ce_resp, lr_resp)

    response = verify_letter(ld_resp, pr_resp, ce_resp, lr_resp)

    # ── 1. Per-claim verdict table ───────────────────────────
    print("PER-CLAIM VERDICTS:")
    print("-" * 60)
    for v in response.verdicts:
        status = "GROUNDED" if v.grounded else "UNGROUNDED"
        sev = f" [{v.severity}]" if v.severity else ""
        print(f"  [{v.claim_id}] {status}{sev}")
        print(f"    {v.rationale[:120]}")
    print()

    # ── 2. Ship decision ─────────────────────────────────────
    print(f"SHIP DECISION: {'APPROVE' if response.all_grounded else 'BLOCK'}")
    print(f"  all_grounded: {response.all_grounded}")
    print(f"  ungrounded_count: {response.ungrounded_count}")
    print()

    # ── 3. Claim 19 numeric check (SUSTAIN 2) ────────────────
    print("CLAIM 19 NUMERIC CHECK (SUSTAIN 2):")
    print("-" * 60)
    claim_19 = next(
        (c for c in ld_resp.claims if c.claim_id == "claim_19"), None
    )
    if claim_19:
        print(f"  Claim text: {claim_19.claim_text[:120]}")
        print(f"  Source IDs: {claim_19.source_ids}")
        for sid in claim_19.source_ids:
            if sid in source_index:
                src_text = source_index[sid]
                # Check for key numbers
                for num in ["1.6%", "0.5%", "-1.06%", "p<0.0001"]:
                    found = num in src_text
                    print(f"    '{num}' in source: {found}")

        verdict_19 = next(
            (v for v in response.verdicts if v.claim_id == "claim_19"), None
        )
        if verdict_19:
            print(f"  Verdict: {'GROUNDED' if verdict_19.grounded else 'UNGROUNDED'}")
            print(f"  Rationale: {verdict_19.rationale}")
    else:
        print("  claim_19 not found in fixture (claims may have different IDs)")
        # Try to find the SUSTAIN 2 claim by content
        sustain_claim = next(
            (c for c in ld_resp.claims
             if "sustain" in c.claim_text.lower() or "1.6%" in c.claim_text),
            None,
        )
        if sustain_claim:
            print(f"  Found SUSTAIN 2 claim as {sustain_claim.claim_id}")
            verdict = next(
                (v for v in response.verdicts if v.claim_id == sustain_claim.claim_id),
                None,
            )
            if verdict:
                print(f"  Verdict: {'GROUNDED' if verdict.grounded else 'UNGROUNDED'}")
                print(f"  Rationale: {verdict.rationale}")

    # ── 4. Summary ───────────────────────────────────────────
    print()
    grounded_count = sum(1 for v in response.verdicts if v.grounded)
    print(f"SUMMARY: {grounded_count}/{len(response.verdicts)} claims grounded, "
          f"{response.ungrounded_count} ungrounded")
    if response.all_grounded:
        print("Letter is SAFE TO SHIP.")
    else:
        print("Letter BLOCKED — ungrounded claims must be resolved.")
