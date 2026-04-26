// Types for the appeal pipeline UI. The shape mirrors what Person A's
// orchestrator returns; until that lands we drive the UI from a mock
// (see src/mocks/pipelineRun.ts).

export type AgentName =
  | "Policy Reader"
  | "Clinical Extractor"
  | "Literature Retriever"
  | "Letter Drafter"
  | "Verifier";

export type AgentStatus = "idle" | "running" | "done" | "flagged" | "failed";

export type AgentRun = {
  name: AgentName;
  status: AgentStatus;
  startedAt: number | null;
  durationMs: number | null;
  summary: string | null;
};

export type Claim = {
  text: string;
  source_id: string;
  verified: boolean;
  reason?: string; // populated by the Verifier when verified=false
};

export type LetterResult = {
  body: string; // markdown
  claims: Claim[];
};

export type CaseStatus =
  | "intake"
  | "drafting"
  | "verifying"
  | "ready"
  | "flagged"
  | "sent"
  | "approved"
  | "denied";

export type CaseSummary = {
  id: string;
  slug: string; // "Flagship", "Case 2"
  patient: { name: string; age: number; sex: "M" | "F" };
  treatment: string;
  payer: string;
  status: CaseStatus;
};

export type PipelineState = {
  status: "idle" | "running" | "done" | "failed";
  startedAt: number | null;
  agents: AgentRun[];
  letter: LetterResult | null;
  flaggedClaims: Claim[];
};
