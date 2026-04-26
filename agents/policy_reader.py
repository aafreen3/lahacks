"""Policy Reader Agent.

Reads a payer coverage policy (raw text or URL/PDF) and extracts
structured coverage criteria for a given treatment.  Each criterion
carries a SourceSpan with the verbatim policy language — the Verifier
will later cross-check appeal-letter claims against these spans.

Pure extraction logic lives in ``extract_criteria()``; the uAgents
handler is a thin wrapper so ``__main__`` can test the real path.
"""

from __future__ import annotations

import os
import sys
from pathlib import Path

import requests
from pydantic import BaseModel
from uagents import Agent, Context

# ── repo-local imports ────────────────────────────────────────
# When running as ``python agents/policy_reader.py``, the repo root
# is on sys.path but ``agents/`` is not.  Add it so ``shared.*``
# resolves.
_AGENTS_DIR = Path(__file__).resolve().parent
if str(_AGENTS_DIR) not in sys.path:
    sys.path.insert(0, str(_AGENTS_DIR))

from shared.llm import call as llm_call  # noqa: E402
from shared.models import (  # noqa: E402
    CoverageCriterion,
    PolicyReaderRequest,
    PolicyReaderResponse,
    SourceSpan,
    SourceType,
)


# ═══════════════════════════════════════════════════════════════
#  LLM response model (intermediate — pure pydantic, not uagents)
# ═══════════════════════════════════════════════════════════════

class _CriterionLLM(BaseModel):
    """What we ask the LLM to produce per criterion."""
    criterion_id: str
    description: str
    verbatim_quote: str  # exact text from the policy — no paraphrasing
    location: str  # section/page/paragraph reference within the policy


class _ExtractionResult(BaseModel):
    """Top-level LLM structured output."""
    policy_title: str
    criteria: list[_CriterionLLM]


# ═══════════════════════════════════════════════════════════════
#  Policy text fetching
# ═══════════════════════════════════════════════════════════════

def _is_url(source: str) -> bool:
    """Return True if *source* looks like a URL."""
    return source.strip().startswith(("http://", "https://"))


def _fetch_url(url: str) -> str:
    """Download a URL and return its text.

    If the URL points to a PDF, extract text with pypdf.
    Otherwise return the response body as-is.
    """
    resp = requests.get(url, timeout=30)
    resp.raise_for_status()

    content_type = resp.headers.get("Content-Type", "")
    if "pdf" in content_type or url.lower().endswith(".pdf"):
        return _pdf_bytes_to_text(resp.content)

    return resp.text


def _pdf_bytes_to_text(data: bytes) -> str:
    """Extract text from raw PDF bytes using pypdf."""
    import io

    from pypdf import PdfReader

    reader = PdfReader(io.BytesIO(data))
    pages: list[str] = []
    for page in reader.pages:
        text = page.extract_text()
        if text:
            pages.append(text)
    return "\n\n".join(pages)


def fetch_policy_text(source: str) -> str:
    """Return plain text from a policy source (URL, file path, or raw text).

    Heuristic order:
    1. URL → download (handles PDF Content-Type)
    2. File path ending in .pdf → extract with pypdf
    3. File path (any other) → read as text
    4. Otherwise treat *source* as raw text already
    """
    if _is_url(source):
        return _fetch_url(source)

    path = Path(source)
    if path.is_file():
        if path.suffix.lower() == ".pdf":
            return _pdf_bytes_to_text(path.read_bytes())
        return path.read_text(encoding="utf-8")

    # Assume it's raw text already
    return source


# ═══════════════════════════════════════════════════════════════
#  Core extraction logic
# ═══════════════════════════════════════════════════════════════

_SYSTEM_PROMPT = """\
You are a clinical policy analyst specializing in payer coverage criteria
for prior authorization.  Your job is to read a health-plan policy document
and extract every coverage criterion relevant to the requested treatment.

Rules:
1. Each criterion must be ATOMIC — one testable condition per criterion.
   "BMI ≥ 30" and "diagnosis of T2DM" are separate criteria, never combined.
2. Criteria should be MEASURABLE where possible (include thresholds, lab
   values, time durations).
3. For each criterion you MUST include a VERBATIM QUOTE from the policy —
   the exact sentence or clause that defines that requirement.  Do NOT
   paraphrase.  Copy the text character-for-character.
4. Include a location reference (section number, page, paragraph) so a
   human can find the quote in the original document.
5. Extract ALL criteria — approval criteria, step-therapy requirements,
   diagnostic thresholds, contraindications, exclusions, quantity limits,
   and renewal/continuation criteria.
6. Use sequential IDs: crit_01, crit_02, etc.
7. Detect and return the policy's title or program name.\
"""


