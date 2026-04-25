# Atlas Vector Search — manual setup walkthrough

> One-time setup. ~60 seconds of clicks + ~5 min of background provisioning.

This index makes the citation corpus searchable by semantic similarity instead of keyword. Until it exists and is in `Active` state, `agents/shared/retrieval.py` will fail with a "no such index" error.

## What you're about to create

| Setting | Value |
|---|---|
| Index type | **Atlas Vector Search** (NOT "Atlas Search" — different feature) |
| Database | `greenlight` |
| Collection | `citations` |
| Index name | `citations_vector_index` |
| Vector field path | `embedding` |
| Dimensions | `1024` (matches Titan Text Embeddings V2) |
| Similarity | `cosine` |
| Filter field | `relevant_for` (so we can pre-filter by tags before ranking) |

## The clicks

1. Open Atlas at https://cloud.mongodb.com and log in.
2. Pick the **GreenlightM0** cluster (you should land on it by default).
3. In the cluster view, click the **Atlas Search** tab (top of the page, between "Collections" and the other tabs). If you only see "Search" in a left sidebar, click that — same thing.
4. Click **Create Search Index**.
5. On the "Select your search type" screen, choose **Atlas Vector Search**, then click **Next**. Make sure it's the *Vector* one, not the regular Atlas Search — they look similar.
6. On the configuration screen, choose **JSON Editor**, then click **Next**.
7. Configuration form:
   - **Database and Collection** → expand `greenlight` → tick `citations`. (If you don't see `greenlight`, the ingest didn't run — ping me. It should be there with 12 documents.)
   - **Index Name** → type exactly: `citations_vector_index`
   - **Index definition (JSON)** → replace the placeholder JSON with:

```json
{
  "fields": [
    {
      "type": "vector",
      "path": "embedding",
      "numDimensions": 1024,
      "similarity": "cosine"
    },
    {
      "type": "filter",
      "path": "relevant_for"
    }
  ]
}
```

8. Click **Next**, review, then **Create Vector Search Index**.
9. You'll land on the index list. Status will say **Building** (or **Initial Sync**) for ~5 minutes. Refresh occasionally. When it flips to **Active**, you're done.

## Verify it works

Once status is **Active**, run from the repo root:

```bash
python agents/shared/retrieval.py
```

You should see three test queries return ranked citations, top-scoring ones for each query. If you see `IndexNotFoundError` or an empty result, the index isn't ready yet — wait 1–2 more minutes.

## Common gotchas

- **"Atlas Search" vs "Atlas Vector Search"** — these are two separate index types. If you accidentally created the wrong one, the `$vectorSearch` aggregation will fail. Delete the wrong index and recreate as Vector.
- **Dimension mismatch** — if the index is `768` or `1536` instead of `1024`, every query will return nothing because the vectors don't conform. Recreate.
- **Filter field missing** — if you skip the `relevant_for` filter block, the `tags=` argument in `search()` will silently return zero results. Recreate.
- **`greenlight` database not visible** — means `scripts/ingest_citations.py` didn't actually populate Mongo. Re-run it; the database is created lazily on first write.

## Why these settings

- **`cosine` similarity** is the standard for text embeddings — measures the angle between vectors, ignoring magnitude. Works for normalized embeddings (Titan v2 returns normalized vectors by default).
- **`numDimensions: 1024`** matches what Titan Text Embeddings V2 returns. Hardcoded in the ingest script and in `retrieval.py`'s implicit assumption — if you change embedding models, you change this number AND re-ingest.
- **`relevant_for` as filter field** lets the vector search pre-filter by tags before ranking, instead of post-filtering after — much faster on bigger corpora, no real difference at 12 docs but worth getting right.
