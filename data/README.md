# `data/` — fixtures and conventions

This directory holds every fixture the agents read from: synthetic patient charts, denial letters, payer policies, and the literature citation corpus. The schemas and ID rules in this file are **locked**. The Verifier agent's correctness depends on every fact tracing back to a stable ID, so changes here cascade into broken references everywhere.

If you need to break a rule in this file, raise it in team chat first.

---

## ID scheme (locked)

Every clinical fact in a chart, every coverage criterion in a policy, and every citation in the literature corpus carries a stable, prefixed ID. The Letter Drafter quotes these IDs as `source_id` on every claim it writes. The Verifier looks each one up.

There are two ID styles, depending on what's being identified:

**Numeric (chart facts) — zero-padded, monotonic, opaque, hyphen-separated.**

| Prefix | Used for | Example |
|---|---|---|
| `pt-{nnn}` | patient record | `pt-001` |
| `prob-{nnn}` | problem list entry | `prob-003` |
| `med-{nnn}` | medication | `med-002` |
| `lab-{nnn}` | lab result | `lab-014` |
| `vital-{nnn}` | vital sign (BMI, weight, BP, etc.) | `vital-006` |
| `note-{nnn}` | clinical note | `note-002` |
| `enc-{nnn}` | encounter | `enc-001` |

**Policy criteria — underscore-separated, two-digit, emitted by the Policy Reader.**

| Prefix | Used for | Example |
|---|---|---|
| `crit_{nn}` | coverage criterion extracted by the Policy Reader | `crit_04`, `crit_08` |

