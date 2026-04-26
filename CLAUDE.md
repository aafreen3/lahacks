# CLAUDE.md

This file is the project context for Claude Code. Keep it short, current, and useful. Update the **Decisions Log** every time we make a non-obvious call.

---

## Project: Greenlight (working title)

A multi-agent system that reads a denied prior authorization, the patient chart, and the payer's coverage policy, and generates a fully cited appeal letter ready to send. Built for LA Hacks 2026 — Catalyst for Care track.

**The bet:** prior auth is the most universally hated workflow in American medicine. 16 hours/week per doctor. 33% of physicians report PA leading to serious adverse events. The architecture is multi-agent because PA genuinely decomposes into specialist roles, not because multi-agent is trendy.

**Demo north star:** chart + denial dropped in → 90 seconds → polished, cited appeal letter renders. A judge can hand us a fresh synthetic case at the booth and we generate a credible appeal in under two minutes.

---

## Architecture

Five specialist agents + one orchestrator, all built on the uAgents framework and registered on Agentverse via Mailbox.

```
                    ┌─────────────────┐
                    │   Orchestrator  │  ← entry point, ASI:One chat protocol
                    └────────┬────────┘
                             │
       ┌──────────┬──────────┼──────────┬──────────┐
       ▼          ▼          ▼          ▼          ▼
  ┌─────────┐ ┌────────┐ ┌────────┐ ┌────────┐ ┌─────────┐
  │ Policy  │ │Clinical│ │Literat.│ │ Letter │ │Verifier │
  │ Reader  │ │Extract.│ │Retriev.│ │Drafter │ │         │
  └─────────┘ └────────┘ └────────┘ └────────┘ └─────────┘
       │          │          │          │          │
       └──────────┴──────────┴──────────┴──────────┘
                       all read/write
                            ▼
                    ┌──────────────┐
                    │  MongoDB     │  cases, audit log, letters, outcomes
                    └──────────────┘
```

**Agent contracts (all use `uagents.Model` for messages):**

| Agent | Input | Output |
|---|---|---|
| Policy Reader | Payer policy PDF/URL + treatment name | List of structured coverage criteria with source spans |
| Clinical Extractor | Patient chart (FHIR-lite JSON) + criteria list | Per-criterion evidence map with chart pointers |
| Literature Retriever | Treatment + diagnosis | Curated supporting citations (PubMed IDs, guideline refs) |
| Letter Drafter | Criteria + evidence + citations + denial reason | Draft letter + a list of factual claims it makes |
| Verifier | Letter claims + all source materials | Per-claim grounded/ungrounded verdict; refuses to ship if any ungrounded |

The verifier is non-negotiable. Healthcare hallucination = patient harm. Every claim in the letter must trace to a source span. If verification fails, the system surfaces the gap to the human, it does not ship the letter.

---

## Stack

- **Agents:** Python 3.11+, `uagents`, `uagents-core`, registered on Agentverse via Mailbox
- **LLM:** Anthropic Claude (primary, via `anthropic` SDK). At least one agent additionally exposes ASI:One chat protocol for discoverability via ASI:One chat.
- **Storage:** MongoDB Atlas (cases, audit logs, letters, payer templates, outcomes). Atlas Vector Search for the literature retrieval index.
- **Web:** Next.js (App Router), Tailwind, shadcn/ui. Dark mode default.
- **Voice (MVP 3):** ElevenLabs for peer-to-peer briefing playback and phone-tree narration.
- **Deploy:** Vercel for the web app initially; consider Vultr if MLH credit math works out. Agents run locally during the hackathon via Mailbox — no public infra required.

---

## Repo layout

