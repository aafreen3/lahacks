# Greenlight

> **Slogan candidates considered**
> 1. **"Your appeal, written and verified."** ← shipping this on the landing page
> 2. "Cited or it doesn't ship."
> 3. "Prior auth, undone."

Greenlight is a multi-agent platform for prior-authorization appeals. Built for LA Hacks 2026 (Catalyst for Care track).

The product surfaces in two layers:

- **MVP 1 — agent pipeline.** Five Python specialist agents (Policy Reader, Clinical Extractor, Literature Retriever, Letter Drafter, Verifier) + Orchestrator on uAgents/Agentverse. Reads chart + denial + payer policy, drafts a cited appeal letter, refuses to ship if any claim is ungrounded. Live in [`agents/`](./agents) with a FastAPI bridge in [`scripts/api_server.py`](./scripts/api_server.py).
- **MVP 2 — the platform.** Web UI doctors, medical assistants, and patients all use to manage appeals. Lives at the repo root (`app/`). Currently mock-only on `localStorage`; designed to plug into MVP 1 through a clean API boundary.

---

## Frontend MVP — running locally

```bash
npm install
npm run dev
# open http://localhost:3000
```

That's it. **No backend required for the frontend** — every page reads and writes to `localStorage` via a single typed module at [`lib/store.ts`](./lib/store.ts). Seed data populates on first visit (3 hospitals, 3 doctors, 3 medical assistants, 8 patients, 11 cases — including the polished flagship semaglutide / Aetna Better Health case).

### Demo accounts

All seeded users share the password `demo123`:

| Role | Email | What you'll see |
|---|---|---|
| Doctor | `rchen@ucla.example` | UCLA Health queue · hours-saved counter · Send-to-insurer button |
| Medical assistant | `drivera@ucla.example` | Only cases they drafted · Mark-ready-for-review button |
| Patient | `john.sample@example.com` | Just their own case · status text only, no draft contents |

### What the mock-only boundary means

`lib/store.ts` is the single point of swap. Every page reads/writes through it; no page touches `localStorage` directly. To move to the real backend, replace each `read()` / `write()` in `store.ts` with a Mongo collection call (the collection-shaped API was designed for this) and update `attemptLogin` to use NextAuth + bcrypt. **MOCK AUTH: do not ship as-is — passwords are stored plaintext.**

The agent pipeline (MVP 1) is intentionally not wired into this UI. When you connect them, the cleanest path is:

1. Add an authenticated `POST /api/appeal` route in `app/api/appeal/route.ts` that proxies to `scripts/api_server.py` (or hosts the orchestrator inline).
2. In the appeal editor / case detail page, replace the seeded letter contents with the FastAPI response.
3. Keep `lib/store.ts` as the case/letter persistence layer until the Mongo swap.

---

## Brand & visual

- **Greenlight palette** — single green ramp from light mint (`brand-50`) → deep forest (`brand-900`). Neutrals (slate) do most of the work; green is reserved for primary CTAs, status approved/sent, and brand affordances. Defined as CSS vars + Tailwind theme tokens in [`app/globals.css`](./app/globals.css).
- **Status colors are reserved.** `brand-500` = approved/sent. Amber-500 = drafting / ready-for-review. Red-500 = denied/rejected. Slate-500 = submitted/waiting.
- **Dark mode by default**, light-mode toggle. Driven by `next-themes` with a class strategy (`<html class="dark">`).
- **Aesthetic targets** — Linear / Raycast / Cursor density. Geist for UI; Source Serif 4 for the hero wordmark and section headers. Subtle borders over heavy shadows. `rounded-md`. One tasteful `brand-50 → transparent` gradient on the landing page.

---

## Code organization

