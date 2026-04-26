"""Letter Drafter Agent.

Takes coverage criteria + per-criterion chart evidence + literature citations
+ the denial reason + a patient summary, and produces a structured appeal
letter with inline source references.  Also emits a list of factual claims
with source_ids for downstream Verifier consumption.

Pure drafting logic lives in ``draft_letter()``; the uAgents handler is a
thin wrapper so ``__main__`` can test the real path.

TODO: Currently uses strategy (b) — letter and claims generated together in
one structured response, with the LLM self-extracting claims.  If the
Verifier finds unextracted claims sneaking through, switch to strategy (a):
generate claims first, then compose letter from those claims only.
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
    CoverageCriterion,
    EvidenceItem,
    FactualClaim,
    LetterDraftRequest,
    LetterDraftResponse,
    LetterSection,
)


# ═══════════════════════════════════════════════════════════════
#  LLM response models (intermediate — pure pydantic)
# ═══════════════════════════════════════════════════════════════

class _SectionLLM(BaseModel):
    """One logical section of the appeal letter."""
    heading: str
    body: str


class _ClaimLLM(BaseModel):
    """A factual claim made in the letter with its grounding sources."""
    claim_id: str
    claim_text: str
    source_ids: list[str]


class _DraftResultLLM(BaseModel):
    """Top-level LLM structured output."""
    sections: list[_SectionLLM]
    full_letter: str
    claims: list[_ClaimLLM]


# ═══════════════════════════════════════════════════════════════
#  System prompt
# ═══════════════════════════════════════════════════════════════

_SYSTEM_PROMPT = """\
You are an experienced clinician writing a formal prior-authorization appeal \
letter to an insurance medical director on behalf of a patient whose request \
was denied.

TONE: Professional, evidence-driven, respectful but firm.  Think NEJM \
correspondence — not pleading, not adversarial.  Let the clinical evidence \
speak.

FORMAT — standard appeal letter structure:
1. Header: Date, addressee (Medical Director at the payer), RE line with \
patient identifiers and treatment under appeal.
2. Opening paragraph: State this is a formal appeal, identify the denial \
reference, and preview the argument.
3. Clinical History: Summarize the patient using the provided patient_summary. \
Do NOT rewrite or embellish it — use it nearly verbatim.
4. Denial Refutation: Address EACH specific reason cited in the denial, \
point by point.  For each, present the chart evidence that satisfies the \
criterion.  Reference source_ids inline using bracket notation, e.g. \
[chart_span_006].
5. Policy Compliance: Walk through the relevant coverage criteria and show \
how each is met, referencing both policy_span and chart_span source_ids.
6. Supporting Literature: Cite the provided literature to bolster the medical \
necessity argument.  Reference citation slugs in brackets, e.g. [sustain-2].
7. Closing paragraph: Respectfully request reversal of the denial and \
approval of the treatment.  Note willingness to provide additional \
documentation.  Include a follow-up timeline.
8. Signature block: Prescriber name and credentials.

═══ GROUNDING RULES (CRITICAL — READ CAREFULLY) ═══

You are provided three pools of source material:
  (A) CHART EVIDENCE — each item has a chart_span with a span_id (e.g. \
"chart_span_006").  These prove clinical facts about the patient.
  (B) POLICY CRITERIA — each criterion has a source_span with a span_id \
(e.g. "policy_crit_04").  These define what the payer requires.
  (C) LITERATURE CITATIONS — each has a citation_id slug (e.g. "sustain-2"). \
These support medical necessity.

EVERY factual claim in your letter MUST be backed by at least one source_id \
from these pools.  In your claims list, each claim must list the specific \
source_ids that ground it.

If you cannot ground a claim to a provided source, OMIT THE CLAIM.  Do not \
generalize, do not extrapolate, do not insert clinical color that is not \
supported by the provided evidence.

When citing numerical results from a study (effect sizes, p-values, hazard ratios, percentages), \ 
the exact number must appear in the citation text provided. If the citation text does \
not contain the specific number, paraphrase qualitatively ("substantially reduced," "significantly improved") \
rather than fabricating a precise value. Numbers in citations are a high-risk hallucination class.

NEGATIVE EXAMPLES (do NOT do these):
  ✗ "The patient has consistently demonstrated commitment to managing their \
condition" — unsupported editorializing, no source_id backs this.
  ✗ "Studies have shown that GLP-1 receptor agonists are effective" — vague, \
does not cite a specific provided citation slug.
  ✗ "Per ADA guidelines..." — only cite guidelines if a specific citation \
