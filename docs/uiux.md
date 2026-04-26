# Greenlight UI/UX — Design Spec

> The dashboard for a multi-agent prior-authorization appeal system. Apple ecosystem inspired (macOS Sierra dark). Built to render MVP 1 (single-case end-to-end pipeline) and grow into MVP 2 (multi-case dashboard with audit, history, and outcomes).

## Design philosophy

The system has three things to communicate to a human in the room:

1. **There are five specialist agents working on this case.** Not one black box.
2. **The Verifier is the moat.** When it catches an ungrounded claim, that catch must be *visceral* — felt in the UI, not buried in a log.
3. **Every claim in the letter traces to a real source.** Inspectable, hover-able, never opaque.

The Apple aesthetic isn't decoration. It's the right vocabulary for these three things:
- **Window chrome + sidebar layout** = "this is a workstation app for a clinician, not a chatbot"
- **Activity Monitor metaphor** = "five agents are working, here's exactly what each is doing"
- **Notification Center alerts** = "the system is talking back to you with intent, not just dumping output"
- **Quick Look popovers** = "every claim is one hover away from its source"

Dark mode only. This is a clinical/professional tool meant to be used in low-light demo environments and on doctors' desks. Light mode is not a useful feature for MVP 1 or 2.

---

## Visual language

### Color palette (dark mode)

| Token | Value | Use |
|---|---|---|
| `bg-base` | `#1d1d1f` | App background (the "desk" behind the window) |
| `bg-window` | `#2c2c2e` | macOS window body |
| `bg-chrome` | `#3a3a3c` | Title bar, sidebar header |
| `bg-glass` | `rgba(255,255,255,0.04)` + `backdrop-blur-xl` | Cards, notifications, popovers |
| `border-subtle` | `rgba(255,255,255,0.08)` | Window borders, dividers |
| `text-primary` | `#f5f5f7` | Body text |
| `text-secondary` | `#a1a1a6` | Metadata, captions |
| `text-tertiary` | `#6e6e73` | Disabled / placeholder |
| `accent-blue` | `#0a84ff` | Links, active states, primary button |
| `accent-green` | `#30d158` | Verified / approved |
| `accent-amber` | `#ff9f0a` | Drafting / verifying |
| `accent-red` | `#ff453a` | Denied / flagged / failed |
| `traffic-red` | `#ff5f57` | Window close button |
| `traffic-yellow` | `#febc2e` | Window minimize button |
| `traffic-green` | `#28c840` | Window zoom button |

### Typography

- **Font:** Inter Variable (free, near-identical to SF Pro). System font fallback `-apple-system, BlinkMacSystemFont`.
- **Type scale:**
  - `text-xs` 11px — captions, metadata
  - `text-sm` 13px — body text in dense UI (sidebar, activity monitor)
  - `text-base` 15px — primary body (letter content)
  - `text-lg` 17px — section headers, case title
  - `text-2xl` 22px — page-level headings (rarely used; this is a dense workstation app, not marketing)
- **Tracking:** tight (`tracking-tight`) on headings; default on body
- **Numerals:** tabular (`font-variant-numeric: tabular-nums`) for durations, scores, timestamps — keeps columns aligned

### Spacing

- 4px base grid (Tailwind default)
- Window padding: 24px from chrome to content
- Card padding: 16px internal
- Sidebar items: 8px vertical, 12px horizontal

### Radii

- Window: 10px
- Cards / notifications: 8px
- Pills / badges: full-rounded (status dots and tags)
- Buttons: 6px

### Shadows

Subtle, not dramatic. We're emulating macOS, not Material:
- Window: `0 20px 50px rgba(0,0,0,0.5)` + a hairline border
- Notification card: `0 8px 24px rgba(0,0,0,0.4)`
- Hover popovers: `0 4px 12px rgba(0,0,0,0.3)`

### Effects

- **Frosted glass** is the signature. Apply `backdrop-blur-xl` + `bg-white/5` to all overlay-style cards (notifications, popovers, sidebar).
- **No gradients** anywhere. Apple doesn't use them in macOS chrome and they cheapen the look immediately.
- **Hairline borders** instead of heavy ones (`border border-white/10`).

---

## Layout

The entire app fits inside one faux-macOS window. Single screen. No multi-window draggable mess like the inspiration repo — that's MVP 3 territory at best.

