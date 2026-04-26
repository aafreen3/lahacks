// ──────────────────────────────────────────────────────────────────
// Type mirrors of the Pydantic models in agents/shared/models.py and
// the response shapes from agents/api/server.py.
//
// Hand-written rather than codegen'd — small enough surface that the
// trade-off favours clarity. Update both sides when fields move.
// ──────────────────────────────────────────────────────────────────

export type CaseStatusLive =
  | "running"
  | "verified"
  | "blocked_by_verifier"
  | "failed";

export type AgentName =
  | "policy_reader"
  | "literature_retriever"
  | "clinical_extractor"
  | "letter_drafter"
  | "verifier";

export const AGENT_ORDER: AgentName[] = [
  "policy_reader",
  "literature_retriever",
  "clinical_extractor",
  "letter_drafter",
  "verifier",
];

export const AGENT_DISPLAY: Record<AgentName, string> = {
  policy_reader: "Policy Reader",
  literature_retriever: "Literature Retriever",
  clinical_extractor: "Clinical Extractor",
  letter_drafter: "Letter Drafter",
  verifier: "Verifier",
};

// ── Source spans / citations / claims (mirrors of models.py) ──

export interface SourceSpan {
  span_id: string;
  source_type: string;
  document_title: string;
  text: string;
  location: string;
}

export interface ApiCitation {
  citation_id: string;
  source_type: string;
  title: string;
  reference: string;
  supporting_quote: string;
}

export interface FactualClaim {
  claim_id: string;
  claim_text: string;
  source_ids: string[];
}

export interface ClaimVerdict {
  claim_id: string;
  grounded: boolean;
  rationale: string;
  severity?: "major" | "minor" | null;
  matched_span?: SourceSpan | null;
  suggested_fix?: string | null;
}

export interface LetterSection {
  heading: string;
  body: string;
}

// ── Source registry ─────────────────────────────────────────

// Discriminated entries keyed by span_id / citation_id. Either a span
// (chart/policy) or a literature citation. UI hovers resolve here.

export type SourceRegistryEntry =
  | ({ kind: "policy" } & SourceSpan)
  | ({ kind: "chart"; criterion_id?: string } & SourceSpan)
  | ({ kind: "literature" } & ApiCitation);

export type SourceRegistry = Record<string, SourceRegistryEntry>;

// ── Live SSE event union ────────────────────────────────────

interface BaseEvent {
  elapsed_ms?: number;
}

export type StreamEvent =
  | (BaseEvent & { event: "pipeline_started" })
  | (BaseEvent & { event: "agent_started"; agent: AgentName })
  | (BaseEvent & {
      event: "agent_completed";
      agent: AgentName;
      summary: string;
      duration_ms: number;
      payload?: Record<string, unknown>;
    })
  | (BaseEvent & {
      event: "agent_failed";
      agent: AgentName;
      summary: string;
      duration_ms?: number;
      fatal?: boolean;
    })
  | (BaseEvent & {
      event: "verifier_complete";
      verified: boolean;
      ungrounded_count: number;
      verdicts?: ClaimVerdict[];
    })
  | (BaseEvent & {
      event: "pipeline_complete";
      verified: boolean;
      ungrounded_count: number;
      duration_ms: number;
    })
  | (BaseEvent & {
      event: "auto_fix_started";
      agent: "verifier";
      summary: string;
      payload?: { fixable_count: number };
    })
  | (BaseEvent & {
      event: "auto_fix_iteration";
      agent: "verifier";
      summary: string;
      payload: IterationLogEntry;
    })
  | (BaseEvent & {
      event: "auto_fix_complete";
      agent: "verifier";
      summary: string;
      payload: {
        verified: boolean;
        ungrounded_count: number;
        applied: string[];
        unmatched: string[];
        iterations_run: number;
        iteration_log: IterationLogEntry[];
      };
    })
  | (BaseEvent & {
      event: "auto_fix_failed";
      agent: "verifier";
      summary: string;
    })
  | (BaseEvent & { event: "pipeline_failed"; error: string })
  | (BaseEvent & { event: "error"; message: string });

// ── List / detail / letter response shapes ──────────────────

export interface CaseListItem {
  case_id: string;
  status: CaseStatusLive | string;
  verified: boolean | null;
  patient_name: string | null;
  diagnosis: string | null;
  treatment: string | null;
  payer: string | null;
  ungrounded_count: number | null;
  created_at: string;
  updated_at: string;
}

export interface AuditLogEntry {
  case_id: string;
  event: string;
  agent: string | null;
  summary: string | null;
  duration_ms: number | null;
  elapsed_ms: number | null;
  payload: Record<string, unknown> | null;
  ts: string;
}

export interface CaseDetail {
  case_id: string;
  status: CaseStatusLive | string;
  verified: boolean | null;
  ungrounded_count: number | null;
  patient_name: string | null;
  diagnosis: string | null;
  treatment: string | null;
  payer: string | null;
  letter: string | null;
  sections: LetterSection[];
  claims: FactualClaim[];
  verdicts: ClaimVerdict[];
  source_registry: SourceRegistry;
  audit_trail: string[];
  audit_log: AuditLogEntry[];
  error: string | null;
  payload: {
    chart: Record<string, unknown>;
    denial: Record<string, unknown>;
    policy_text: string;
    treatment?: string;
    payer?: string;
  } | null;
  created_at: string;
  updated_at: string;
}

export interface CaseLetter {
  case_id: string;
  status: CaseStatusLive | string;
  verified: boolean | null;
  ungrounded_count: number | null;
  letter: string | null;
  claims: FactualClaim[];
  verdicts: ClaimVerdict[];
  source_registry: SourceRegistry;
}

export interface FlagshipPayload {
  chart: Record<string, unknown>;
  denial: Record<string, unknown>;
  policy_text: string;
  treatment: string;
  payer: string;
}

export interface CaseCreateBody {
  chart: Record<string, unknown>;
  denial: Record<string, unknown>;
  policy_text: string;
  treatment?: string;
  payer?: string;
}

export interface StatsResponse {
  completed_cases: number;
  blocked_cases: number;
  total_cases: number;
  hours_saved: number;
  minutes_per_case: number;
}

export interface ReverifyResult {
  verdicts: ClaimVerdict[];
  ungrounded_count: number;
  verified: boolean;
  status: CaseStatusLive | string;
}

export interface IterationLogEntry {
  iteration: number;
  applied: string[];
  unmatched: string[];
  ungrounded_after: number;
  stopped: string | null;
}

export interface ApplyAllFixesResult extends ReverifyResult {
  applied: string[];
  unmatched: string[];
  iterations_run: number;
  iteration_log: IterationLogEntry[];
  max_iterations: number;
}

export interface ApplyFixResult extends ReverifyResult {
  applied: string[];
  unmatched: string[];
}
