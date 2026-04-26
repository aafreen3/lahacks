"""Literature Retriever Agent.

Takes a treatment + diagnosis, uses Claude to generate targeted search
queries with tag filters, calls the vector-search layer, deduplicates,
and returns top citations as shared Citation objects.

Pure retrieval logic lives in ``retrieve_literature()``; the uAgents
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
    Citation,
    LiteratureRequest,
    LiteratureResponse,
    SourceType,
)
from shared.retrieval import RetrievedChunk, search  # noqa: E402


# ═══════════════════════════════════════════════════════════════
#  Tag vocabulary — loaded once from the canonical corpus
# ═══════════════════════════════════════════════════════════════

_CITATIONS_PATH = Path(__file__).resolve().parent.parent / "data" / "citations.json"


def _load_tag_vocabulary() -> list[str]:
    """Extract the unique relevant_for tags from data/citations.json."""
    if not _CITATIONS_PATH.exists():
        return []
    with open(_CITATIONS_PATH, encoding="utf-8") as f:
        corpus = json.load(f)
    tags: set[str] = set()
    for entry in corpus:
        tags.update(entry.get("relevant_for", []))
    return sorted(tags)


_TAG_VOCAB: list[str] = _load_tag_vocabulary()


# ═══════════════════════════════════════════════════════════════
#  LLM response model for query construction
# ═══════════════════════════════════════════════════════════════

class _SearchQuery(BaseModel):
    """One search query with tag filters."""
    query: str
    tags: list[str]
    rationale: str  # why this query targets useful evidence


class _QueryPlan(BaseModel):
    """LLM-generated set of 1-3 targeted search queries."""
    queries: list[_SearchQuery]


# ═══════════════════════════════════════════════════════════════
#  Query construction prompt
# ═══════════════════════════════════════════════════════════════

_SYSTEM_PROMPT = """\
You are a clinical literature search strategist supporting a prior-
authorization appeal.  Given a treatment, diagnosis, and optional context,
propose 1-3 targeted search queries that will surface the strongest
supporting evidence for the appeal letter.

For each query:
1. Write a natural-language search string optimised for semantic
   similarity against a corpus of clinical trial abstracts and guideline
   summaries.
2. Pick 1-3 relevant tags from the AVAILABLE TAG VOCABULARY below to
   scope the search.  Use ONLY tags from this list — do not invent new
   ones.
3. Briefly explain why this query targets useful evidence.

Aim for diversity across queries:
- One query for efficacy / outcome trial data
- One for guideline recommendations supporting the treatment
- One for safety / comparative effectiveness (if relevant)

Keep queries concise (1-2 sentences max).  The search engine is semantic,
not keyword-based — phrase queries as natural clinical questions.\
"""


def _build_query_plan(
    treatment: str,
    diagnosis: str,
    context: str | None = None,
) -> _QueryPlan:
    """Ask Claude to generate targeted retrieval queries + tag filters."""
    context_block = f"\nAdditional context: {context}" if context else ""

    user_prompt = (
        f"Treatment: {treatment}\n"
        f"Diagnosis: {diagnosis}"
        f"{context_block}\n\n"
        f"AVAILABLE TAG VOCABULARY:\n{json.dumps(_TAG_VOCAB)}"
    )

    return llm_call(
        system=_SYSTEM_PROMPT,
        user=user_prompt,
        response_model=_QueryPlan,
        model="claude-haiku-4-5-20251001",
    )


# ═══════════════════════════════════════════════════════════════
#  Chunk → Citation mapping
# ═══════════════════════════════════════════════════════════════

def _source_type_from_tags(tags: list[str]) -> str:
    """Infer SourceType from a chunk's relevant_for tags."""
    if "guideline" in tags:
        return SourceType.GUIDELINE
    return SourceType.PUBMED


def _chunk_to_citation(chunk: RetrievedChunk) -> Citation:
    """Map a RetrievedChunk to the shared Citation model.

    Note: Citation doesn't have authors/year/journal/url fields.
    We pack the full bibliographic reference into ``reference`` and
    use ``supporting_quote`` for the abstract text.  This is a known
    gap — see report.
    """
    return Citation(
        citation_id=chunk.source_id,
        source_type=_source_type_from_tags(chunk.relevant_for),
        title=chunk.title,
        reference=(
            f"PMID:{chunk.pubmed_id} | "
            f"{chunk.authors} "
            f"{chunk.journal}"
        ),
        supporting_quote=chunk.text,
    )


