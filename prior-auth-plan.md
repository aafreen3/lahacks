# Prior Auth Multi-Agent System — Project Plan

**Working title:** TBD (suggested: *Cleared*, *Greenlight*, *Appeal*, *PA-Pilot*)
**Track:** Catalyst for Care
**Team:** 3 (full-stack / AI / ML)
**Stack baseline:** Claude (orchestration) + Agentverse (agent registry) + MongoDB + ElevenLabs + Next.js or similar

---

## Why this wins

Prior authorization is the most universally hated workflow in American medicine. Every stakeholder loses:

- **Doctors** spend ~14–16 hours/week on PAs. AMA surveys: 94% report care delays, 33% report PA leading to serious adverse events, 80% say it can lead to treatment abandonment.
- **Patients** wait days to weeks for medications and procedures. Oncology delays kill people. PA is the #1 reason patients abandon prescribed treatment.
- **Practices** burn billing staff hours; small clinics fold under the load.
- **Insurers** themselves don't want this — they're forced into it by their own utilization management vendors.

The market is real: Cohere Health, Anterior, Co/Pilot, Latent, and Banjo Health have raised hundreds of millions on this exact problem. Hackathon judges will recognize the space immediately.

What makes this *winnable* (not just buildable):
- **Cleanly multi-agent.** PA decomposes into 4–5 distinct agent roles, perfectly matched to Agentverse and Cognition's "real engineering team would use this" bar.
- **Verification is built in.** Every claim in an appeal letter must trace to a source — this maps exactly to Cognition's "better verification for AI-generated content" theme.
- **The demo is undeniable.** Chart + denial → polished letter in 90 seconds. Visual, fast, obvious.
- **Social impact narrative is brutal and true.** Real patients suffering, easy to document with public stats.

---

## MVPs

Build these in order. Each level is independently demoable. Don't move to the next until the previous one is solid.

### MVP 1 — Core appeal letter agent (must-have)

The thing without which nothing else matters. End-to-end, one case at a time.

**Inputs**
- Synthetic patient chart (JSON / FHIR-lite — labs, problem list, meds, notes)
- Denial letter from insurance (with cited reason)
- The treatment being appealed (drug, procedure, service)

**Agents**
- **Policy Reader** — ingests payer coverage policy (PDF or scraped page), extracts the specific coverage criteria as structured data
- **Clinical Extractor** — reads the chart, finds documentation evidence matching each criterion (with source pointers)
- **Literature Retriever** — pulls supporting peer-reviewed evidence (PubMed API or curated dataset of guideline citations)
- **Letter Drafter** — synthesizes the above into a structured appeal letter in the payer's preferred format
- **Verifier** — cross-checks every factual claim in the letter against source evidence; flags ungrounded statements

**Output**
- Complete appeal letter with inline citations to the chart and literature, ready to send

**Demo:** Drop in chart + denial → 90 seconds later, polished letter renders with citation highlights. Show the agent reasoning trace.

**Done when:** A judge can hand you a new (synthetic) case at the booth and you generate a credible appeal in under two minutes.

### MVP 2 — The platform

Wrap MVP 1 in something that looks like a real product. This is what separates "cool demo" from "winnable submission."

- **Dashboard / queue view** — all PAs in flight, sorted by status (denied & needs appeal, drafting, sent, approved, escalated)
- **Per-case view** — original PA, denial reason, generated appeal letter (editable), agent reasoning trace, citation panel, audit trail
- **Payer templates** — store per-insurer letter formats and quirks; system picks the right template
- **Outcome tracking** — approval rate, average turnaround, hours saved counter (a great demo number)
- **Multi-user roles** — admin / biller / clinician views
- **EHR mock import** — FHIR endpoint stub or CSV import to make it feel real

**Demo addition:** Open the dashboard, show 8–10 cases, click one, walk through the appeal, hover citations to see source.

### MVP 3 — Voice and assistive layer

Where ElevenLabs and the social-impact extras live.

- **Peer-to-peer call assistant** — when an appeal still gets denied, doctors do a "peer-to-peer" phone call with the insurance medical director. Build a prep agent that briefs the doc on the case, generates talking points, and (stretch) coaches in real time. ElevenLabs voice for the briefing playback.
- **Phone tree navigator** — voice agent that calls insurance hotlines, navigates the IVR menu, requests human transfer. ElevenLabs for the spoken side, a state machine for the menu logic.
- **Patient communication agent** — drafts plain-language messages to the patient explaining the status ("Your insurance asked for more info; we sent it; you should hear back by Friday"). Optional voice version for elderly patients.
- **Policy watcher** — agent that monitors payer policy changes and flags pending PAs that need a re-run.

### MVP 4 — Stretch (only if Day 2 morning is calm)

- Cross-payer learning: which arguments work for which insurers (track outcomes, expose patterns)
- Pre-flight mode: predict approval probability *before* submission so doctors can preempt likely denials
- Self-improvement: verifier flags issues, system learns from human edits to letters
- On-device clinical extraction (Zetic) so PHI never leaves the practice — strong privacy story but real complexity cost