```
┌──────────────────────────────────────────────────────────────┐
│ ● ● ●           Greenlight — Prior Auth Appeals       ⌘K     │  ← Title bar
├──────────────────────────────────────────────────────────────┤
│                  │                                           │
│  CASES           │  Flagship case — John Sample, 54M         │
│                  │  Semaglutide 1.0mg weekly · Acme MA       │
│  ● Flagship      │  ─────────────────────────────────────────│
│  ● Case 2        │                                           │
│  ○ + New case    │  ┌─ Pipeline ────────────────────── 47s ─┐│
│                  │  │ ✓ Policy Reader        4.2s  5 crit  ││
│                  │  │ ✓ Clinical Extractor  12.8s  4/5     ││
│                  │  │ ✓ Literature Retriever 3.1s  7 cites ││
│                  │  │ ✓ Letter Drafter      15.3s  12 clm  ││
│                  │  │ ⚠ Verifier             4.8s  1 FLGD  ││
│                  │  └────────────────────────────────────────┘│
│                  │                                           │
│  STATUS          │  ┌─ Appeal Letter ───────────────────────┐│
│  ● Drafting (1)  │  │ April 24, 2026                        ││
│  ● Verifying (0) │  │                                       ││
│  ● Ready (1)     │  │ Acme Medicare Advantage               ││
│  ● Sent (0)      │  │ Appeals Department                    ││
│                  │  │                                       ││
│                  │  │ Re: Member ACME-MA-99887766           ││
│                  │  │     John Sample, DOB 1971-08-12       ││
│                  │  │                                       ││
│                  │  │ This letter appeals the denial of...  ││
│                  │  │ ...per SUSTAIN 6 [sustain-6] which... ││
│                  │  └────────────────────────────────────────┘│
│                  │                                           │
└──────────────────────────────────────────────────────────────┘

                                       ┌──────────────────────┐
                                       │ ⚠ Letter held         │
                                       │  1 ungrounded claim  │ ← Notification, slides in
                                       │  [View claim →]      │   from top-right when
                                       └──────────────────────┘   Verifier flags
```

### Grid

- Sidebar: fixed `240px` width
- Main content: fluid, `min-w-[640px]`
- Min window dimensions: `1024 × 720`. We don't optimize for mobile in MVP 1.

---

## Components

### `MacOSWindow`

The outer chrome wrapping everything. Pure presentation.

- 10px border-radius
- Title bar: 38px tall, gradient-free flat `bg-chrome`, displays the app name centered
- Three traffic-light buttons left side: 12px circles with the canonical red/yellow/green
  - **Decorative only** — clicks do nothing in MVP 1. We keep them because their absence is jarring, but we're not building real window management.
- Cmd-K hint pill on the right side of the title bar (deferred behavior — visible affordance for MVP 2)
- Subtle large drop shadow under the window
- Hairline border (`1px solid rgba(255,255,255,0.1)`) all around

### `Sidebar`

Finder-style left column.

- Header: small caps "CASES" label, `text-xs text-secondary uppercase tracking-wider`
- Each case item:
  - StatusDot (8px filled circle with case-status color)
  - Case slug ("Flagship", "Case 2") in `text-sm`
  - Hovered: `bg-white/5`
  - Selected: `bg-accent-blue/15` with `text-primary` (instead of secondary)
- "+ New case" item at the bottom, lighter color, opens a placeholder modal in MVP 1 ("Coming soon — for now use the script")
- Second header further down: "STATUS" with counts per status. Visual only in MVP 1; clickable filter in MVP 2.

### `CaseHeader`

Top of main pane.

- One row, two parts:
  - Left: case slug as `text-lg font-semibold` ("Flagship case")
  - Right: metadata in `text-sm text-secondary`: patient name + age/sex, treatment, payer name
- Hairline divider underneath
- Empty state ("Pick a case from the sidebar") when nothing selected

### `ActivityMonitor`

The card containing the live agent trace. **The most important component in the entire app — this is the demo's spine.**

- Card background: `bg-glass` with `backdrop-blur-xl`
- Header bar: "Pipeline" label + total elapsed time on the right (live ticker while running)
- Body: stack of `AgentRow` components, one per agent
- Smooth height auto-grow as rows are added (framer-motion `layout` prop)

### `AgentRow`

One row inside ActivityMonitor.

- 36px tall, three columns:
  - **Status icon** (16px): `◯` (idle, gray) → `↻` (running, spinning, blue) → `✓` (done, green) → `⚠` (flagged, red)
  - **Agent name** (`text-sm font-medium`)
  - **Duration** (`text-xs text-secondary tabular-nums`, right-aligned, ~50px)
  - **Summary** (`text-sm text-secondary`, truncates, e.g., "5 criteria found")