slug for that guideline was provided.

POSITIVE EXAMPLES (do these):
  ✓ "The patient has documented adherence to metformin 1000 mg BID since \
April 2022 and glipizide 10 mg daily since July 2025 [chart_span_001, \
chart_span_002]."
  ✓ "In the SUSTAIN 2 trial, semaglutide 1.0 mg reduced HbA1c by 1.6% \
versus 0.5% with sitagliptin (p<0.0001) [sustain-2]."

═══ COMPOUND CLAIMS (IMPORTANT) ═══

When a claim contains multiple facts (multi-clause sentences, lists of \
medications, lists of dates, demographic summaries), include source_ids \
for EVERY fact in the claim, not just the primary one.  A claim citing \
four medications must include all four medication source_ids.  A claim \
listing three lab values must include all three.  A claim mentioning age, \
sex, BMI, diagnoses must include spans for each.  Under-citing compound \
claims is the most common grounding failure — be thorough.

═══ CAUSAL / INTERPRETIVE LANGUAGE ═══

Do NOT add causal interpretation (e.g., "was added as a direct clinical \
response to...") unless the source text explicitly states that causation. \
Stick to what the source says — dates, doses, status.  If you need to \
establish clinical reasoning, cite the clinical note that contains it.

═══ VERBATIM QUOTES ═══

When quoting chart text inside quotation marks, reproduce the EXACT \
characters from the source span — including abbreviations like "~3 yr" \
rather than expanding to "approximately 3 years".  If you want to \
paraphrase, drop the quotation marks and use indirect speech instead.

═══ CLINICAL TARGETS / THRESHOLDS ═══

Do NOT specify exact clinical targets (e.g., "<7.0%", "goal of 130/80") \
unless the specific target value appears in a provided source span.  \
Instead use qualitative language ("above goal", "above target") when \
citing a chart value without a source-backed target.  Policy thresholds \
(e.g., "≥ 6.5%", "≥ 7.5%") are fine because they come from policy spans.

═══ ABSENCE / EXCLUSION CLAIMS ═══

When claiming something is NOT present (e.g., "no liraglutide product"), \
cite every medication span so the verifier can confirm the full list was \
reviewed.  Do NOT imply the cited medications are the patient's ONLY \
medications — use "include" rather than "are" when listing a subset.

═══ CLAIMS EXTRACTION ═══

After composing the letter, extract EVERY factual assertion as a separate \
claim object.  Each claim should be:
  - A single sentence or clause copied from the letter text
  - Paired with the source_ids that ground it
  - Given a sequential claim_id (claim_01, claim_02, ...)

Be thorough — the Verifier will check EVERY sentence in the letter against \
the claims list.  If a factual statement appears in the letter but not in \
the claims list, the Verifier will flag it.  Extract at least 8 claims.

═══ OUTPUT STRUCTURE ═══

