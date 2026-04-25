"""Shared uAgents Model classes for inter-agent messaging.

All inter-agent messages are defined here. Adding a field is fine;
renaming or removing one means coordinating with every agent that uses it.
"""

from typing import List, Optional
from uagents import Model


# ── Policy Reader ──────────────────────────────────────────────

class CoverageCriterion(Model):
    criterion_id: str
    description: str
    source_span: str  # verbatim span from the policy document


class PolicyReaderRequest(Model):
    policy_text: str  # raw text or URL of the payer policy
    treatment_name: str


class PolicyReaderResponse(Model):
    criteria: List[CoverageCriterion]
    raw_text: str


# ── Clinical Extractor ────────────────────────────────────────

class EvidenceItem(Model):
    criterion_id: str
    met: bool
    chart_pointer: str  # JSON path or span in the patient chart
    excerpt: str


class ClinicalExtractorRequest(Model):
    chart_json: str  # FHIR-lite JSON string
    criteria: List[CoverageCriterion]


class ClinicalExtractorResponse(Model):
    evidence_map: List[EvidenceItem]


# ── Literature Retriever ──────────────────────────────────────

class Citation(Model):
    citation_id: str
    source_type: str  # "pubmed", "guideline", "fda_label"
    title: str
    reference: str  # PubMed ID, guideline section, etc.
    relevant_excerpt: str


class LiteratureRequest(Model):
    treatment: str
    diagnosis: str


class LiteratureResponse(Model):
    citations: List[Citation]


# ── Letter Drafter ────────────────────────────────────────────

class FactualClaim(Model):
    claim_id: str
    claim_text: str
    source_ids: List[str]  # IDs referencing criteria, evidence, or citations


class LetterDraftRequest(Model):
    criteria: List[CoverageCriterion]
    evidence_map: List[EvidenceItem]
    citations: List[Citation]
    denial_reason: str


class LetterDraftResponse(Model):
    letter: str
    claims: List[FactualClaim]


# ── Verifier ──────────────────────────────────────────────────

class ClaimVerdict(Model):
    claim_id: str
    grounded: bool
    reasoning: str
    source_span: Optional[str] = None


class VerifierRequest(Model):
    claims: List[FactualClaim]
    policy_text: str
    chart_json: str
    citations: List[Citation]


class VerifierResponse(Model):
    verdicts: List[ClaimVerdict]
    all_grounded: bool


# ── Orchestrator ──────────────────────────────────────────────

class AppealRequest(Model):
    patient_chart: str  # FHIR-lite JSON
    denial_letter: str
    policy_document: str


class AppealResponse(Model):
    letter: str
    verified: bool
    audit_trail: List[str]
