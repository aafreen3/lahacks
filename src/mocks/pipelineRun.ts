// Deterministic fake pipeline used for UI development before Person A's
// orchestrator lands. Once the real backend exists, swap usePipeline's
// `runMockPipeline` call for `runRealPipeline` (POST /api/appeal).
//
// Times here are scaled by SPEED at runtime in usePipeline. Dev-friendly
// default is fast; bump to 1.0 for demo recording.

import type { AgentName, AgentRun, Claim, LetterResult } from "@/types/pipeline";

// Realistic durations per agent (ms). Total ~38s at SPEED=1.
export const AGENT_DURATIONS_MS: Record<AgentName, number> = {
  "Policy Reader": 4200,
  "Clinical Extractor": 12800,
  "Literature Retriever": 3100,
  "Letter Drafter": 15300,
  Verifier: 4600,
};

// What each agent reports as its done-summary (string in the AgentRow).
export const AGENT_DONE_SUMMARY: Record<AgentName, string> = {
  "Policy Reader": "5 criteria extracted",
  "Clinical Extractor": "4/5 evidenced",
  "Literature Retriever": "7 citations",
  "Letter Drafter": "12 claims drafted",
  Verifier: "11 verified · 1 flagged",
};

export const AGENT_ORDER: AgentName[] = [
  "Policy Reader",
  "Clinical Extractor",
  "Literature Retriever",
  "Letter Drafter",
  "Verifier",
];

// What the Verifier emits when the flagged-claim demo fires.
// crit-005 is the planted gap from data/flagship_case_notes.md.
export const FLAGGED_CLAIMS: Claim[] = [
  {
    text:
      "Patient has engaged in documented lifestyle intervention including dietary modification and structured exercise per prior provider counseling.",
    source_id: "crit-005",
    verified: false,
    reason:
      "Source crit-005 (lifestyle intervention) cited but no supporting span found in any clinical note for this case.",
  },
];

// The would-have-shipped letter body for the flagship case.
// Markdown; cited claims use [source_id] inline pills.
export const FLAGSHIP_LETTER_BODY = `**April 24, 2026**

Acme Medicare Advantage
Appeals Department

Re: Member ACME-MA-99887766 · John Sample (DOB 1971-08-12)
Reference: Denial ACME-DEN-2026-04-22-FLAGSHIP

Dear Reviewer,

This letter formally appeals the denial of semaglutide (Ozempic) 1.0 mg subcutaneous weekly for our patient, John Sample, a 54-year-old male with type 2 diabetes mellitus.

The cited denial reason — insufficient documentation of prior therapy failure — is rebutted by the documented record. The patient has been treated with metformin 1000 mg twice daily for over three years [med-001] and glipizide 10 mg daily for the past nine months [med-002], both at maximally tolerated doses. Despite adherence, his hemoglobin A1c trajectory of 9.2% → 8.9% → 8.7% [lab-001, lab-002, lab-003] over this period demonstrates inadequate glycemic response.

Per the SUSTAIN clinical program [sustain-2], once-weekly semaglutide added to metformin produces clinically meaningful HbA1c reductions in patients in this exact scenario. Cardiovascular outcome data from SUSTAIN 6 [sustain-6] further supports the safety of semaglutide in patients with multiple risk factors.

The patient's BMI of 34 [vital-001] additionally satisfies the obesity criterion under your policy.

We respectfully request reconsideration of this prior authorization request.

Sincerely,
Dr. R. Chen, MD
Endocrinology
NPI 1234567890
`;

export const FLAGSHIP_LETTER_RESULT: LetterResult = {
  body: FLAGSHIP_LETTER_BODY,
  claims: [
    { text: "Patient on metformin 1000 mg BID > 3 years", source_id: "med-001", verified: true },
    { text: "Patient on glipizide 10 mg daily x 9 months", source_id: "med-002", verified: true },
    { text: "A1c trajectory 9.2 → 8.9 → 8.7", source_id: "lab-001", verified: true },
    { text: "Patient BMI 34", source_id: "vital-001", verified: true },
    { text: "SUSTAIN 2 supports semaglutide on metformin", source_id: "sustain-2", verified: true },
    { text: "SUSTAIN 6 supports CV safety", source_id: "sustain-6", verified: true },
    ...FLAGGED_CLAIMS,
  ],
};

// Build an initial idle list of AgentRuns.
export function makeInitialAgents(): AgentRun[] {
  return AGENT_ORDER.map((name) => ({
    name,
    status: "idle",
    startedAt: null,
    durationMs: null,
    summary: null,
  }));
}