---

## Sponsor stack

Sorted by priority and ease. Tier S is mandatory; Tier A is free money; Tier B is worth a few hours; Tier C, skip.

### Tier S — central to the build (must hit)

| Sponsor | Prize | How we hit it |
|---|---|---|
| **Catalyst for Care** | Track win | Submit here. The problem is healthcare-defining. |
| **Cognition Challenge** | $6,000 + Windsurf Pro x3 + Devin ACUs | Frame as professional-toil elimination. Lead with the multi-agent architecture, the verifier layer, the citation grounding. Show Claude Code in our development workflow. Emphasize this is something a real practice would use. |
| **Agentverse main track** | $5,000 | Register all 5 specialist agents on Agentverse. Make them discoverable via ASI:One. Demo the discoverability live: query ASI:One for "Cigna prior auth agent," watch our agent surface and execute. |

### Tier A — high value, low marginal effort

| Sponsor | Prize | How we hit it |
|---|---|---|
| **Arista Connect the Dots** | Claude Pro 12mo + Bose QC + MX Master 3S | Trivially fits — we're literally connecting clinical data, payer policy, and literature evidence and routing them. Framing-only work. |
| **MLH MongoDB Atlas** | M5Stack IoT Kit | We need a DB anyway. Store cases, audit logs, letters, payer templates, outcomes in MongoDB. Use Atlas Vector Search for the literature retrieval agent — bonus credit. |
| **MLH ElevenLabs** | Wireless earbuds | Voice for the peer-to-peer briefing and phone tree navigator (MVP 3). |
| **Best Social Impact Hack** | JBL Flip 5 | Lead the submission with patient-harm stats. Specifically call out delays in oncology, rural patients, Medicare Advantage seniors. |
| **High Quality Sponsormaxxing** | Amazon Echo Show | Free if we hit 5+ sponsors well. We will. |

### Tier B — worth grabbing if natural

| Sponsor | Prize | How we hit it |
|---|---|---|
| **Figma Make Challenge** | Figma plushies + edu highlight | Mockup the dashboard in Figma Make before building it. Document the iteration. ~30 min of work; submission is just a screen recording. |
| **MLH Gemma** | Google swag | Use Gemma for one of the lighter agents (e.g., the policy criterion classifier, or a routing/triage step). Justify open-model use as a privacy story. |
| **MLH GoDaddy domain** | Digital gift card | Register a clean domain. Candidates: cleared.health, appeal.md, greenlight.care, paclear.ai. 5 minutes. |
| **MLH Vultr** | Portable screens | Deploy on Vultr instead of Vercel. Use the free credits. ~1 hour of switching cost. |
| **Best UI/UX** | Wacom tablet | Only if Day 2 polish goes well. Keep dashboard clinical, dense, fast (Linear/Raycast/Cursor patterns), dark mode for stage. |

### Tier B (stretch / opportunistic)

| Sponsor | Prize | Notes |
|---|---|---|
| **Zetic on-device AI** | $2,000 | Run the clinical extraction step on-device for HIPAA / PHI privacy. Real product differentiator and strong narrative — but adds meaningful integration complexity. Only commit if MVP 1 is done by end of Day 1. |
| **ASUS Ascent GX10** | Hardware ($4K+) | Available to up to 40 teams. If we get the hardware, run the bigger models locally and frame as "private inference." If not allocated, skip. |

### Tier C — skip

