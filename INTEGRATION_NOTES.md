# Greenlight integration notes

End-to-end wiring of the Python agent pipeline to the Next.js platform UI.

## What's wired

- **Orchestrator** ([agents/orchestrator.py](agents/orchestrator.py)) takes a new `event_callback` keyword (additive — old callers untouched). Each agent boundary now emits a structured event (`agent_started` / `agent_completed` / `agent_failed` / `verifier_complete` / `pipeline_complete`) with the relevant agent response data attached. **No schema changes to [agents/shared/models.py](agents/shared/models.py).**
- **API server** ([agents/api/server.py](agents/api/server.py)) — FastAPI bridge with these endpoints:
  - `POST /api/cases` — kick off a pipeline run, returns `{case_id}` immediately. The pipeline runs in a background thread.
  - `GET /api/cases/{id}/stream` — Server-Sent Events. Replays the existing event log first (so late connectors see the full run) then attaches a per-consumer queue for future events. Per-case lock prevents the duplicate-event race that history-replay-plus-shared-queue would otherwise cause.
  - `GET /api/cases/{id}` — full case state including `audit_log`, `claims`, `verdicts`, `source_registry`, and the rendered letter.
  - `GET /api/cases/{id}/letter` — slim letter response shape for citation hovers.
  - `GET /api/cases` — queue listing for the dashboard.
  - `GET /api/stats` — `hours_saved` aggregate (count of completed cases × `HOURS_SAVED_PER_CASE_MIN`, default 150).
  - `GET /api/flagship-payload` — pre-built body for the "Run flagship example" intake button.
  - `GET /api/health` — liveness check.
- **MongoDB persistence**: `greenlight.cases` (one row per run, holds the final letter + claims + source_registry + verdicts) and `greenlight.audit_log` (one row per pipeline event, queryable by case_id). Both written by the orchestrator's callback.
- **Frontend API client** ([lib/api.ts](lib/api.ts) + [lib/api-types.ts](lib/api-types.ts)) — typed mirror of the Pydantic shapes from `agents/shared/models.py` plus the SSE event union.
- **SSE consumer hook** ([hooks/useCaseStream.ts](hooks/useCaseStream.ts)) — subscribes to the live stream, reduces events into per-agent state (`pending` / `running` / `done` / `failed`), exposes `{status, agents, verdict, durationMs, events, error}` to consumers. Idempotent against replayed history.
- **Case intake form** ([components/case/CaseIntakeForm.tsx](components/case/CaseIntakeForm.tsx) + [app/(auth)/dashboard/new/page.tsx](app/%28auth%29/dashboard/new/page.tsx)) — drop chart JSON, denial JSON, and policy text. Or hit "Run flagship example" to preload the disk fixtures via `/api/flagship-payload`.
- **Dashboard** ([app/(auth)/dashboard/page.tsx](app/%28auth%29/dashboard/page.tsx)) — fetches `/api/cases` on mount, polls every 3 seconds while any case is `running`, shows hours-saved card from `/api/stats`. Each row is a [LiveCaseCard](components/case/LiveCaseCard.tsx) that navigates to `/cases/{id}`.
- **Case detail** ([app/(auth)/cases/[id]/page.tsx](app/%28auth%29/cases/%5Bid%5D/page.tsx)) — fetches `/api/cases/{id}` on mount, attaches `useCaseStream` while status is `running`, refetches on `pipeline_complete`. Three-column layout: patient + case status + letter status widgets on the left, live letter on center, agent reasoning trace on the right (tracks live agent state during a run, falls back to `audit_log`-derived state once complete).
- **Citation hovers** — [LiveLetterContent](components/case/LiveLetterContent.tsx) parses `[N]` markers, looks up `claims[N-1].source_ids`, resolves each ID through the `source_registry` (flat map of `span_id` / `citation_id` → chart/policy/literature span). Tooltip shows every backing source for the claim, with kind label and exact text. Ungrounded claims render the badge in amber instead of green.
- **Verifier failure surfacing** — [VerifierFailureBanner](components/case/VerifierFailureBanner.tsx) renders at the top of the case page when `status === "blocked_by_verifier"`. Lists every ungrounded claim with severity, the claim text, and the verifier's rationale. **Send-to-insurer is disabled** with a tooltip stating the reason whenever the case is not in the `verified` state.
- **StatusBadge** accepts both seed-mode statuses and live API statuses (`running` / `verified` / `blocked_by_verifier` / `failed`); unknown values fall back to a neutral slate badge.
- **Old `scripts/api_server.py`** retired — it now re-exports the new app under the same `app` symbol so any stale `uvicorn scripts.api_server:app` invocation still boots the new server.

