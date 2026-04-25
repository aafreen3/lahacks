"""Vector search over the citations corpus.

Owner: Person B.  Do NOT implement search() yourself — using a different
embedding model on ingest vs query is the #1 way Vector Search silently
breaks.  This placeholder exists only so imports resolve.
"""

from __future__ import annotations

from pydantic import BaseModel


class RetrievedChunk(BaseModel):
    source_id: str           # citation slug, e.g. "sustain-6"
    text: str                # "{title}\n\n{abstract}"
    score: float             # cosine similarity 0.0–1.0
    title: str
    authors: str
    year: int
    journal: str
    url: str
    pubmed_id: str
    relevant_for: list[str]


def search(
    query: str,
    k: int = 5,
    tags: list[str] | None = None,
) -> list[RetrievedChunk]:
    """Search the citations corpus by semantic similarity.

    Parameters
    ----------
    query : str
        Natural-language search query.
    k : int
        Number of top results to return.
    tags : list[str] | None
        ANY-match filter on ``relevant_for`` (e.g. ["ascvd", "ckd"]).

    Returns
    -------
    list[RetrievedChunk]
        Top-k results by cosine similarity, descending.
    """
    raise NotImplementedError(
        "Person B owns this; awaiting real implementation"
    )
