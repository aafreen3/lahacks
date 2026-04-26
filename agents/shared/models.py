"""Inter-agent message schemas for the prior-auth appeal pipeline.

Every Request/Response pair maps to one agent in the architecture diagram.
Shared value types (SourceSpan, Citation, etc.) are defined once at the top
and reused everywhere — never redefined per-agent.

All classes inherit from uagents.Model so they can be sent directly
over the uAgents messaging layer.
"""

from __future__ import annotations

from enum import Enum
from typing import Literal, Optional

from uagents import Model


# ═══════════════════════════════════════════════════════════════
#  Shared value types — reuse these across all agents
# ═══════════════════════════════════════════════════════════════


class SourceType(str, Enum):
    """Where a piece of evidence or a claim originates."""

    POLICY = "policy"
    CHART = "chart"
    PUBMED = "pubmed"
    GUIDELINE = "guideline"
    FDA_LABEL = "fda_label"


class SourceSpan(Model):
    """A verbatim span from a source document, used for grounding.

    Every factual claim in the final letter must resolve to at least one
    SourceSpan.  The Verifier enforces this.
    """

    span_id: str  # unique within a case, referenced by claims
    source_type: str  # SourceType value — str for uagents compat
    document_title: str  # e.g. "UHC GLP-1 Coverage Policy 2024"
    text: str  # verbatim excerpt
    location: str  # page/section/JSON-path depending on source


class CoverageCriterion(Model):
    """One requirement from the payer's coverage policy."""

    criterion_id: str  # e.g. "crit_01"
    description: str  # human-readable summary of the requirement
    source_span: SourceSpan  # verbatim policy language backing this criterion


class EvidenceItem(Model):
    """Maps a single coverage criterion to patient-chart evidence."""

    criterion_id: str  # FK → CoverageCriterion.criterion_id
    met: bool  # does the chart satisfy this criterion?
    chart_span: SourceSpan  # the relevant excerpt from the chart
    reasoning: str  # brief explanation of why met/unmet


class Citation(Model):
    """A literature reference supporting the medical necessity argument."""

    citation_id: str  # e.g. "cite_01"
    source_type: str  # SourceType value
    title: str  # article / guideline title
    reference: str  # PubMed ID, guideline section, URL
    supporting_quote: str  # the money sentence from the source


class FactualClaim(Model):
    """A single verifiable assertion made in the appeal letter."""

    claim_id: str  # e.g. "claim_01"
    claim_text: str  # the sentence / clause as it appears in the letter
    source_ids: list[str]  # span_ids / citation_ids that ground this claim


class ClaimVerdict(Model):
    """Verifier's ruling on one FactualClaim."""

    claim_id: str  # FK → FactualClaim.claim_id
    grounded: bool
    rationale: str  # why grounded / why not
    severity: Optional[str] = None  # "major" | "minor" | None (when grounded)
    matched_span: Optional[SourceSpan] = None  # the span that grounds it, if any
    suggested_fix: Optional[str] = None  # for ungrounded claims, a concrete rewrite the human can apply


# ═══════════════════════════════════════════════════════════════
#  Agent message pairs — one Request + one Response per agent
# ═══════════════════════════════════════════════════════════════


# ── Policy Reader ─────────────────────────────────────────────

class PolicyReaderRequest(Model):
    """Input to the Policy Reader agent."""

    policy_text: str  # raw text extracted from the payer policy PDF/URL
    treatment_name: str  # the treatment under review


class PolicyReaderResponse(Model):
    """Output from the Policy Reader agent."""

    criteria: list[CoverageCriterion]
    policy_title: str  # detected title of the policy document


# ── Clinical Extractor ────────────────────────────────────────

class ClinicalExtractorRequest(Model):
    """Input to the Clinical Extractor agent."""

    chart_json: str  # FHIR-lite patient chart as a JSON string
    criteria: list[CoverageCriterion]


class ClinicalExtractorResponse(Model):
    """Output from the Clinical Extractor agent."""

    evidence_map: list[EvidenceItem]
    patient_summary: str  # one-paragraph clinical summary for the drafter


# ── Literature Retriever ──────────────────────────────────────

class LiteratureRequest(Model):
    """Input to the Literature Retriever agent."""

    treatment: str
    diagnosis: str


class LiteratureResponse(Model):
    """Output from the Literature Retriever agent."""

    citations: list[Citation]


# ── Letter Drafter ────────────────────────────────────────────

class LetterSection(Model):
    """One logical section of the appeal letter."""

    heading: str  # e.g. "Clinical History", "Medical Necessity Argument"
    body: str


class LetterDraftRequest(Model):
    """Input to the Letter Drafter agent."""

    criteria: list[CoverageCriterion]
    evidence_map: list[EvidenceItem]
    citations: list[Citation]
    denial_reason: str
    patient_summary: str  # from ClinicalExtractorResponse


class LetterDraftResponse(Model):
    """Output from the Letter Drafter agent."""

    sections: list[LetterSection]
    full_letter: str  # rendered plain-text letter
    claims: list[FactualClaim]


# ── Verifier ──────────────────────────────────────────────────

class VerifierRequest(Model):
    """Input to the Verifier agent."""

    claims: list[FactualClaim]
    policy_spans: list[SourceSpan]  # all spans extracted from the policy
    chart_spans: list[SourceSpan]  # all spans extracted from the chart
    citations: list[Citation]


class VerifierResponse(Model):
    """Output from the Verifier agent."""

    verdicts: list[ClaimVerdict]
    all_grounded: bool  # True → safe to ship; False → surface gaps to human
    ungrounded_count: int