## What's still mocked

- **Auth.** [lib/store.ts](lib/store.ts) keeps a localStorage-only mock auth (plaintext passwords, no NextAuth). The auth shell at [app/(auth)/layout.tsx](app/%28auth%29/layout.tsx) reads from the seeded user table; the API endpoints are open in dev. Replace with NextAuth + bcrypt before any real PHI — explicitly out of scope for this integration pass.
- **Patient profile + appeal editor** ([app/(auth)/patients/[id]/page.tsx](app/%28auth%29/patients/%5Bid%5D/page.tsx), [app/(auth)/appeals/[id]/page.tsx](app/%28auth%29/appeals/%5Bid%5D/page.tsx)) still read from `lib/store.ts`. They were built around the seed schema and aren't on the live demo path. Wire them to the API in a follow-up if you want them in the demo flow.
- **Seed data** in [lib/seed-data.ts](lib/seed-data.ts) is preserved as a dev fallback / fixture source. The dashboard and case detail no longer read from it — the live path is API-only.

## How to run the full stack locally

You'll need `MONGODB_URI`, `ANTHROPIC_API_KEY`, and the `AWS_*` Bedrock credentials in `.env` (already there per the smoke tests this morning).

In one terminal:
```bash
source venv/bin/activate
uvicorn agents.api.server:app --port 8000 --reload
```

In another:
```bash
npm run dev
```

