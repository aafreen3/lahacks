// ──────────────────────────────────────────────────────────────────
// Greenlight API client
//
// One typed function per endpoint exposed by agents/api/server.py.
// Streaming lives in hooks/useCaseStream.ts — this module is fetch-only.
//
// Configure the base URL via NEXT_PUBLIC_GREENLIGHT_API. Default is
// http://localhost:8000 (for local dev with `uvicorn agents.api.server:app`).
// ──────────────────────────────────────────────────────────────────

import type {
  ApplyAllFixesResult,
  ApplyFixResult,
  CaseCreateBody,
  CaseDetail,
  CaseLetter,
  CaseListItem,
  FlagshipPayload,
  ReverifyResult,
  StatsResponse,
} from "./api-types";

export const API_BASE =
  process.env.NEXT_PUBLIC_GREENLIGHT_API ?? "http://localhost:8000";

class ApiError extends Error {
  status: number;
  detail?: string;
  constructor(status: number, message: string, detail?: string) {
    super(message);
    this.status = status;
    this.detail = detail;
  }
}

async function jsonOrThrow<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let detail: string | undefined;
    try {
      const body = await res.json();
      detail = typeof body?.detail === "string" ? body.detail : JSON.stringify(body);
    } catch {
      detail = await res.text().catch(() => undefined);
    }
    throw new ApiError(
      res.status,
      `${res.status} ${res.statusText}`,
      detail,
    );
  }
  return (await res.json()) as T;
}

export const api = {
  /** GET /api/health */
  async health(): Promise<{ ok: boolean; ts: string }> {
    const res = await fetch(`${API_BASE}/api/health`);
    return jsonOrThrow(res);
  },

  /** POST /api/cases — start a new pipeline run. */
  async createCase(body: CaseCreateBody): Promise<{ case_id: string; status: string }> {
    const res = await fetch(`${API_BASE}/api/cases`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return jsonOrThrow(res);
  },

  /** GET /api/cases — queue listing for the dashboard. */
  async listCases(filters?: { status?: string; payer?: string }): Promise<CaseListItem[]> {
    const params = new URLSearchParams();
    if (filters?.status) params.set("status", filters.status);
    if (filters?.payer) params.set("payer", filters.payer);
    const qs = params.toString();
    const res = await fetch(`${API_BASE}/api/cases${qs ? `?${qs}` : ""}`);
    const data = await jsonOrThrow<{ cases: CaseListItem[] }>(res);
    return data.cases;
  },

  /** GET /api/cases/{id} — full case state (used after pipeline completes). */
  async getCase(id: string): Promise<CaseDetail> {
    const res = await fetch(`${API_BASE}/api/cases/${id}`);
    return jsonOrThrow<CaseDetail>(res);
  },

  /** GET /api/cases/{id}/letter — letter + claims + source_registry. */
  async getCaseLetter(id: string): Promise<CaseLetter> {
    const res = await fetch(`${API_BASE}/api/cases/${id}/letter`);
    return jsonOrThrow<CaseLetter>(res);
  },

  /** PATCH /api/cases/{id}/letter — persist a manually-edited letter body. */
  async updateCaseLetter(id: string, letter: string): Promise<{ ok: boolean }> {
    const res = await fetch(`${API_BASE}/api/cases/${id}/letter`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ letter }),
    });
    return jsonOrThrow(res);
  },

  /** POST /api/cases/{id}/rerun — re-pipeline an existing case. */
  async rerunCase(id: string): Promise<{ case_id: string; status: string }> {
    const res = await fetch(`${API_BASE}/api/cases/${id}/rerun`, {
      method: "POST",
    });
    return jsonOrThrow(res);
  },

  /** POST /api/cases/{id}/apply-fix — apply one suggested fix and re-verify. */
  async applyFix(
    id: string,
    claim_id: string,
    replacement?: string,
  ): Promise<ApplyFixResult> {
    const res = await fetch(`${API_BASE}/api/cases/${id}/apply-fix`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ claim_id, replacement }),
    });
    return jsonOrThrow(res);
  },

  /**
   * POST /api/cases/{id}/apply-all-fixes — iteratively apply suggested fixes
   * and re-verify until grounded, no progress, or max_iterations.
   */
  async applyAllFixes(
    id: string,
    max_iterations?: number,
  ): Promise<ApplyAllFixesResult> {
    const res = await fetch(`${API_BASE}/api/cases/${id}/apply-all-fixes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(max_iterations ? { max_iterations } : {}),
    });
    return jsonOrThrow(res);
  },

  /** POST /api/cases/{id}/reverify — re-run only the verifier. */
  async reverifyCase(id: string): Promise<ReverifyResult> {
    const res = await fetch(`${API_BASE}/api/cases/${id}/reverify`, {
      method: "POST",
    });
    return jsonOrThrow(res);
  },

  /** GET /api/stats — hours-saved metrics for the dashboard. */
  async stats(): Promise<StatsResponse> {
    const res = await fetch(`${API_BASE}/api/stats`);
    return jsonOrThrow<StatsResponse>(res);
  },

  /** GET /api/flagship-payload — fetch a ready-to-POST flagship demo body. */
  async flagshipPayload(): Promise<FlagshipPayload> {
    const res = await fetch(`${API_BASE}/api/flagship-payload`);
    return jsonOrThrow<FlagshipPayload>(res);
  },

  /** Helper used by hooks/useCaseStream — returns the SSE URL for a case. */
  streamUrl(id: string): string {
    return `${API_BASE}/api/cases/${id}/stream`;
  },
};

export { ApiError };