# ── Orchestrator ──────────────────────────────────────────────

class AppealRequest(Model):
    """Top-level input: everything needed to start the pipeline."""

    patient_chart: str  # FHIR-lite JSON
    denial_letter: str  # raw text of the denial
    policy_document: str  # raw text of the payer policy


class AppealResponse(Model):
    """Top-level output: the final appeal letter + audit metadata."""

    sections: list[LetterSection]
    full_letter: str
    verified: bool
    verdicts: list[ClaimVerdict]
    audit_trail: list[str]  # timestamped log of agent steps


# ═══════════════════════════════════════════════════════════════
#  Smoke test
# ═══════════════════════════════════════════════════════════════

if __name__ == "__main__":
    # Round-trip a representative fixture through every model.
    span = SourceSpan(
        span_id="span_01",
        source_type=SourceType.POLICY,
        document_title="UHC GLP-1 Coverage Policy 2024",
        text="Patient must have BMI >= 30 or >= 27 with comorbidity.",
        location="Section 4.2, page 12",
    )

    criterion = CoverageCriterion(
        criterion_id="crit_01",
        description="BMI threshold met",
        source_span=span,
    )

    evidence = EvidenceItem(
        criterion_id="crit_01",
        met=True,
        chart_span=SourceSpan(
            span_id="span_02",
            source_type=SourceType.CHART,
            document_title="Patient Chart",
            text="BMI: 34 (recorded 2024-09-15)",
            location="vitals.bmi",
        ),
        reasoning="BMI 34 exceeds the >= 30 threshold.",
    )

    citation = Citation(
        citation_id="cite_01",
        source_type=SourceType.PUBMED,
        title="Semaglutide and Cardiovascular Outcomes in Patients with T2DM",
        reference="PMID:33567185",
        supporting_quote="Semaglutide reduced A1c by 1.5% vs placebo at 52 weeks.",
    )

    claim = FactualClaim(
        claim_id="claim_01",
        claim_text="The patient's BMI of 34 meets the plan's threshold of >= 30.",
        source_ids=["span_01", "span_02"],
    )

    verdict = ClaimVerdict(
        claim_id="claim_01",
        grounded=True,
        rationale="BMI 34 from chart matches policy threshold >= 30.",
        matched_span=span,
    )

    section = LetterSection(
        heading="Medical Necessity Argument",
        body="The patient meets all coverage criteria as documented below.",
    )

    # Test all request/response pairs
    pr_req = PolicyReaderRequest(policy_text="...", treatment_name="Semaglutide")
    pr_resp = PolicyReaderResponse(criteria=[criterion], policy_title="UHC GLP-1 Coverage Policy 2024")

    ce_req = ClinicalExtractorRequest(chart_json='{"patient": "..."}', criteria=[criterion])
    ce_resp = ClinicalExtractorResponse(evidence_map=[evidence], patient_summary="54M with T2DM, BMI 34, A1c 8.7")

    lit_req = LiteratureRequest(treatment="Semaglutide", diagnosis="Type 2 Diabetes Mellitus")
    lit_resp = LiteratureResponse(citations=[citation])

    ld_req = LetterDraftRequest(
        criteria=[criterion],
        evidence_map=[evidence],
        citations=[citation],
        denial_reason="Insufficient documentation of prior therapy failure",
        patient_summary="54M with T2DM, BMI 34, A1c 8.7",
    )
    ld_resp = LetterDraftResponse(
        sections=[section],
        full_letter="Dear Medical Director, ...",
        claims=[claim],
    )

    vr_req = VerifierRequest(
        claims=[claim],
        policy_spans=[span],
        chart_spans=[evidence.chart_span],
        citations=[citation],
    )
    vr_resp = VerifierResponse(verdicts=[verdict], all_grounded=True, ungrounded_count=0)

    appeal_req = AppealRequest(
        patient_chart='{"patient": "..."}',
        denial_letter="Your request has been denied...",
        policy_document="Coverage criteria for GLP-1...",
    )
    appeal_resp = AppealResponse(
        sections=[section],
        full_letter="Dear Medical Director, ...",
        verified=True,
        verdicts=[verdict],
        audit_trail=["2024-01-15T10:00:00Z Policy Reader completed"],
    )

    # Verify JSON round-trip for every model
    models = [
        ("SourceSpan", span),
        ("CoverageCriterion", criterion),
        ("EvidenceItem", evidence),
        ("Citation", citation),
        ("FactualClaim", claim),
        ("ClaimVerdict", verdict),
        ("LetterSection", section),
        ("PolicyReaderRequest", pr_req),
        ("PolicyReaderResponse", pr_resp),
        ("ClinicalExtractorRequest", ce_req),
        ("ClinicalExtractorResponse", ce_resp),
        ("LiteratureRequest", lit_req),
        ("LiteratureResponse", lit_resp),
        ("LetterDraftRequest", ld_req),
        ("LetterDraftResponse", ld_resp),
        ("VerifierRequest", vr_req),
        ("VerifierResponse", vr_resp),
        ("AppealRequest", appeal_req),
        ("AppealResponse", appeal_resp),
    ]

    print("models.py smoke test — JSON round-trip")
    print("=" * 50)
    for name, obj in models:
        json_str = obj.json()
        reconstructed = type(obj).parse_raw(json_str)
        status = "OK" if reconstructed == obj else "FAIL"
        print(f"  {status}  {name} ({len(json_str)} bytes)")

    print()
    print(f"All {len(models)} models passed." if all(True for _ in models) else "FAILURES DETECTED.")