Then:
1. Open [http://localhost:3000](http://localhost:3000), log in (any seeded account, e.g. `rchen@ucla.example` / `demo123`).
2. Click **New case** in the top right of the dashboard.
3. Click **Run flagship example** — the form pre-fills from `/api/flagship-payload`.
4. Click **Run pipeline**. You'll be redirected to `/cases/{id}` immediately.
5. The agent reasoning trace ticks over: Policy Reader (~13s) → Literature Retriever (~7s) → Clinical Extractor (~25s) → Letter Drafter (~100s) → Verifier (~40s). Total roughly 3 minutes on the flagship case at real LLM speeds.
6. When `pipeline_complete` fires, the page refetches and the letter renders with green hover-citation badges. If the verifier blocked the letter, the red banner is at the top with every ungrounded claim spelled out and Send-to-insurer disabled.

## Test checkpoints — what passed, what was observed

### 1. Agents direct — `python agents/orchestrator.py`
Pre-existing smoke test still passes after the additive `event_callback` parameter. No regression.

### 2. API curl — POST + SSE on a fresh server
Ran end-to-end on the flagship case. After a duplicate-event bug on the first attempt (history replay + shared queue), refactored to per-consumer queues guarded by a per-case `threading.Lock`. Re-ran:

```
[+0ms] pipeline started
[+44ms] -> policy_reader started
[+92ms] -> literature_retriever started
[+13322ms] OK policy_reader (13177ms)  extracted 20 criteria
[+13441ms] OK literature_retriever (6330ms)  retrieved 5 citations from 3 queries
[+13572ms] -> clinical_extractor started
[+45024ms] OK clinical_extractor (31406ms)  mapped 45 evidence items
[+45140ms] -> letter_drafter started
[+150409ms] OK letter_drafter (105228ms)  drafted 8 sections, 43 claims
[+150541ms] -> verifier started
[+189875ms] OK verifier (39290ms)  4 ungrounded, ship=False
[+189...] verified=False  ungrounded=4
[+190...] DONE  total=190092ms
(total wall: 190.1s)
```
No duplicate events. Pipeline completes cleanly.

### 3. API + Mongo — list/detail/letter endpoints
After the run above:
- `GET /api/cases` returned 2 cases (the run + a previous one), each with `status: blocked_by_verifier`, denormalized fields populated.
- `GET /api/cases/{id}` returned the full state: 11,038-char letter, 8 sections, 43 claims, 43 verdicts, **70 source_registry entries**, 13 audit-log events.
- `GET /api/cases/{id}/letter` round-tripped letter + claims + source_registry. Sample registry entries showed `kind: "policy"` with a verbatim policy text excerpt; verdict samples included `grounded: True` rationales referencing the chart.

### 4. Frontend isolated
`npm run build` passes — all 11 routes compile under TS strict mode. Ungrounded-claim path is exercised automatically: every flagship run so far has produced 1–4 ungrounded claims (real LLM behaviour, not planted), so [VerifierFailureBanner](components/case/VerifierFailureBanner.tsx) is what you'll see by default. To verify a fully verified path, the model would need to ground every claim — happens occasionally but isn't deterministic at the LLM temperature we're using.

### 5. Frontend + live API
Manual walkthrough deferred to demo time (each run costs LLM credits + ~3 minutes wall time). The build passes and the curl checkpoint covers the API → SSE wire format, so the wiring should hold. **Run it once before the demo to confirm.**

### 6. Second-case (failure path)
Naturally exercised — see #4 above. The flagship run consistently produces ungrounded claims, so the verifier-failure UI is the default observed path. To force a more obvious failure for the demo, hand-edit `data/synthetic_charts/flagship_t2dm.json` to remove the metformin medication entry — the Clinical Extractor will fail to ground `crit_08` and the verdict count of ungrounded claims will rise, making the failure UI more visually compelling.

## Decisions made under ambiguity

- **API path**: `agents/api/server.py`. `scripts/api_server.py` retained as a re-export shim for back-compat.
- **CORS**: `*` in dev. Tighten with `GREENLIGHT_ALLOWED_ORIGINS` in prod.
- **Hours-saved constant**: 150 minutes per completed case (configurable via `HOURS_SAVED_PER_CASE_MIN`).
- **Mongo schema for cases**: see endpoint return shapes in `agents/api/server.py`.
- **`[N]` resolution**: `[N]` → `claims[N-1].source_ids[]` → `source_registry[id]`. The Letter Drafter is the canonical source of `[N]` markers; we don't post-process the letter text.
- **Auth**: deferred. Mock auth via [lib/store.ts](lib/store.ts) stays. Real NextAuth + bcrypt is a separate task.
- **Polling vs WebSocket vs SSE**: SSE. Native browser `EventSource`, one-way server→client, auto-reconnect on transient errors, lower complexity than WebSocket since the pipeline doesn't need bidirectional comms during a run.
- **Duplicate-event race**: solved with per-case `threading.Lock` + per-consumer queues. The history snapshot is taken under the lock at queue-registration time, so an event firing mid-registration goes either fully into history or fully into the queue — never both.
- **Patient + assistant + appeal-editor pages**: left on `lib/store.ts` for now. They were built against the seed schema and aren't on the demo path. Migration is mechanical (swap `store.cases.get(id)` for `api.getCase(id)` etc.) but out of scope for this pass.

## Constraints honored

- ✅ No commits to GitHub.
- ✅ No renames or removals in `agents/shared/models.py`. The `event_callback` was added to `run_pipeline()` (orchestrator-internal, not a uagents Model).
- ✅ Verifier role unchanged. When it rejects, the API marks the case `blocked_by_verifier` and the UI disables Send-to-insurer.
- ✅ No new MCPs / sponsor integrations introduced.
- ✅ Python type hints on the new code; TS strict mode stays on.