```
app/
  (public)/    landing, about, login, signup        — TopNav layout
  (auth)/      dashboard, cases/[id], patients/[id], appeals/[id]
                                                    — Sidebar layout, redirects to /login if no session
  forbidden/   403 page for failed permission checks
  layout.tsx   root — fonts, theme provider, tooltip provider
  globals.css  Tailwind 4 import + brand palette + dark mode

components/
  brand/       Logo, StatusBadge, InsuranceLogo, ThemeProvider, ThemeToggle, SeedBoot
  ui/          shadcn primitives — Button, Card, Sheet, Tabs, Input, Label,
               Textarea, Select, Avatar, Tooltip
  layout/      Sidebar, TopNav
  case/        CaseTable, CaseDetailSheet, AgentTrace, StatusTimeline

lib/
  types.ts     User (discriminated union by role), Case, AppealLetter,
               Citation, AuditEvent, ChartEvidenceItem, AgentTraceStep
  store.ts     localStorage-backed mock persistence — collection-shaped API
  seed-data.ts 3 hospitals, 3 doctors, 3 assistants, 8 patients, 11 cases
  permissions.ts canViewCase, canSendAppeal, canMarkReady, canEditDraft
  utils.ts     cn(), formatDate, formatRelative, nowIso

public/insurance/
  Placeholder SVG logos for Aetna, Aetna Better Health, BCBS, Cigna,
  UnitedHealthcare, Humana, Kaiser, Medicare, Medicare Advantage.
  NOT licensed trademarks — replace before any real deployment.

agents/        Python multi-agent pipeline (MVP 1 — independent of this UI)
scripts/       FastAPI bridge + citation ingest
data/          Synthetic charts, denial letters, payer policies, citation corpus
```

---

## Permission model

Implemented in [`lib/permissions.ts`](./lib/permissions.ts). Every protected page calls one of these and redirects to `/forbidden` on a hard fail.

| Role | What they can see |
|---|---|
| Patient | Only their own case(s). Cannot view appeal draft contents — only status text. Cannot reach `/patients/[id]`. |
| Doctor | Every case at their hospital. Hours-saved counter. "Send to insurer" appears on `ready_to_send` cases. |
| Medical assistant | Only cases they are listed as `assistantId` on. "Mark ready for doctor review" appears on `drafting` cases. |

---

## Acceptance walkthrough

After `npm run dev`, go through these as real users to verify nothing regressed:

1. `/` — landing renders, slogan visible, `Log in` above the fold, `Learn more` scrolls to about teaser
2. `/about` — four sections (Why · What we do differently · Who it's for · The team)
3. `/login` — three role tiles → form reveals on click → demo creds work
4. Log in as `rchen@ucla.example` → dashboard shows UCLA Health cases only · hours-saved card visible
5. Log in as `drivera@ucla.example` → dashboard shows only cases where Daniel is the drafter
6. Log in as `john.sample@example.com` → dashboard shows only flagship case · clicking it opens slide-over with status text only
7. As `john.sample@example.com`, navigating to `/cases/case-david1` (David's case) → redirects to `/forbidden`
8. As doctor, click flagship case row → slide-over with "Open full case" + "Send to insurer" (status `drafting` so Send isn't available; switch test case to `case-amelia1` for the Send button)
9. `/cases/case-flagship` opens — three columns, four tabs, agent trace shows 5 done steps with green checks
10. As assistant, on `case-flagship` (drafting), the "Mark ready for doctor review" button is the visible action; "Send to insurer" is not
11. As doctor on `case-amelia1` (ready_to_send), clicking "Send to insurer" flips status to `sent` and adds an audit event
12. As patient on `/cases/case-flagship`, the Appeal-draft tab shows status text only — no letter body
13. `/patients/pat-john` — doctor + assistant only · profile picture, insurance logo, history, cases list, notes textarea
14. `/signup` — pick a role from query → role-specific fields render → submitting creates the account and logs in
15. Login with an unknown email → inline "Create an account" link pre-filled with that email
16. Refresh the browser → session persists
17. Theme toggle in the sidebar / top nav switches dark ↔ light cleanly

---

## Built for

LA Hacks 2026 · Catalyst for Care track. Multi-agent on Agentverse. MongoDB Atlas Vector Search for the literature retriever. ElevenLabs voice in MVP 3. Built with Claude Code throughout.

## Team

Rishabh Chhabra, Aafreen Nazimuddin, Ainesh Basu — University of Illinois Urbana-Champaign.
