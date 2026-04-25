"""
Vector search over the citation corpus.

Public surface (locked contract — see team chat for rationale):
    - search(query, k, tags) -> list[RetrievedChunk]
    - RetrievedChunk (Pydantic model)

Embedding is handled internally so we cannot drift between ingest-side and
query-side embedding models. If you need to change the model, change it in
.env (EMBEDDING_MODEL_ID), re-run scripts/ingest_citations.py to refresh all
vectors, and recreate the Atlas Vector Search index with the new dimension.
"""

from __future__ import annotations

import json
import os
from functools import lru_cache

import boto3
import certifi
from dotenv import load_dotenv
from pydantic import BaseModel
from pymongo import MongoClient
from pymongo.collection import Collection

load_dotenv()

DB_NAME = "greenlight"
COLL_NAME = "citations"
INDEX_NAME = "citations_vector_index"
EMBEDDING_FIELD = "embedding"


class RetrievedChunk(BaseModel):
    source_id: str
    text: str
    score: float
    title: str
    authors: str
    year: int
    journal: str
    url: str
    pubmed_id: str
    relevant_for: list[str]


@lru_cache(maxsize=1)
def _bedrock_client():
    return boto3.client(
        "bedrock-runtime",
        region_name=os.environ["AWS_REGION"],
        aws_access_key_id=os.environ["AWS_ACCESS_KEY_ID"],
        aws_secret_access_key=os.environ["AWS_SECRET_ACCESS_KEY"],
    )


@lru_cache(maxsize=1)
def _citations_collection() -> Collection:
    client = MongoClient(os.environ["MONGODB_URI"], tlsCAFile=certifi.where())
    return client[DB_NAME][COLL_NAME]


def _embed(text: str) -> list[float]:
    resp = _bedrock_client().invoke_model(
        modelId=os.environ["EMBEDDING_MODEL_ID"],
        body=json.dumps({"inputText": text}),
        contentType="application/json",
        accept="application/json",
    )
    return json.loads(resp["body"].read())["embedding"]


def search(
    query: str,
    k: int = 5,
    tags: list[str] | None = None,
) -> list[RetrievedChunk]:
    """
    Top-k cosine-similarity search over the citation corpus.

    Args:
        query: free-text description of what to retrieve.
        k: number of results to return.
        tags: optional ANY-match filter on `relevant_for` (e.g. ["ascvd", "ckd"]).
            Returns only citations whose relevant_for contains at least one of these.
            Filtering requires `relevant_for` to be declared as a filter field in
            the Atlas Vector Search index.

    Returns:
        List of RetrievedChunk, descending by similarity score.
    """
    if not query.strip():
        raise ValueError("query must be non-empty")

    query_vec = _embed(query)

    vector_stage: dict = {
        "index": INDEX_NAME,
        "path": EMBEDDING_FIELD,
        "queryVector": query_vec,
        "numCandidates": max(k * 10, 50),
        "limit": k,
    }
    if tags:
        vector_stage["filter"] = {"relevant_for": {"$in": tags}}

    pipeline = [
        {"$vectorSearch": vector_stage},
        {
            "$project": {
                "_id": 0,
                "source_id": "$id",
                "text": "$embedded_text",
                "score": {"$meta": "vectorSearchScore"},
                "title": 1,
                "authors": 1,
                "year": 1,
                "journal": 1,
                "url": 1,
                "pubmed_id": 1,
                "relevant_for": 1,
            }
        },
    ]

    return [RetrievedChunk(**doc) for doc in _citations_collection().aggregate(pipeline)]


if __name__ == "__main__":
    print("Smoke test — requires Atlas Vector Search index 'citations_vector_index' to be Active.")
    print()

    queries = [
        ("semaglutide cardiovascular outcomes in type 2 diabetes", None),
        ("GLP-1 receptor agonist efficacy after metformin failure", None),
        ("guideline recommendations for GLP-1 in patients with established ASCVD", ["guideline", "ascvd"]),
    ]
    for q, tags in queries:
        print(f"Query: {q!r}  tags={tags}")
        try:
            for r in search(q, k=3, tags=tags):
                print(f"  [{r.score:.3f}] {r.source_id:<32} {r.title[:70]}")
        except Exception as e:
            print(f"  ERROR: {type(e).__name__}: {e}")
            print("  Likely cause: Atlas Vector Search index not yet created or still provisioning.")
        print()
