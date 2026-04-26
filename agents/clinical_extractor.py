"""Clinical Extractor Agent.

Takes a patient chart (FHIR-lite JSON) and a list of coverage criteria
from the Policy Reader, and produces a per-criterion evidence map with
chart pointers (SourceSpans).  Also produces a patient_summary string
that flows downstream to the Letter Drafter.

Pure extraction logic lives in ``extract_evidence()``; the uAgents
handler is a thin wrapper so ``__main__`` can test the real path.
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
    ClinicalExtractorRequest,
    ClinicalExtractorResponse,
    CoverageCriterion,
    EvidenceItem,
    SourceSpan,
    SourceType,
)


# ═══════════════════════════════════════════════════════════════
#  LLM response models (intermediate — pure pydantic)
# ═══════════════════════════════════════════════════════════════

class _ChartSpanLLM(BaseModel):
    """One piece of chart evidence the LLM found."""
    element_id: str       # e.g. "lab-003", "med-001", "note-003"
    element_type: str     # "lab_result", "medication", "vital_sign", "problem", "clinical_note"
    verbatim_text: str    # exact text/value from the chart — for notes, a quoted substring
    location: str         # JSON-path-style, e.g. "lab_results[id=lab-003]"


class _EvidenceItemLLM(BaseModel):
    """Per-criterion evidence from the LLM."""
    criterion_id: str
    met: bool
    chart_spans: list[_ChartSpanLLM]  # multiple spans allowed per criterion
    reasoning: str


class _ExtractionResultLLM(BaseModel):
    """Top-level LLM structured output."""
    evidence_items: list[_EvidenceItemLLM]
    patient_summary: str  # one clinical paragraph


# ═══════════════════════════════════════════════════════════════
#  Core extraction logic
# ═══════════════════════════════════════════════════════════════

_SYSTEM_PROMPT = """\
You are a clinical evidence extractor for a prior-authorization appeal.
Given a patient chart (FHIR-lite JSON) and coverage criteria, find the
strongest chart evidence for each criterion.

Rules:
1. For EVERY criterion, find relevant evidence.  If absent, set met=false
   and explain what is missing — NEVER fabricate.
2. Multiple spans per criterion allowed (e.g. A1c criterion → most recent
   value + prior values showing trajectory).
3. For structured data (labs, meds, vitals, problems): element_id = the
   item's "id" field; verbatim_text = short string like "A1c: 8.7% (2026-04-10)".
4. For clinical_notes: element_id = note "id"; verbatim_text = EXACT
   quoted substring from the note text (copy character-for-character).
5. location = path-style ref like "lab_results[id=lab-003]".
6. element_type: one of "lab_result", "medication", "vital_sign",
   "problem", "clinical_note".
7. Keep verbatim_text SHORT — just the relevant value/sentence, not the
   entire note or record.
8. Keep reasoning to 1-2 sentences max.\
"""

_SUMMARY_SYSTEM_PROMPT = """\
You are a clinical summarizer.  Given a patient chart (FHIR-lite JSON),
produce a single paragraph in clinical voice summarizing: demographics,
diagnoses, current medications with doses, key lab values (with trajectory
if applicable), and relevant clinical history.  Example style:
"54-year-old male with T2DM x 3 years, BMI 34, A1c 8.7% despite
9 months of metformin 1000mg BID + glipizide 10mg daily..."