(The criterion convention diverged from the chart convention because Person A's Policy Reader settled on `crit_NN` during integration. Denial letters and verifier outputs follow suit; the Verifier resolves either against the runtime `source_registry`.)

**Slug (citations only) — kebab-case, semantic.** Citations have natural human-meaningful identifiers (trial acronyms, guideline shortcodes, first-author/year). Using them lets the Letter Drafter write `(SUSTAIN 6, sustain-6)` in the appeal — which reads cleanly to a human reviewer — instead of an opaque `cite-004`.

| Pattern | Used for | Examples |
|---|---|---|
| `{slug}` | literature citation (in `citations.json`) | `sustain-6`, `pioneer-6`, `ada-soc-2024-pharmacologic`, `drucker-2018-mechanism` |

Suggested slug forms:
- Trial: `{trial-name}-{number}` → `sustain-1`, `surpass-2`
- Guideline: `{org}-{type}-{year}` → `ada-soc-2024-pharmacologic`, `aace-ccp-2022`
- Review/meta: `{first-author}-{year}-{shorttype}` → `sattar-2021-meta`, `drucker-2018-mechanism`

Rules (apply to both styles):
- **Numeric IDs are three-digit zero-padded**, monotonic per case (or per policy).
- **Slug IDs are kebab-case**, lowercase, ASCII only, no spaces or underscores.
- **Never reused**, never renumbered. If a record is removed from a chart, its ID is retired — the next addition uses the next number. If a citation is removed, its slug is not reused.
- Numeric IDs are **scoped to the file they live in**. `lab-001` in `flagship_t2dm.json` and `lab-001` in `case2_t2dm_clean.json` are unrelated. The case wrapper makes the namespace unambiguous.
- Citation slugs are **globally unique within `citations.json`** — there is only one corpus.
- The chart's own `pt-{nnn}` is the implicit case identifier for every other ID in that file.

---

## Files in this directory

```
data/
├── README.md                           # this file (conventions)
├── citations_README.md                 # citation corpus schema + tag vocabulary
├── citations.json                      # 12 PubMed/guideline entries
├── flagship_case_notes.md              # demo narrative — read before editing flagship chart
├── synthetic_charts/
│   └── flagship_t2dm.json              # primary demo case
├── denial_letters/
│   └── flagship_denial.json            # Aetna Better Health denial of semaglutide
├── policies/                           # real public payer policies (PDF + parsed .md)
│   ├── aetna_glp1_medicaid.{pdf,md}    # canonical for the flagship demo
│   ├── uhc_glp1_2025.{pdf,md}
│   └── cigna_glp1_ip0701.{pdf,md}
└── fixtures/                           # gold-standard agent outputs for testing
    ├── policy_reader_flagship.json
    ├── clinical_extractor_flagship.json
    ├── literature_retriever_flagship.json
    ├── letter_drafter_flagship.json
    ├── letter_drafter_flagship_planted.json
    └── verifier_flagship_planted.json
```

**Naming convention:** `{caseslug}_{disease}.json` for charts, `{caseslug}_denial.json` for denials. The slug links the pair.

---

## Chart JSON shape (locked)

Every chart in `synthetic_charts/` has these top-level keys. Sections may be empty arrays; the keys themselves are required so parsers can rely on them.

```json
{
  "patient": {
    "id": "pt-001",
    "mrn": "MRN-FLAGSHIP-001",
    "name": "John Sample",
    "age": 54,
    "sex": "M",
    "dob": "1971-08-12"
  },
  "problem_list": [
    {
      "id": "prob-001",
      "code": "E11.9",
      "code_system": "ICD-10",
      "description": "Type 2 diabetes mellitus without complications",
      "onset_date": "2022-03-15",
      "status": "active"
    }
  ],
  "medications": [
    {
      "id": "med-001",
      "name": "metformin",
      "dose": "1000 mg",
      "route": "PO",
      "frequency": "BID",
      "start_date": "2025-07-01",
      "status": "active"
    }
  ],
  "lab_results": [
    {
      "id": "lab-001",
      "name": "Hemoglobin A1c",
      "loinc": "4548-4",
      "value": 8.7,
      "unit": "%",
      "date": "2026-04-10",
      "reference_range": "<7.0"
    }
  ],
  "vital_signs": [
    {
      "id": "vital-001",
      "name": "BMI",
      "value": 34.0,
      "unit": "kg/m2",
      "date": "2026-04-10"
    }
  ],
  "clinical_notes": [
    {
      "id": "note-001",
      "author": "Dr. Smith, MD",
      "specialty": "Endocrinology",
      "date": "2026-04-10",
      "type": "Progress note",
      "format": "SOAP",
      "text": "54M w/ T2DM, obesity, presents for f/u..."
    }
  ]
}
```

Notes for agents reading this:
- Dates are `YYYY-MM-DD` strings.
- Lab values are numeric (`8.7`, not `"8.7"`). Units are separate.
- The full SOAP body lives in `clinical_notes[i].text` — the Clinical Extractor scans free text here for evidence.

---

## Denial letter JSON shape (locked)

```json
{
  "case_slug": "flagship",
  "patient_ref": "pt-001",
  "treatment_requested": {
    "name": "semaglutide (Ozempic)",
    "dose": "1.0 mg weekly",
    "code": "J3490",
    "code_system": "HCPCS"
  },
  "payer": "Aetna Better Health",
  "policy_id": "ABHCP-GLP1-SEM-2024",
  "policy_version": "2024.01",
  "denial_date": "2026-04-22",
  "appeal_deadline": "2026-05-22",
  "cited_criteria_unmet": ["crit_04", "crit_08"],
  "denial_reason_text": "..."
}
```

`cited_criteria_unmet` references `crit_NN` IDs the Policy Reader emits when it parses the linked policy. The policy referenced here is `data/policies/aetna_glp1_medicaid.md`.

---

## Claims shape (locked, lives in MongoDB)

The Letter Drafter writes a `claims[]` array alongside the letter body. Each claim:

```json
{
  "text": "Patient has had documented A1c above target despite 9 months of metformin and glipizide.",
  "source_id": "lab-001",
  "verified": false
}
```

- `text` — the human-readable factual statement.
- `source_id` — exactly one ID from this scheme. If a claim cites multiple sources, the Drafter splits it into multiple claims.
- `verified` — set by the Verifier. `false` until verified, `true` if the source resolves and supports the text, never written as `true` by the Drafter itself.

The Verifier refuses to ship a letter with any `verified: false` claim. That refusal is the demo.

---

## Append-only rule

Once a fixture file is committed, **add** but do not **renumber** or **remove** IDs. If a chart needs corrections:

- ✅ Add new entries with the next available IDs.
- ✅ Mark a stale entry's `status: "inactive"` or add an `obsoleted_at` field.
- ❌ Do not change `lab-003`'s value in place if any letter or test references it.
- ❌ Do not delete a record and shift the rest down.

The reason: agent runs persisted to MongoDB reference these IDs. Renumbering invalidates the audit trail.

---

## The verifier moat — what the demo actually shows

The flagship chart (`synthetic_charts/flagship_t2dm.json`) is deliberately *not* exhaustive — it omits documented lifestyle intervention and various secondary details. But the Verifier's value isn't tied to one specific gap. In live runs, the Letter Drafter consistently overreaches in different ways (misstating SUSTAIN trial numbers, fabricating weight-loss metrics, citing literature IDs that don't exist, over-elaborating patient history). The Verifier catches each of these against the actual extracted spans and refuses to ship.

Concrete examples of catches across runs are in `data/fixtures/verifier_flagship_planted.json`.

**Before editing the flagship chart, read `flagship_case_notes.md`** for the design intent and the forbidden-word list.