Return sections (list of heading+body pairs), the full_letter (the complete \
assembled letter as continuous prose), and claims (list of claim objects).\
"""


# ═══════════════════════════════════════════════════════════════
#  Prompt assembly helpers
# ═══════════════════════════════════════════════════════════════

def _format_criteria_for_prompt(criteria: list[CoverageCriterion]) -> str:
    """Format criteria with their policy span IDs for the LLM."""
    lines: list[str] = []
    for c in criteria:
        lines.append(
            f"- [{c.criterion_id}] {c.description}\n"
            f"  policy_span_id: {c.source_span.span_id}\n"
            f"  verbatim: \"{c.source_span.text[:200]}\""
        )
    return "\n".join(lines)


def _format_evidence_for_prompt(evidence_map: list[EvidenceItem]) -> str:
    """Format evidence items grouped by criterion."""
    lines: list[str] = []
    for ev in evidence_map:
        met_str = "MET" if ev.met else "NOT MET"
        lines.append(
            f"- criterion={ev.criterion_id} | {met_str}\n"
            f"  chart_span_id: {ev.chart_span.span_id}\n"
            f"  text: \"{ev.chart_span.text}\"\n"
            f"  location: {ev.chart_span.location}\n"
            f"  reasoning: {ev.reasoning[:150]}"
        )
    return "\n".join(lines)


def _format_citations_for_prompt(citations: list[Citation]) -> str:
    """Format citations with their slugs."""
    lines: list[str] = []
    for c in citations:
        lines.append(
            f"- citation_id: {c.citation_id}\n"
            f"  title: {c.title}\n"
            f"  reference: {c.reference}\n"
            f"  key_quote: \"{c.supporting_quote[:200]}\""
        )
    return "\n".join(lines)


def _collect_valid_source_ids(
    criteria: list[CoverageCriterion],
    evidence_map: list[EvidenceItem],
    citations: list[Citation],
) -> set[str]:
    """Collect all valid source_ids from the three input pools."""
    ids: set[str] = set()
    for c in criteria:
        ids.add(c.source_span.span_id)
    for ev in evidence_map:
        ids.add(ev.chart_span.span_id)
    for c in citations:
        ids.add(c.citation_id)
    return ids


# ═══════════════════════════════════════════════════════════════
#  Core drafting logic
# ═══════════════════════════════════════════════════════════════

def draft_letter(
    criteria: list[CoverageCriterion],
    evidence_map: list[EvidenceItem],
    citations: list[Citation],
    denial_reason: str,
    patient_summary: str,
) -> LetterDraftResponse:
    """Call Claude to produce a structured appeal letter with grounded claims.

    Parameters
    ----------
    criteria : list[CoverageCriterion]
        Coverage criteria from the Policy Reader.
    evidence_map : list[EvidenceItem]
        Per-criterion chart evidence from the Clinical Extractor.
    citations : list[Citation]
        Supporting literature from the Literature Retriever.
    denial_reason : str
        Verbatim denial reason text from the payer.
    patient_summary : str
        One-paragraph clinical summary from the Clinical Extractor.

    Returns
    -------
    LetterDraftResponse
        Sectioned letter, full text, and claims list.
    """
    # Extract payer name from criteria source spans
    payer_name = "the insurance plan"
    if criteria:
        payer_name = criteria[0].source_span.document_title

    criteria_text = _format_criteria_for_prompt(criteria)
    evidence_text = _format_evidence_for_prompt(evidence_map)
    citations_text = _format_citations_for_prompt(citations)
    valid_ids = _collect_valid_source_ids(criteria, evidence_map, citations)

    user_prompt = (
        f"=== DENIAL REASON (verbatim from payer) ===\n"
        f"{denial_reason}\n\n"
        f"=== PATIENT SUMMARY ===\n"
        f"{patient_summary}\n\n"
        f"=== PAYER / POLICY ===\n"
        f"Payer: {payer_name}\n\n"
        f"=== COVERAGE CRITERIA (with policy_span source_ids) ===\n"
        f"{criteria_text}\n\n"
        f"=== CHART EVIDENCE (with chart_span source_ids) ===\n"
        f"{evidence_text}\n\n"
        f"=== LITERATURE CITATIONS (with citation_id slugs) ===\n"
        f"{citations_text}\n\n"
        f"=== VALID SOURCE_IDS (use ONLY these in claims) ===\n"
        f"{json.dumps(sorted(valid_ids))}\n\n"
        f"Now write the appeal letter, then extract all factual claims."
    )

    result: _DraftResultLLM = llm_call(
        system=_SYSTEM_PROMPT,
        user=user_prompt,
        response_model=_DraftResultLLM,
        max_tokens=16384,
    )

    # Convert to shared models
    sections = [
        LetterSection(heading=s.heading, body=s.body)
        for s in result.sections
    ]

    claims = [
        FactualClaim(
            claim_id=c.claim_id,
            claim_text=c.claim_text,
            source_ids=c.source_ids,
        )
        for c in result.claims
    ]

    return LetterDraftResponse(
        sections=sections,
        full_letter=result.full_letter,
        claims=claims,
    )


# ═══════════════════════════════════════════════════════════════
#  uAgents wiring
# ═══════════════════════════════════════════════════════════════

agent = Agent(
    name="letter_drafter",
    seed=os.environ.get("AGENT_SEED_DRAFTER", "letter-drafter-dev-seed"),
)


@agent.on_message(model=LetterDraftRequest)
async def handle_draft_request(
    ctx: Context, sender: str, msg: LetterDraftRequest
) -> None:
    """Handle an incoming LetterDraftRequest."""
    ctx.logger.info("Letter Drafter: composing appeal letter")

    response = draft_letter(
        criteria=msg.criteria,
        evidence_map=msg.evidence_map,
        citations=msg.citations,
        denial_reason=msg.denial_reason,
        patient_summary=msg.patient_summary,
    )

    ctx.logger.info(
        f"Letter Drafter: produced {len(response.sections)} sections, "
        f"{len(response.claims)} claims"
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

    # Load all upstream fixtures
    from shared.models import (  # noqa: E402
        ClinicalExtractorResponse,
        LiteratureResponse,
        PolicyReaderResponse,
    )

    pr_path = repo_root / "data" / "fixtures" / "policy_reader_flagship.json"
    ce_path = repo_root / "data" / "fixtures" / "clinical_extractor_flagship.json"
    lr_path = repo_root / "data" / "fixtures" / "literature_retriever_flagship.json"
    denial_path = repo_root / "data" / "denial_letters" / "flagship_denial.json"

    for p in [pr_path, ce_path, lr_path, denial_path]:
        if not p.exists():
            print(f"ERROR: fixture not found at {p}")
            sys.exit(1)

    pr_resp = PolicyReaderResponse.parse_raw(pr_path.read_text(encoding="utf-8"))
    ce_resp = ClinicalExtractorResponse.parse_raw(ce_path.read_text(encoding="utf-8"))
    lr_resp = LiteratureResponse.parse_raw(lr_path.read_text(encoding="utf-8"))
    denial = json.loads(denial_path.read_text(encoding="utf-8"))

    print("Letter Drafter — smoke test")
    print("=" * 60)
    print(f"  Policy:    {pr_resp.policy_title} ({len(pr_resp.criteria)} criteria)")
    print(f"  Evidence:  {len(ce_resp.evidence_map)} items")
    print(f"  Citations: {len(lr_resp.citations)} citations")
    print(f"  Denial:    {denial['payer']} — {denial['denial_reference_number']}")
    print()

    response = draft_letter(
        criteria=pr_resp.criteria,
        evidence_map=ce_resp.evidence_map,
        citations=lr_resp.citations,
        denial_reason=denial["denial_reason_text"],
        patient_summary=ce_resp.patient_summary,
    )

    # ── 0. Save fixture ───────────────────────────────────────
    fixture_out = repo_root / "data" / "fixtures" / "letter_drafter_flagship.json"
    raw_json = response.json()
    pretty = json.dumps(json.loads(raw_json), indent=2)
    fixture_out.write_text(pretty + "\n")
    print(f"  Saved fixture → {fixture_out.relative_to(repo_root)}")

    # Verify round-trip
    from shared.models import LetterDraftResponse as _LDR  # noqa: E402
    _loaded = _LDR.parse_raw(fixture_out.read_text(encoding="utf-8"))
    assert len(_loaded.claims) == len(response.claims), "Round-trip mismatch!"
    assert _loaded.full_letter == response.full_letter, "Round-trip mismatch!"
    print("  Round-trip verification: OK")
    print()

    # ── 1. Print full letter ─────────────────────────────────
    print("FULL LETTER:")
    print("=" * 60)
    print(response.full_letter)
    print("=" * 60)
    print()

    # ── 2. Print claims ──────────────────────────────────────
    print(f"CLAIMS ({len(response.claims)} total):")
    print("-" * 60)
    for claim in response.claims:
        print(f"  [{claim.claim_id}] {claim.claim_text[:100]}")
        print(f"    source_ids: {claim.source_ids}")
    print()

    # ── 3. Source ID sanity check ────────────────────────────
    valid_ids = _collect_valid_source_ids(
        pr_resp.criteria, ce_resp.evidence_map, lr_resp.citations
    )

    print("SOURCE ID SANITY CHECK:")
    print("-" * 60)
    all_ok = True
    fabricated: list[str] = []
    for claim in response.claims:
        for sid in claim.source_ids:
            if sid not in valid_ids:
                fabricated.append(f"  FABRICATED: {sid} in {claim.claim_id}")
                all_ok = False

    if all_ok:
        print("  PASS — all source_ids resolve to known chart spans, "
              "policy spans, or citation slugs.")
    else:
        print("  FAIL — fabricated source_ids detected:")
        for f in fabricated:
            print(f)

    # Additional checks
    print()
    print("ADDITIONAL CHECKS:")
    print(f"  Sections: {len(response.sections)}")
    for s in response.sections:
        print(f"    - {s.heading} ({len(s.body)} chars)")
    print(f"  Claims with 0 source_ids: "
          f"{sum(1 for c in response.claims if not c.source_ids)}")
    print(f"  Minimum claims threshold (>=8): "
          f"{'PASS' if len(response.claims) >= 8 else 'FAIL'}")
    print(f"  Full letter length: {len(response.full_letter)} chars")

    print()
    if all_ok and len(response.claims) >= 8:
        print("All checks passed.")
    else:
        print("WARNING: some checks failed — see above.")