- Roblox Civility (different stack)
- World U / Mini App (proof-of-human adds nothing)
- Cloudinary (no media)
- Fetch.ai OmegaClaw (robotics)
- Happy Hacking Keyboard (keyboard-as-medium doesn't fit)

**Realistic prize coverage if we execute:** 1 main track + Cognition + Agentverse + Arista + 4 MLH + Social Impact + Sponsormaxxing + Figma = **~10 categories**, with ~$15K+ in cash potential and the rest in hardware/swag.

---

## Approach by lens

How to think about each pillar of the project.

### By demo (the 2–3 min video)

The structure that wins:

1. **0:00–0:20 — The hook.** Hard cut to stats: "Doctors spend 16 hours a week on this. 33% of patients harmed by the delay. Some of them die." Pause. "Watch this."
2. **0:20–1:30 — The build.** Drop a denied PA into our system. Show the agent trace as each specialist agent runs: Policy Reader extracts 5 criteria, Clinical Extractor finds evidence for each, Literature Retriever pulls 2 citations, Drafter writes, Verifier confirms every claim is grounded. The letter renders. ~90 seconds total runtime, sped up to fit.
3. **1:30–2:10 — The platform.** Cut to dashboard. Show the queue, the outcome stats, hours-saved counter. Click another case. Show audit trail.
4. **2:10–2:40 — The peer-to-peer or phone navigator.** Voice agent does its thing. ElevenLabs voice. Compelling moment.
5. **2:40–3:00 — The close.** "Built in 36 hours by a team of 3. Multi-agent on Agentverse. Cited every claim. The doctors get their afternoons back. The patients get their meds." Logo. Out.

Pre-record everything. Have a backup deck for live demo failures. If any judges want a live run, have a synthetic case ready in 30 seconds.

### By Cognition framing

Cognition's judges are real engineers. They want technical substance. Talking points:

- **Multi-agent decomposition is the architecture, not a marketing claim.** Each agent has a defined input/output contract, runs independently, and is composable. Show the diagram.
- **The verifier is the moat.** Healthcare hallucinations are dangerous. Our verifier cross-checks every claim against source evidence and refuses to ship unverifiable letters. This is exactly the "better verification for AI-generated content" theme in their prompt.
- **Eliminating professional toil — literally.** Cognition's prompt explicitly invites non-coding domains. PA is textbook professional toil: high cognitive load, high volume, low intrinsic value, perfectly automatable.
- **We used Claude Code throughout.** Eat the dog food. Mention this in the writeup; Cognition cares about agentic dev workflows.
- **Real engineering team would use this.** That's the bar. The dashboard, the audit trail, the citation grounding — these aren't fluff, they're table stakes for any practice that would actually deploy this.

If asked about technical depth in conversation: talk about the structured extraction pipeline (criteria → evidence mapping is non-trivial), the citation grounding system, the verifier's eval loop, the agent registry discoverability.

### By Agentverse framing

Don't just *use* agents — register them and demonstrate discoverability.

- All 5 specialist agents registered on Agentverse with clear descriptions and input/output schemas
- Designed so other developers could plug in their own payer-specific agents (Cigna, Aetna, BCBS variants)
- Live in the demo: query ASI:One for our agents, show them being invoked
- Talk to the Fetch.ai mentors early — they're at the event and will help you nail the registration. Don't leave this to the last 4 hours.

### By social impact framing

Lead the submission with humans, not technology. Specific, sourceable stats:

- AMA 2024 PA survey: 94% of physicians report care delays from PA
- 33% of physicians report PA leading to serious adverse events for patients
- 24% report PA leading to hospitalization
- Disproportionate impact on rural patients, Medicare Advantage seniors, oncology patients (where days matter)
- Practices in underserved areas hit hardest because they have the fewest billing staff

Frame the project as redistributing the burden — the system absorbs the toil so that small practices can serve more patients without administrative collapse.

### By UI/UX

Build clinical, not pretty. Doctors and billers don't want delight, they want speed and trust.

- Dense info, lots of keyboard shortcuts (Cmd-K command palette is mandatory)
- Citation badges everywhere — every claim is hover-to-see-source
- Audit trail visible by default, not buried in a settings panel
- Status colors that mean something (red = denied, amber = drafting, green = approved)
- Dark mode for the demo stage (judges' eyes)
- Steal patterns from Linear, Raycast, Cursor — this aesthetic reads as "we know what we're doing"

For the Best UI/UX prize specifically: don't try to win on visual flair. Win on density and speed.

---

## Risks and how to handle them

1. **Synthetic data realism.** Fake-feeling demos discount the project. Use publicly available materials: CMS coverage determinations, state insurance commissioner sample letters, real public payer policies (most are online), MIMIC-III if anyone has access. Write synthetic patients carefully against real templates.

2. **Hallucination is poison.** Healthcare + AI + judges who know healthcare = they will test for hallucinations. The verifier is non-negotiable. Have a clear story for what happens when the verifier flags a claim (the system doesn't ship the letter, it surfaces the gap to the human).

3. **Agentverse registration is real work.** Don't punt this to the last 4 hours. Get something registered by end of Day 1, even if it's a dummy agent. Iterate from there.

4. **"It's just a Claude wrapper."** This is the trap. Defense: explicit multi-agent architecture, verifier layer, citation grounding, agent registry, real product surface. Have the diagram in the demo.

5. **Live demo failures.** Pre-record the full flow as a backup video. Have the system runnable offline (cached LLM responses for the demo case) if the venue WiFi craters.

6. **Scope creep on Day 2.** The platform (MVP 2) is tempting to keep extending. Hard stop: demo polish + video gets the last 4 hours, no exceptions.

---

## Open questions to resolve before kickoff

- [ ] Final project name and domain (GoDaddy)
- [ ] Stack: Next.js + Vercel/Vultr? Python (FastAPI) for agents?
- [ ] Where do we get believable synthetic charts? (MIMIC, hand-written, Synthea?)
- [ ] Which 2–3 payer policies are we targeting in MVP 1? (Pick ones with public PDFs)
- [ ] Who owns what across the 3 of us? (Suggested: 1 on agents/orchestration, 1 on platform/UI, 1 on voice/integrations + demo prep)
- [ ] Do we register a fresh GitHub org for the project?
- [ ] Who's the demo presenter? (Pick now, they should rehearse Day 2)

---

*Update this file as decisions get made. Add notes per MVP as we hit blockers or pivots.*
