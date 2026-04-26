// Adapter from the Python orchestrator's response into the UI's PipelineState.
// Keeps the React side dumb — no log-string parsing, all done server-side.

import type {
  AgentName,
  AgentRun,
  Claim,
  LetterResult,
  PipelineState,
} from "@/types/pipeline";

const KNOWN_AGENTS: AgentName[] = [
  "Policy Reader",
  "Clinical Extractor",
  "Literature Retriever",
  "Letter Drafter",
  "Verifier",
];

export type AppealApiResponse = {
  letter: string;
  verified: boolean;
  agents: { name: string; summary: string; duration_ms: number | null }[];
  verdicts: {
    claim_id: string;
    grounded: boolean;
    rationale: string;
    severity?: string | null;
  }[];
  audit_trail: string[];
};

function isAgentName(s: string): s is AgentName {
  return (KNOWN_AGENTS as string[]).includes(s);
}

/**
 * Fetch a real run from the FastAPI bridge.
 * Throws on network or 5xx errors — caller handles the failed-state UI.
 */
export async function fetchRealAppeal(): Promise<AppealApiResponse> {
  const res = await fetch("/api/appeal", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ case_id: "flagship" }),
  });
  if (!res.ok) {
    const detail = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(detail.error ?? `HTTP ${res.status}`);
  }
  return res.json();
}

/**
 * Build the final PipelineState from a real orchestrator response.
 * The hook drives a quick "playback" animation against this — see usePipeline.
 */
export function buildPipelineStateFromResponse(
  resp: AppealApiResponse,
  startedAt: number,
): PipelineState {
  // Map server agent runs → AgentRuns. Use known order if any are missing.
  const agentByName = new Map(resp.agents.map((a) => [a.name, a]));
  const agents: AgentRun[] = KNOWN_AGENTS.map((name) => {
    const r = agentByName.get(name);
    const isVerifier = name === "Verifier";
    const flaggedFlow = !resp.verified;
    return {
      name,
      status: !r
        ? "idle"
        : isVerifier && flaggedFlow
          ? "flagged"
          : "done",
      startedAt: null,
      durationMs: r?.duration_ms ?? null,
      summary: r?.summary ?? null,
    };
  });

  const flaggedClaims: Claim[] = resp.verdicts
    .filter((v) => !v.grounded)
    .map((v) => ({
      text: v.rationale,
      source_id: v.claim_id, // we don't get the original cited source_id back
      verified: false,
      reason: v.rationale,
    }));

  const letter: LetterResult | null = resp.letter
    ? { body: resp.letter, claims: [] }
    : null;

  return {
    status: resp.verified ? "done" : "failed",
    startedAt,
    agents,
    letter,
    flaggedClaims,
  };
}
