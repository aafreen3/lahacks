# `data/citations.json` — schema and taxonomy

The Literature Retriever agent reads this file as ground truth. **Every tag in `relevant_for` must come from the controlled vocabulary below.** Adding a new tag is fine; just document it here and update existing entries that should carry it. Avoid synonyms (e.g., do not add `t2dm` alongside `type_2_diabetes`) — the retriever's keyword filter and the embedding-based search both degrade when the same concept has multiple labels.

## Entry schema

```json
{
  "id": "stable-kebab-case-handle",
  "pubmed_id": "string of digits",
  "title": "exact PubMed title",
  "authors": "First A, Second B, Third C, et al.",
  "year": 2024,
  "journal": "Journal abbreviation. Year Month;Vol(Iss):Pages.",
  "abstract": "Verbatim or near-verbatim abstract from PubMed efetch. Structured headings (BACKGROUND/METHODS/RESULTS/CONCLUSIONS) preserved where present.",
  "url": "https://pubmed.ncbi.nlm.nih.gov/{pubmed_id}/",
  "relevant_for": ["tag1", "tag2"]
}
```

`id` is the durable handle used by the Verifier and the Letter Drafter to cite a source. Once an entry is referenced in a generated letter, **do not change its `id`** — that breaks audit trails. Adding fields (e.g., `doi`, `mesh_terms`) is fine; renaming or removing existing ones is not.

## `relevant_for` controlled vocabulary

### Conditions

| tag | meaning |
|---|---|
| `type_2_diabetes` | Type 2 diabetes mellitus |
| `obesity` | Obesity / adiposity-based chronic disease |
| `ckd` | Chronic kidney disease |
| `ascvd` | Atherosclerotic cardiovascular disease (established) |
| `cardiovascular_risk` | Broader CV risk / outcomes (use alongside `ascvd` when the citation is specifically about MACE, CV mortality, or HF outcomes) |
| `mash` | Metabolic dysfunction-associated steatohepatitis (formerly NASH) |
| `osa` | Obstructive sleep apnea |

### Treatments

| tag | meaning |
|---|---|
| `semaglutide` | Ozempic, Wegovy, Rybelsus |
| `tirzepatide` | Mounjaro, Zepbound |
| `liraglutide` | Victoza, Saxenda |
| `dulaglutide` | Trulicity |
| `glp1_class` | Apply to any citation that speaks to GLP-1 receptor agonists generally — class-effect findings, mechanism, meta-analyses |

### Evidence type

| tag | meaning |
|---|---|
| `rct` | Randomized controlled trial (any phase) |
| `guideline` | Society / regulatory guideline or consensus statement |
| `meta_analysis` | Systematic review and/or meta-analysis |
| `mechanism_review` | Narrative or scoping review of pharmacology / mechanism |

## Source notes for the Verifier

- All 12 abstracts were pulled from NCBI's E-utilities efetch endpoint (`https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=pubmed&id={pmid}&rettype=abstract`). The PMIDs are verified against PubMed as of 2026-04-25.
- Where the PubMed abstract is structured (BACKGROUND / METHODS / RESULTS / CONCLUSIONS), the structure is preserved in the `abstract` field.
- `ada-soc-2024-pharmacologic` has only a brief PubMed abstract because ADA Standards of Care chapters are guideline statements rather than original research; the `abstract` field is supplemented with a one-sentence summary of the chapter's scope. Letter Drafter should rely on this entry for *citing the recommendation*, not for quoting numeric findings.
- `aace-ccp-2022` is the guideline cited by the **UnitedHealthcare GLP-1 PA policy** (Program 2025 P 1332-7). Cross-referencing UHC's own cited guideline back at them in the appeal letter is the strongest demo move — the Verifier loop closes cleanly because the source is named in the policy itself.
- `aace-obesity-2025` is cited by the **Cigna IP0701 employer-plan policy** for related framing.

## When to add a citation vs. write a new tag

Add a new entry when there's a high-leverage paper missing for a *new clinical scenario* (e.g., adding `mash` cases requires Resmetirom or semaglutide-MASH evidence). Add a new *tag* only when an existing citation truly needs to surface for a query that none of the current tags would capture. Keep this taxonomy small — under ~25 tags total. Beyond that, the retriever's keyword filter starts hiding more than it helps.