- Currently-running row: subtle pulsing 2px left border in `accent-blue`
- Failed/flagged row: 2px solid left border in `accent-red`, summary tinted red
- framer-motion: rows fade+slide in from below; status icon transitions are spring animations

### `NotificationCard`

The Verifier alert. Slides in from top-right when the Verifier flags a claim.

- 320px wide, `bg-glass` with strong `backdrop-blur-2xl`
- Anchored top-right, 24px from edges
- framer-motion: slides in from `x: 100%`, opacity 0 → 1, with a brief horizontal "shake" on land (key signal)
- Content:
  - Top row: warning glyph + bold title ("Letter held")
  - Body: 2-3 lines explaining the catch ("Claim cites crit-005 (lifestyle intervention) but no source found in chart. Letter not shipped.")
  - Action button: "View claim →" (scrolls to the claim in the letter / opens detail; deferred to MVP 1.5)
- Auto-dismisses at 8s, or manually with X button
- For MVP 1, only the *flagged* state is implemented. The "letter ready" success notification is a fast-follow.

### `LetterDocument`

The generated appeal letter, rendered as if it's a typeset document.

- Card background: slightly lighter than `bg-window` (`#3a3a3c`), generous internal padding (40px)
- Subtle "paper" feel — light grain texture or just clean flat surface; no skeuomorphic shadows
- Letter content rendered from markdown
- Citation markers like `[sustain-6]` are styled inline as small pill badges
  - Color: `bg-accent-blue/15 text-accent-blue`
  - On hover: cursor changes (popover behavior is MVP 1.5)
- "Edit" / "Download" / "Send" action buttons at the top right of the card — all stubbed in MVP 1
- Empty state when the pipeline hasn't run: skeleton lines that gently shimmer

### `StatusDot`

8px filled circle for case status.

| Status | Color |
|---|---|
| `intake` | `text-tertiary` (gray) |
| `drafting` | `accent-amber` (amber) |
| `verifying` | `accent-blue` (blue) |
| `ready` | `accent-green` (green) |
| `flagged` / `failed` | `accent-red` (red) |
| `sent` | `text-secondary` (muted) |
| `approved` | `accent-green` |
| `denied` | `accent-red` |

---

## Animations

Use framer-motion. Spring physics with mild stiffness — never bouncy/overdone.