def extract_criteria(
    policy_text: str,
    treatment_name: str,
) -> PolicyReaderResponse:
    """Call Claude to extract structured coverage criteria from *policy_text*.

    Returns a ``PolicyReaderResponse`` ready to send back to the orchestrator.
    """
    user_prompt = (
        f"Treatment under review: {treatment_name}\n\n"
        f"--- BEGIN POLICY TEXT ---\n{policy_text}\n--- END POLICY TEXT ---"
    )

    result: _ExtractionResult = llm_call(
        system=_SYSTEM_PROMPT,
        user=user_prompt,
        response_model=_ExtractionResult,
        model="claude-haiku-4-5-20251001",
    )

    # Convert LLM output → shared models
    criteria: list[CoverageCriterion] = []
    for c in result.criteria:
        span = SourceSpan(
            span_id=f"policy_{c.criterion_id}",
            source_type=SourceType.POLICY,
            document_title=result.policy_title,
            text=c.verbatim_quote,
            location=c.location,
        )
        criteria.append(
            CoverageCriterion(
                criterion_id=c.criterion_id,
                description=c.description,
                source_span=span,
            )
        )

    return PolicyReaderResponse(
        criteria=criteria,
        policy_title=result.policy_title,
    )


# ═══════════════════════════════════════════════════════════════
#  uAgents wiring
# ═══════════════════════════════════════════════════════════════

agent = Agent(
    name="policy_reader",
    seed=os.environ.get("AGENT_SEED_POLICY_READER", "policy-reader-dev-seed"),
)


@agent.on_message(model=PolicyReaderRequest)
async def handle_policy_request(
    ctx: Context, sender: str, msg: PolicyReaderRequest
) -> None:
    """Handle an incoming PolicyReaderRequest."""
    ctx.logger.info(f"Policy Reader: extracting criteria for '{msg.treatment_name}'")

    policy_text = fetch_policy_text(msg.policy_text)
    response = extract_criteria(policy_text, msg.treatment_name)

    ctx.logger.info(f"Policy Reader: extracted {len(response.criteria)} criteria")
    await ctx.send(sender, response)


# ═══════════════════════════════════════════════════════════════
#  Smoke test — run directly against the flagship fixture
# ═══════════════════════════════════════════════════════════════

if __name__ == "__main__":
    from dotenv import load_dotenv

    load_dotenv()

    if "ANTHROPIC_API_KEY" not in os.environ:
        print("ERROR: ANTHROPIC_API_KEY not set. Export it or add to .env")
        sys.exit(1)

    # Use the Aetna Medicaid GLP-1 policy — richest criteria set,
    # best match for the flagship denial ("insufficient documentation
    # of prior therapy failure").
    fixture_path = Path(__file__).resolve().parent.parent / "data" / "policies" / "aetna_glp1_medicaid.md"

    if not fixture_path.exists():
        print(f"ERROR: fixture not found at {fixture_path}")
        sys.exit(1)

    policy_text = fixture_path.read_text(encoding="utf-8")
    treatment = "semaglutide (Ozempic) 1.0mg weekly"

    print("Policy Reader — smoke test")
    print("=" * 60)
    print(f"  Fixture:   {fixture_path.name}")
    print(f"  Treatment: {treatment}")
    print(f"  Policy text length: {len(policy_text)} chars")
    print()

    response = extract_criteria(policy_text, treatment)

    print(f"  Policy title: {response.policy_title}")
    print(f"  Criteria extracted: {len(response.criteria)}")
    print()

    for c in response.criteria:
        print(f"  [{c.criterion_id}] {c.description}")
        print(f"    Location: {c.source_span.location}")
        print(f"    Quote:    \"{c.source_span.text}\"")
        print()

    # Sanity checks — these criteria must appear for the prompt to be
    # considered calibrated against the flagship case.
    descriptions_lower = " ".join(c.description.lower() for c in response.criteria)
    expected_signals = [
        ("T2DM diagnosis", ["t2dm", "type 2 diabetes", "diabetes mellitus"]),
        ("A1c / lab threshold", ["a1c", "a1c", "hba1c", "6.5", "plasma glucose"]),
        ("Prior metformin", ["metformin"]),
    ]

    print("-" * 60)
    print("Sanity checks:")
    all_ok = True
    for label, keywords in expected_signals:
        found = any(kw in descriptions_lower for kw in keywords)
        status = "PASS" if found else "MISS"
        if not found:
            all_ok = False
        print(f"  {status}  {label}")

    print()
    if all_ok:
        print("All sanity checks passed.")
    else:
        print("WARNING: some expected criteria not detected — prompt may need tuning.")