```
cleared/
├── CLAUDE.md                    # this file
├── README.md                    # public-facing; includes Innovation Lab badge
├── .env.example
├── agents/
│   ├── policy_reader.py
│   ├── clinical_extractor.py
│   ├── literature_retriever.py
│   ├── letter_drafter.py
│   ├── verifier.py
│   ├── orchestrator.py
│   └── shared/
│       ├── models.py            # uAgents Model classes (request/response schemas)
│       ├── llm.py               # Claude/ASI:One wrappers
│       └── chat_protocol.py     # ASI:One chat protocol helpers
├── data/
│   ├── synthetic_charts/        # 3-5 synthetic patient charts as JSON
│   ├── policies/                # 2-3 real public payer policy PDFs
│   ├── denial_letters/          # synthetic denials tied to charts
│   └── citations.json           # curated PubMed/guideline corpus for MVP 1
├── src/                         # Next.js app
│   ├── app/
│   ├── components/
│   ├── lib/
│   └── package.json
└── docs/
    ├── architecture.png         # the diagram for the demo
    └── agent_addresses.md       # registered Agentverse addresses
```

---

## Conventions

**Code style.** Python: type hints required on all agent message handlers and shared utilities. Black + ruff. TS: strict mode on, no `any` without a `// reason:` comment. Prefer pure functions in `shared/`; agents themselves are thin wrappers around handlers.

**Secrets.** `.env` only, never committed. `.env.example` lists every variable with a placeholder. If you add a new env var, add it to both `.env.example` and this file's "Environment" section in the same commit.

**Agent seeds.** Each agent's address is deterministically derived from its seed phrase. Never change a seed once an agent is registered on Agentverse — it breaks every cross-agent reference. Seeds live in `.env`, never in code.

**Message schemas.** All inter-agent messages are `uagents.Model` classes defined in `agents/shared/models.py`. Adding a field is fine; renaming or removing one means coordinating with every agent that uses it.

**Citations.** Every factual claim the letter makes must carry a source ID that resolves to either (a) a span in the patient chart, (b) a span in the payer policy, or (c) a citation in `data/citations.json`. The Verifier enforces this. No exceptions.

**Testing.** No formal test suite for the hackathon. Instead: each agent has a `__main__` block that runs it against a known fixture from `data/` and prints the result. If your agent's `python agents/foo.py` doesn't produce sane output, the agent is broken.

**GIT.** DO NOT EVER COMMIT TO GITHUB. We will manage that ourselves.

---

## Environment

Required `.env` variables (mirror in `.env.example`):

```
ANTHROPIC_API_KEY=
ASI_ONE_API_KEY=
MONGODB_URI=
ELEVENLABS_API_KEY=                # MVP 3 only

AGENT_SEED_ORCHESTRATOR=
AGENT_SEED_POLICY_READER=
AGENT_SEED_CLINICAL_EXTRACTOR=
AGENT_SEED_LITERATURE=
AGENT_SEED_DRAFTER=
AGENT_SEED_VERIFIER=
```

Generate seeds once with any long random phrase. Treat them like passwords.

---

## Claude Code usage notes

- **Default model is Sonnet.** Switch to Opus only for architectural reasoning or gnarly debugging. Most agent code is Sonnet-tier work.
- **`/clear` between unrelated tasks.** Cheap, instant, frees context.
- **`/compact` at milestone boundaries** — after data plumbing is done, before starting the verifier, etc. Don't compact mid-implementation.
- **Keep MCPs minimal.** Each MCP description eats from the 200k context window. For this project: GitHub + filesystem are enough. Don't enable Supabase/Vercel/etc. unless we're actively using them.
- **When unsure, search before assuming.** uAgents and Agentverse APIs change quickly; verify against current docs rather than relying on training data.

---

## MVP status

- [ ] **MVP 1 — Core appeal pipeline.** All 5 agents working end-to-end on the flagship case. Verifier catches a planted ungrounded claim. Target: end of Day 1.
- [ ] **MVP 2 — Platform.** Dashboard with queue view, per-case detail, citation hover, audit trail, hours-saved counter. Target: Day 2 morning.
- [ ] **MVP 3 — Voice (peer-to-peer briefing or phone-tree navigator).** ElevenLabs. Target: Day 2 afternoon. Cut if MVP 2 polish needs the time.
- [ ] **Demo recording + Devpost submission.** Target: last 4 hours, hard stop on new features.

---

## Flagship demo case