# ═══════════════════════════════════════════════════════════════
#  Core retrieval logic
# ═══════════════════════════════════════════════════════════════

_DEFAULT_K = 5


def retrieve_literature(
    treatment: str,
    diagnosis: str,
    context: str | None = None,
    k: int = _DEFAULT_K,
) -> tuple[LiteratureResponse, _QueryPlan]:
    """Generate search queries, run retrieval, dedupe, return Citations.

    Returns both the LiteratureResponse (for the pipeline) and the
    QueryPlan (for debugging / smoke-test printing).
    """
    # Step 1: LLM generates targeted queries + tag filters
    plan = _build_query_plan(treatment, diagnosis, context)

    # Step 2: Run each query through vector search
    all_chunks: dict[str, RetrievedChunk] = {}  # keyed by source_id, keep highest score
    for sq in plan.queries:
        try:
            results = search(
                query=sq.query,
                k=k,
                tags=sq.tags if sq.tags else None,
            )
        except NotImplementedError:
            raise  # let caller handle gracefully
        for chunk in results:
            existing = all_chunks.get(chunk.source_id)
            if existing is None or chunk.score > existing.score:
                all_chunks[chunk.source_id] = chunk

    # Step 3: Sort by score descending, take top-k
    ranked = sorted(all_chunks.values(), key=lambda c: c.score, reverse=True)[:k]

    # Step 4: Map to Citation objects
    citations = [_chunk_to_citation(chunk) for chunk in ranked]

    return LiteratureResponse(citations=citations), plan


# ═══════════════════════════════════════════════════════════════
#  uAgents wiring
# ═══════════════════════════════════════════════════════════════

agent = Agent(
    name="literature_retriever",
    seed=os.environ.get("AGENT_SEED_LITERATURE", "literature-retriever-dev-seed"),
)


@agent.on_message(model=LiteratureRequest)
async def handle_literature_request(
    ctx: Context, sender: str, msg: LiteratureRequest
) -> None:
    """Handle an incoming LiteratureRequest."""
    ctx.logger.info(
        f"Literature Retriever: searching for {msg.treatment} / {msg.diagnosis}"
    )

    try:
        response, plan = retrieve_literature(msg.treatment, msg.diagnosis)
        ctx.logger.info(
            f"Literature Retriever: returning {len(response.citations)} citations "
            f"from {len(plan.queries)} queries"
        )
        await ctx.send(sender, response)
    except NotImplementedError:
        ctx.logger.warning(
            "Literature Retriever: search() not implemented — returning empty"
        )
        await ctx.send(sender, LiteratureResponse(citations=[]))


# ═══════════════════════════════════════════════════════════════
#  Smoke test
# ═══════════════════════════════════════════════════════════════

if __name__ == "__main__":
    from dotenv import load_dotenv

    load_dotenv()

    if "ANTHROPIC_API_KEY" not in os.environ:
        print("ERROR: ANTHROPIC_API_KEY not set. Export it or add to .env")
        sys.exit(1)

    treatment = "semaglutide (Ozempic) 1.0mg weekly"
    diagnosis = "Type 2 diabetes mellitus, inadequately controlled on metformin + sulfonylurea"

    print("Literature Retriever — smoke test")
    print("=" * 60)
    print(f"  Treatment: {treatment}")
    print(f"  Diagnosis: {diagnosis}")
    print(f"  Tag vocabulary: {_TAG_VOCAB}")
    print()

    # Step 1: Generate query plan (always works — just LLM)
    print("  Generating search queries...")
    plan = _build_query_plan(treatment, diagnosis)

    print(f"  Generated {len(plan.queries)} queries:")
    for i, sq in enumerate(plan.queries, 1):
        print(f"\n  Query {i}: \"{sq.query}\"")
        print(f"    Tags: {sq.tags}")
        print(f"    Rationale: {sq.rationale}")

    # Step 2: Try search — may raise NotImplementedError
    print()
    print("-" * 60)
    try:
        response, _ = retrieve_literature(treatment, diagnosis)
        print(f"  Retrieved {len(response.citations)} citations:")
        for c in response.citations:
            print(f"\n  [{c.citation_id}] {c.title[:70]}...")
            print(f"    Type: {c.source_type}")
            print(f"    Ref:  {c.reference[:80]}...")
            print(f"    Quote: \"{c.supporting_quote[:100]}...\"")
    except NotImplementedError:
        print("  search() not yet implemented — queries above are the contract handoff.")
        print("  Person B: implement agents/shared/retrieval.py to unblock.")
        print()
        print("  Exiting cleanly.")