- **AgentRow appearance:** `y: 8` → `y: 0`, `opacity: 0` → `1`, ~200ms spring
- **Status icon transitions:** scale `0.8` → `1` with light spring; spinner uses CSS rotate not JS
- **NotificationCard:** `x: 100%` → `x: 0` with overshoot, then 2-cycle horizontal shake (`x: [-4, 4, -2, 0]` over 200ms) for the flagged state only
- **Sidebar item hover:** instant background change, no animation
- **Letter render:** lines stagger in from `opacity: 0`, 30ms delay each, max 8 staggered lines (don't be slow)

Animation principle: **animations communicate state changes**, never hide latency. If something takes 4 seconds, the agent row's spinner and accumulating duration should make it visible. Never show a fake animation to mask a long wait.

---

## State machine — `usePipeline`

The hook drives the activity monitor. One state, four transitions:

```
idle → running → done
              ↘ failed
```

State shape:
```typescript
type PipelineState = {
  status: 'idle' | 'running' | 'done' | 'failed'
  startedAt: number | null
  agents: AgentRun[]   // accumulates as orchestrator emits events
  letter: LetterResult | null
  flaggedClaims: Claim[]
}

type AgentRun = {
  name: 'Policy Reader' | 'Clinical Extractor' | 'Literature Retriever' | 'Letter Drafter' | 'Verifier'
  status: 'idle' | 'running' | 'done' | 'flagged'
  startedAt: number | null
  durationMs: number | null
  summary: string | null
}
```

In MVP 1, `usePipeline` calls one of:
- `runMockPipeline()` — for development before A's orchestrator lands. Walks through hardcoded agent runs with realistic timings (4s, 12s, 3s, 15s, 4s) and emits a deterministic flagged claim.
- `runRealPipeline(chartId, denialId)` — fetches `POST /api/appeal`, which calls the Python FastAPI bridge wrapping the orchestrator.

Identical interface. Swapping mock for real is a one-line change.

---

## Mock data flow → real data flow

### MVP 1 phase 1 (now, while A is working)

```
React UI ──> usePipeline ──> runMockPipeline() ──> hardcoded fixture
```

The mock returns the same response shape A's orchestrator will. Lets us build, polish, and record the demo entirely without backend dependency.

### MVP 1 phase 2 (after A is done)

```
React UI ──> usePipeline ──> POST /api/appeal ──> Next.js API route
                                                       │
                                                       └──> Python FastAPI bridge ──> orchestrator
                                                                                              │
                                                                                              └──> 5 agents
```

Mock retained as `MOCK_PIPELINE=true` env flag for offline demo backup.

### MVP 2

Add Mongo persistence read paths:
- Sidebar reads `db.list_cases()` to populate
- Selecting a case loads `db.get_case()` + `db.get_audit_trail()` + `db.get_latest_letter()`
- Status counts are aggregations
- Hours-saved counter is a `db.outcomes` aggregation

The UI components built for MVP 1 (Sidebar, ActivityMonitor, LetterDocument) all become the building blocks of the MVP 2 dashboard. Nothing gets thrown away.

---

## What's in scope for MVP 1

✅ MacOSWindow chrome with traffic lights (decorative)
✅ Sidebar with case list (flagship + case 2 from mocks)
✅ CaseHeader with patient/treatment/payer
✅ ActivityMonitor + AgentRow with live trace
✅ NotificationCard for the flagged claim
✅ LetterDocument with inline citation pills (no hover popover)
✅ StatusDot in 4-5 states
✅ Mock pipeline driver
✅ Real pipeline driver (after A pushes orchestrator)
✅ Dark mode (only)

## What's deferred to MVP 2

⏳ Citation hover popovers (Quick Look behavior)
⏳ Cmd-K Spotlight palette
⏳ Status filter pills in sidebar (clickable)
⏳ Letter version history view
⏳ Outcome tracking + hours-saved counter
⏳ Multi-case queue with search/filter
⏳ Audit trail view (per-case, every agent invocation across history)
⏳ "Edit / Download / Send" actions on the letter
⏳ Real Mongo-backed sidebar (reads from `db.list_cases()`)

## What we deliberately don't build, ever

❌ Light mode toggle
❌ Multi-window draggable desktop emulation (the inspiration repo's whole gimmick)
❌ Dock launcher, menu bar, settings app — we have one app, not a desktop OS
❌ Mobile responsive layout (not the audience)

---

## Demo narrative the UI must support

When the user clicks a case and hits "Run":

1. ActivityMonitor card appears, the first AgentRow slides in with status `running` and a spinner
2. Each subsequent agent row slides in as the previous one completes; durations accumulate naturally
3. The Verifier row turns red with a `⚠` icon
4. Simultaneously, the NotificationCard slides in from the top-right with the flagged claim
5. The LetterDocument card renders below with the generated letter (it would have shipped if the Verifier had passed)
6. The presenter says: *"The drafter tried to claim the patient had documented lifestyle counseling. The chart doesn't show that. The verifier caught it before the letter shipped. This is the moat."*
7. (MVP 2) The presenter clicks "View claim →" in the notification, scrolls to the flagged claim in the letter, hovers over the source pill — sees that there's no resolvable source

If any UI element doesn't serve this narrative, it doesn't ship in MVP 1.

---

## File map

```
src/
├── app/
│   ├── layout.tsx          dark theme baseline + Inter font
│   ├── page.tsx            the single screen — wires everything together
│   ├── globals.css         color tokens, font, base styles
│   └── api/appeal/route.ts proxy to Python FastAPI (after A is done)
├── components/
│   ├── MacOSWindow.tsx
│   ├── Sidebar.tsx
│   ├── CaseHeader.tsx
│   ├── ActivityMonitor.tsx
│   ├── AgentRow.tsx
│   ├── LetterDocument.tsx
│   ├── NotificationCard.tsx
│   └── StatusDot.tsx
├── hooks/
│   └── usePipeline.ts      state machine + mock/real dispatcher
├── mocks/
│   ├── cases.ts            sidebar fixture
│   └── pipelineRun.ts      deterministic fake pipeline result
├── types/
│   └── pipeline.ts         PipelineState, AgentRun, LetterResult, Claim
└── lib/
    └── cn.ts               classnames helper
```

Plus dependency adds: `framer-motion`, `clsx`.

---

## Open questions to resolve before coding

- **Should we also model a "success" notification** (letter ready, all claims verified) for case 2? Probably yes, and we'll mirror the flagged-card visual with a green check instead of a red warning.
- **What's the exact text in the flagged notification?** Pull from the Verifier's response shape — needs alignment with A on what fields the Verifier returns. Defaulting to "1 ungrounded claim" + reason text for now.
- **Cmd-K affordance in the title bar** — visible but disabled? Or hide entirely until MVP 2 builds the Spotlight? Leaning visible-disabled, signals what's coming.