**Patient:** 54M, T2DM, BMI 34, A1c 8.7 despite metformin + glipizide for 9 months.
**Treatment:** Semaglutide (Ozempic) 1.0mg weekly.
**Denial reason (Medicare Advantage plan):** "Insufficient documentation of prior therapy failure per coverage criteria."
**Why this case:** topical, criteria are concrete (diagnosis, BMI, A1c thresholds, prior therapy duration), every judge has heard the GLP-1 PA story, the policy PDF is publicly available.

Backup case: oncology pre-auth for an off-label use with strong NCCN guideline support. Higher emotional weight, harder to build.

---

## Sponsor hits we're targeting

In priority order. Update with status as we lock each one in.

| Sponsor | Status | Notes |
|---|---|---|
| Catalyst for Care (track) | planned | submission target |
| Cognition Challenge | planned | lead with multi-agent + verifier framing |
| Agentverse main track | planned | all 5 agents registered, ASI:One chat protocol on orchestrator, Innovation Lab badge in README |
| Arista Connect the Dots | planned | framing-only |
| MLH MongoDB Atlas | planned | use Atlas Vector Search for citation retrieval |
| MLH ElevenLabs | tentative | depends on MVP 3 landing |
| Best Social Impact | planned | lead Devpost submission with patient-harm stats |
| MLH GoDaddy domain | TODO | register domain Day 1 morning |
| Figma Make | tentative | mock dashboard before building, screen-record |
| MLH Gemma | tentative | use for one lighter agent if time |
| Sponsormaxxing | passive | falls out if we hit 5+ |

---

## Decisions log

Append-only. One line per decision. Keeps us from re-litigating things at hour 28.

- Unified `SourceSpan` type for both policy spans and chart pointers; discriminated by `source_type` field. Avoids duplicate types, simpler for UI hover resolution.                                            
- `patient_summary` flows from ClinicalExtractor → LetterDrafter. Drafter shouldn't have to re-parse raw chart JSON just to write "54-year-old male with..."
- Keep both `sections[]` and `full_letter` on LetterDraftResponse/AppealResponse. Sections for structured UI rendering, full_letter for copy/paste and PDF export. UI can ignore sections if it just wants the blob.
- Keep `ungrounded_count` on VerifierResponse. One fewer client-side computation, and it's useful for dashboard summary stats without deserializing the full verdicts array.
- Keep `policy_title` on PolicyReaderResponse. The letter and the citation panel both need to reference the policy by name.
- Verifier checks against extracted spans, not raw documents. Cheaper, faster, and validates what the pipeline actually extracted. Acceptable tradeoff for a hackathon; a production system might re-read raw docs.
- `llm.call()` is synchronous. Async wrapper added only if we hit a bottleneck. uAgents handlers work fine with sync calls.
- Used an intermediate pure-pydantic model (`_ExtractionResult / _CriterionLLM`) for the LLM structured output, then converted to the uagents models in extract_criteria(). This avoids asking the LLM to fill in fields like span_id and source_type that are our responsibility, not the LLM's. The conversion is 5 lines and keeps the boundary clean.
- EvidenceItem is one-span-per-item; multiple EvidenceItems may share a criterion_id when a criterion has multiple supporting chart spans. Consumers (Verifier, UI) must iterate, not key-lookup.
- `llm.call()` accepts `max_tokens` override (default 4096). Long structured outputs should bump to 8192.
- Added `severity` field to ClaimVerdict (`"major"` / `"minor"` / `None`). Distinguishes blocking issues (fabricated numbers, non-existent citations) from soft warnings (paraphrase overreach). `all_grounded` remains the canonical ship/no-ship boolean.

---

## Open questions

Resolve before kickoff if possible, otherwise as soon as they become blocking.

- [ ] Final project name + domain registration
- [ ] Who's the demo presenter? (decide Day 1, they rehearse Day 2 evening)
- [ ] Which 2-3 payer policies anchor MVP 1? (need public PDFs)
- [ ] Do we use Synthea for additional charts, or stay hand-written?
- [ ] Vercel vs Vultr for the web deploy
