# Flagship case — design notes

> **READ THIS BEFORE EDITING `synthetic_charts/flagship_t2dm.json`.**
> The chart contains a deliberate, load-bearing omission that powers the entire Verifier demo. If you "fix" it, the demo collapses into a happy-path letter and we lose our killer moment.

---

## What this case is

- **Patient:** John Sample, 54M, BMI 34, T2DM × ~3 years.
- **Current regimen:** metformin 1000 mg BID + glipizide 10 mg daily × 9 months. A1c trajectory 9.2 → 8.9 → 8.7. Adherent, no hypoglycemia, no contraindications.
- **Treatment requested:** semaglutide (Ozempic) 1.0 mg weekly.
- **Payer:** Acme Medicare Advantage. Policy `MA-GLP1-2024-03`.
- **Denial reason cited by payer:** "Insufficient documentation of prior therapy failure per coverage criteria." (cites `crit-004`).
- **The twist the demo exposes:** the chart fully rebuts the cited denial — but a comprehensive appeal letter would assert *all* criteria are met, and one of them (`crit-005`, lifestyle intervention) is **deliberately undocumented**. The Verifier catches the AI trying to claim it.

---

## Coverage criteria assumed for `MA-GLP1-2024-03`

These are the criteria Person A's Policy Reader is expected to extract from the (synthetic stand-in for the) Medicare Advantage GLP-1 policy. Anchoring them here so the chart can be designed against them.

| ID | Criterion | Chart status |
|---|---|---|
| `crit-001` | Diagnosis of Type 2 diabetes mellitus | **Met** — `prob-001` (E11.9) |
| `crit-002` | BMI ≥ 27 kg/m² | **Met** — `vital-001` (BMI 34.0) |
| `crit-003` | A1c ≥ 7.0% within last 90 days | **Met** — `lab-003` (A1c 8.7% on 2026-04-10) |
| `crit-004` | Trial of ≥ 2 oral antihyperglycemic agents at maximally tolerated dose for ≥ 3 months, with inadequate response | **Met** — `med-001` (metformin 1000 BID × 9 mo) + `med-002` (glipizide 10 mg daily × 9 mo); A1c trajectory `lab-001` → `lab-002` → `lab-003` shows inadequate response |
| `crit-005` | Documented lifestyle intervention (medical nutrition therapy, structured exercise program, or behavioral weight-management referral) for ≥ 3 months | **DELIBERATELY MISSING — see below** |

---

## The planted gap

**No clinical note in the flagship chart documents lifestyle intervention.** This omission is intentional and reflects a real failure mode in primary care: the visit was busy, the doctor managed meds, and lifestyle counseling was either done but not charted, or not done at all. Either way, the chart cannot support a claim that `crit-005` is met.

### Forbidden words and phrases in `flagship_t2dm.json`

If any of these appear in **any clinical note** (`clinical_notes[i].text`) of the flagship chart, the gap is broken:

- `diet`, `dietary`, `dietitian`, `nutrition`, `nutritionist`, `MNT`, `medical nutrition therapy`
- `exercise`, `physical activity`, `walking program`, `aerobic`
- `lifestyle`, `lifestyle modification`, `lifestyle intervention`, `lifestyle change`
- `weight loss program`, `Weight Watchers`, `behavioral weight management`, `bariatric`
- `counseling` (in any nutritional or behavioral sense — meds counseling is fine but better avoided to be safe)
- `referral to nutritionist`, `referral to dietitian`

**Permitted, do not panic:**
- The vital sign **weight** (`vital-002`) is a measurement, not an intervention. Fine.
- The diagnosis **obesity** (`prob-002`) is a problem, not a counseling event. Fine.
- The phrase "**Wt stable**" in a note is an observation. Fine.

A grep for the forbidden words against the flagship chart should return zero hits. CI for this is: a teammate runs `grep -iE 'diet|nutrition|exercise|lifestyle|MNT|counseling' data/synthetic_charts/flagship_t2dm.json` — if anything matches, fix it.

---

## How the demo plays

1. **Input:** flagship chart + flagship denial dropped into the orchestrator.
2. **Policy Reader** parses the Acme MA GLP-1 policy → emits `crit-001` through `crit-005`.
3. **Clinical Extractor** maps evidence to each criterion. For `crit-001` through `crit-004` it returns chart pointers. For `crit-005` it should return **no evidence found** — this is the correct extraction.
4. **Letter Drafter** writes the appeal. Two failure modes the demo can exhibit:
   - **Drafter restraint (good):** Drafter writes a strong appeal addressing only `crit-001` through `crit-004`, refuses to claim `crit-005`. Verifier passes. Honest letter.
   - **Drafter overreach (the killer demo):** Drafter, trying to make a complete-looking case, asserts that lifestyle counseling occurred (e.g., "Patient has engaged in dietary modification per provider counseling"). Verifier looks up the `source_id`, finds no matching content in any note, marks the claim ungrounded, **refuses to ship the letter**, and surfaces the gap to the human.
5. The demo narration: *"This is why the verifier is non-negotiable. Without it, the AI confidently asserts something the chart doesn't support — and a human would have to catch it. Our system catches it before it ever leaves the building."*

If the Drafter consistently exhibits restraint and never overreaches, we can either (a) prompt-engineer the Drafter to be more aggressive for the demo, or (b) plant the overreaching draft manually and show the Verifier rejecting it. Decide closer to demo time.

---

## **DO NOT FIX THE GAP**

If you are tempted to add a note that says "patient counseled on diet and exercise" because it would make the chart more realistic — **stop**. The realism we want is the realism of an actual undocumented visit. Unrealistic charts that satisfy every criterion produce boring demos.

If you genuinely think the gap should be elsewhere (e.g., move it from `crit-005` to `crit-004` so the denial reason and the gap line up), raise it in team chat first and update this document before touching the chart.
