"""
One-shot script: read data/citations.json, embed each entry via AWS Bedrock,
upsert into greenlight.citations collection in MongoDB.

Idempotent: re-running replaces existing docs by citation slug. Re-run after
changing the embedding model to refresh all vectors.

Usage:
    python scripts/ingest_citations.py
"""

from __future__ import annotations

import json
import os
import time
from datetime import datetime, timezone
from pathlib import Path

import boto3
import certifi
from dotenv import load_dotenv
from pymongo import MongoClient, UpdateOne


REPO_ROOT = Path(__file__).resolve().parent.parent
CITATIONS_PATH = REPO_ROOT / "data" / "citations.json"
DB_NAME = "greenlight"
COLL_NAME = "citations"


def embed(bedrock_client, model_id: str, text: str) -> list[float]:
    resp = bedrock_client.invoke_model(
        modelId=model_id,
        body=json.dumps({"inputText": text}),
        contentType="application/json",
        accept="application/json",
    )
    body = json.loads(resp["body"].read())
    return body["embedding"]


def main() -> None:
    load_dotenv(REPO_ROOT / ".env")

    region = os.environ["AWS_REGION"]
    model_id = os.environ["EMBEDDING_MODEL_ID"]
    mongo_uri = os.environ["MONGODB_URI"]

    bedrock = boto3.client(
        "bedrock-runtime",
        region_name=region,
        aws_access_key_id=os.environ["AWS_ACCESS_KEY_ID"],
        aws_secret_access_key=os.environ["AWS_SECRET_ACCESS_KEY"],
    )
    mongo = MongoClient(mongo_uri, tlsCAFile=certifi.where())
    coll = mongo[DB_NAME][COLL_NAME]

    citations = json.loads(CITATIONS_PATH.read_text())
    print(f"Loaded {len(citations)} citations from {CITATIONS_PATH.relative_to(REPO_ROOT)}")
    print(f"Embedding with {model_id} in {region}...")
    print()

    t0 = time.time()
    ops: list[UpdateOne] = []
    dim: int | None = None
    now_iso = datetime.now(timezone.utc).isoformat()

    for c in citations:
        text = f"{c['title']}\n\n{c['abstract']}"
        embedding = embed(bedrock, model_id, text)

        if dim is None:
            dim = len(embedding)
        elif len(embedding) != dim:
            raise RuntimeError(
                f"Inconsistent embedding dimension for {c['id']}: "
                f"got {len(embedding)}, expected {dim}"
            )

        doc = {
            **c,
            "embedded_text": text,
            "embedding": embedding,
            "embedding_model": model_id,
            "embedded_at": now_iso,
        }
        ops.append(UpdateOne({"id": c["id"]}, {"$set": doc}, upsert=True))
        print(f"  ok  {c['id']:<32} dim={len(embedding)}")

    result = coll.bulk_write(ops)
    elapsed = time.time() - t0

    print()
    print(f"Done in {elapsed:.1f}s")
    print(f"  collection:      {DB_NAME}.{COLL_NAME}")
    print(f"  upserted (new):  {result.upserted_count}")
    print(f"  modified (existing): {result.modified_count}")
    print(f"  matched total:   {result.matched_count}")
    print(f"  embedding model: {model_id}")
    print(f"  dimension:       {dim}")
    print()
    print(f"Final count in {DB_NAME}.{COLL_NAME}: {coll.count_documents({})}")


if __name__ == "__main__":
    main()