Return ONLY the summary paragraph, no JSON wrapping.\
"""


def _format_criteria_for_prompt(criteria: list[CoverageCriterion]) -> str:
    """Format criteria as a simple numbered list for the LLM prompt.

    Only sends criterion_id + description — policy SourceSpans are not
    relevant to the chart-extraction task.
    """
    lines: list[str] = []
    for c in criteria:
        lines.append(f"- [{c.criterion_id}] {c.description}")
    return "\n".join(lines)


def _convert_llm_items(
    items: list[_EvidenceItemLLM],
    doc_title: str,
    span_counter_start: int,
) -> tuple[list[EvidenceItem], int]:
    """Convert LLM evidence items → shared EvidenceItem models.

    Returns the evidence list and the updated span counter.
    """
    evidence_map: list[EvidenceItem] = []
    counter = span_counter_start

    for item in items:
        if not item.chart_spans:
            counter += 1
            evidence_map.append(
                EvidenceItem(
                    criterion_id=item.criterion_id,
                    met=item.met,
                    chart_span=SourceSpan(
                        span_id=f"chart_span_{counter:03d}",
                        source_type=SourceType.CHART,
                        document_title=doc_title,
                        text="[no supporting evidence found in chart]",
                        location="N/A",
                    ),
                    reasoning=item.reasoning,
                )
            )
            continue

        for span_llm in item.chart_spans:
            counter += 1
            evidence_map.append(
                EvidenceItem(
                    criterion_id=item.criterion_id,
                    met=item.met,
                    chart_span=SourceSpan(
                        span_id=f"chart_span_{counter:03d}",
                        source_type=SourceType.CHART,
                        document_title=doc_title,
                        text=span_llm.verbatim_text,
                        location=span_llm.location,
                    ),
                    reasoning=item.reasoning,
                )
            )

    return evidence_map, counter


def _extract_supplementary_spans(
    chart: dict,
    doc_title: str,
    span_counter_start: int,
) -> tuple[list[EvidenceItem], int]:
    """Extract supplementary chart spans for demographics, full medication
    list, vitals, and problem list — independent of policy criteria.

    These spans let the Letter Drafter ground contextual claims (age, sex,
    BMI, non-diabetes medications, medication start dates, comorbidities)
    that the criterion-driven extraction misses.
    """
    spans: list[EvidenceItem] = []
    counter = span_counter_start

    patient = chart.get("patient", {})

    # ── Demographics ───────────────────────────────────────────
    age = patient.get("age", "")
    sex = patient.get("sex", "")
    dob = patient.get("dob", "")
    if age or sex:
        counter += 1
        demo_parts = []
        if age:
            demo_parts.append(f"age {age}")
        if sex:
            demo_parts.append(f"sex {sex}")
        if dob:
            demo_parts.append(f"DOB {dob}")
        spans.append(
            EvidenceItem(
                criterion_id="supplementary_demographics",
                met=True,
                chart_span=SourceSpan(
                    span_id=f"chart_span_{counter:03d}",
                    source_type=SourceType.CHART,
                    document_title=doc_title,
                    text=", ".join(demo_parts),
                    location="patient",
                ),
                reasoning="Demographics extracted from patient header.",
            )
        )

    # ── Full problem list ──────────────────────────────────────
    for prob in chart.get("problem_list", []):
        counter += 1
        desc = prob.get("description", "")
        code = prob.get("code", "")
        onset = prob.get("onset_date", "")
        status = prob.get("status", "")
        text = f"{desc} ({code}), onset {onset}, status {status}"
        spans.append(
            EvidenceItem(
                criterion_id="supplementary_problem_list",
                met=True,
                chart_span=SourceSpan(
                    span_id=f"chart_span_{counter:03d}",
                    source_type=SourceType.CHART,
                    document_title=doc_title,
                    text=text,
                    location=f"problem_list[id={prob.get('id', '')}]",
                ),
                reasoning="Problem list entry.",
            )
        )

    # ── Full medication list (with start dates) ────────────────
    for med in chart.get("medications", []):
        counter += 1
        name = med.get("name", "")
        dose = med.get("dose", "")
        route = med.get("route", "")
        freq = med.get("frequency", "")
        start = med.get("start_date", "")
        status = med.get("status", "")
        notes = med.get("notes", "")
        text = f"{name} {dose} {route} {freq}, start_date {start}, status {status}"
        if notes:
            text += f". {notes}"
        spans.append(
            EvidenceItem(
                criterion_id="supplementary_medications",
                met=True,
                chart_span=SourceSpan(
                    span_id=f"chart_span_{counter:03d}",
                    source_type=SourceType.CHART,
                    document_title=doc_title,
                    text=text,
                    location=f"medications[id={med.get('id', '')}]",
                ),
                reasoning="Full medication entry with start date.",
            )
        )

    # ── Key vitals ─────────────────────────────────────────────
    for vital in chart.get("vital_signs", []):
        counter += 1
        name = vital.get("name", "")
        value = vital.get("value", "")
        unit = vital.get("unit", "")
        date = vital.get("date", "")
        text = f"{name}: {value} {unit} ({date})" if date else f"{name}: {value} {unit}"
        spans.append(
            EvidenceItem(
                criterion_id="supplementary_vitals",
                met=True,
                chart_span=SourceSpan(
                    span_id=f"chart_span_{counter:03d}",
                    source_type=SourceType.CHART,
                    document_title=doc_title,
                    text=text,
                    location=f"vital_signs[id={vital.get('id', '')}]",
                ),
                reasoning="Vital sign entry.",
            )
        )

    # ── Clinical note plan excerpts ──────────────────────────
    # Extract "Plan:" lines from clinical notes so the drafter can
    # cite the specific treatment recommendation.
    import re

    for note in chart.get("clinical_notes", []):
        note_text = note.get("text", "")
        # Look for "Plan: <treatment>" pattern in note text
        plan_match = re.search(
            r"Plan:\s*(.+?)\.\s+(?:No contraindications|Pt |Patient )",
            note_text,
        )
        if plan_match:
            counter += 1
            plan_text = "Plan: " + plan_match.group(1).strip() + "."
            spans.append(
                EvidenceItem(
                    criterion_id="supplementary_plan",
                    met=True,
                    chart_span=SourceSpan(
                        span_id=f"chart_span_{counter:03d}",
                        source_type=SourceType.CHART,
                        document_title=doc_title,
                        text=plan_text,
                        location=f"clinical_notes[id={note.get('id', '')}]",
                    ),
                    reasoning="Treatment plan from clinical note.",
                )
            )

    return spans, counter


def extract_evidence(
    chart: dict,
    criteria: list[CoverageCriterion],
) -> ClinicalExtractorResponse:
    """Call Claude to map chart evidence to each coverage criterion.

    Uses a single LLM call with max_tokens=8192 for the full evidence
    extraction, a supplementary code pass for demographics/meds/vitals/
    problems, plus a separate plain-text call for the patient summary.

    Parameters
    ----------
    chart : dict
        Parsed FHIR-lite patient chart.
    criteria : list[CoverageCriterion]
        Coverage criteria from the Policy Reader.

    Returns
    -------
    ClinicalExtractorResponse
        Evidence map + patient summary.
    """
    chart_json_str = json.dumps(chart, indent=2)
    criteria_text = _format_criteria_for_prompt(criteria)

    patient = chart.get("patient", {})
    doc_title = (
        f"Patient Chart — {patient.get('name', 'Unknown')} ({patient.get('id', '')})"
    )

    # ── Evidence extraction (single call) ─────────────────────
    user_prompt = (
        f"--- COVERAGE CRITERIA ---\n{criteria_text}\n\n"
        f"--- PATIENT CHART (FHIR-lite JSON) ---\n{chart_json_str}\n"
        f"--- END CHART ---"
    )

    result: _ExtractionResultLLM = llm_call(
        system=_SYSTEM_PROMPT,
        user=user_prompt,
        response_model=_ExtractionResultLLM,
        model="claude-haiku-4-5-20251001",
        max_tokens=8192,
    )

    criterion_evidence, counter = _convert_llm_items(
        result.evidence_items, doc_title, 0
    )

    # ── Supplementary spans (pure code — no LLM) ──────────────
    supplementary, _ = _extract_supplementary_spans(
        chart, doc_title, counter
    )
    all_evidence = criterion_evidence + supplementary

    # ── Patient summary (separate call, plain text) ───────────
    patient_summary: str = llm_call(
        system=_SUMMARY_SYSTEM_PROMPT,
        user=f"--- PATIENT CHART ---\n{chart_json_str}\n--- END CHART ---",
        model="claude-haiku-4-5-20251001",
    )

    return ClinicalExtractorResponse(
        evidence_map=all_evidence,
        patient_summary=patient_summary.strip(),
    )


# ═══════════════════════════════════════════════════════════════
#  uAgents wiring
# ═══════════════════════════════════════════════════════════════

agent = Agent(
    name="clinical_extractor",
    seed=os.environ.get("AGENT_SEED_CLINICAL_EXTRACTOR", "clinical-extractor-dev-seed"),
)


@agent.on_message(model=ClinicalExtractorRequest)
async def handle_clinical_request(
    ctx: Context, sender: str, msg: ClinicalExtractorRequest
) -> None:
    """Handle an incoming ClinicalExtractorRequest."""
    ctx.logger.info("Clinical Extractor: mapping chart evidence to criteria")

    chart = json.loads(msg.chart_json)
    response = extract_evidence(chart, msg.criteria)

    ctx.logger.info(
        f"Clinical Extractor: mapped {len(response.evidence_map)} evidence items"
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

    # Load chart fixture
    chart_path = repo_root / "data" / "synthetic_charts" / "flagship_t2dm.json"
    if not chart_path.exists():
        print(f"ERROR: chart fixture not found at {chart_path}")
        sys.exit(1)
    chart = json.loads(chart_path.read_text(encoding="utf-8"))

    # Load saved PolicyReaderResponse fixture (offline, fast)
    fixture_path = repo_root / "data" / "fixtures" / "policy_reader_flagship.json"
    if not fixture_path.exists():
        print(f"ERROR: policy reader fixture not found at {fixture_path}")
        print("Run: python agents/policy_reader.py  (and save output to this path)")
        sys.exit(1)

    from shared.models import PolicyReaderResponse  # noqa: E402

    pr_response = PolicyReaderResponse.parse_raw(
        fixture_path.read_text(encoding="utf-8")
    )

    print("Clinical Extractor — smoke test")
    print("=" * 60)
    print(f"  Chart:    {chart_path.name} ({chart['patient']['name']})")
    print(f"  Criteria: {len(pr_response.criteria)} from {pr_response.policy_title}")
    print()

    response = extract_evidence(chart, pr_response.criteria)

    print(f"  Evidence items: {len(response.evidence_map)}")
    print()

    # Print patient summary
    print("  PATIENT SUMMARY:")
    print(f"  {response.patient_summary}")
    print()

    # Print evidence map grouped by criterion
    print("  EVIDENCE MAP:")
    print("-" * 60)
    seen_criteria: set[str] = set()
    for ev in response.evidence_map:
        if ev.criterion_id not in seen_criteria:
            seen_criteria.add(ev.criterion_id)
            # Find criterion description
            crit_desc = next(
                (c.description for c in pr_response.criteria
                 if c.criterion_id == ev.criterion_id),
                "?",
            )
            print(f"\n  [{ev.criterion_id}] {crit_desc[:70]}")
            print(f"    Met: {ev.met}")
            print(f"    Reasoning: {ev.reasoning[:120]}")

        print(f"    Span: {ev.chart_span.span_id} @ {ev.chart_span.location}")
        print(f"      \"{ev.chart_span.text[:100]}\"")

    # ── Sanity checks ─────────────────────────────────────────
    print()
    print("-" * 60)
    print("Sanity checks:")

    all_texts = " ".join(
        ev.chart_span.text.lower() + " " + ev.reasoning.lower()
        for ev in response.evidence_map
    )

    checks = [
        ("A1c trajectory (multiple values)", ["9.2", "8.9", "8.7"]),
        ("Metformin referenced", ["metformin"]),
        ("Glipizide referenced", ["glipizide"]),
        ("T2DM diagnosis", ["e11.9", "type 2 diabetes"]),
        ("Medication adherence", ["adherence"]),
    ]

    all_ok = True
    for label, keywords in checks:
        found = any(kw in all_texts for kw in keywords)
        status = "PASS" if found else "MISS"
        if not found:
            all_ok = False
        print(f"  {status}  {label}")

    print()
    if all_ok:
        print("All sanity checks passed.")
    else:
        print("WARNING: some expected evidence not detected — prompt may need tuning.")
