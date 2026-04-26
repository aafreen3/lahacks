"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { AgentRun, PipelineState } from "@/types/pipeline";
import {
  AGENT_DONE_SUMMARY,
  AGENT_DURATIONS_MS,
  AGENT_ORDER,
  FLAGGED_CLAIMS,
  FLAGSHIP_LETTER_RESULT,
  makeInitialAgents,
} from "@/mocks/pipelineRun";
import { fetchRealAppeal, buildPipelineStateFromResponse } from "@/lib/realPipeline";

// Set NEXT_PUBLIC_PIPELINE_MOCK=1 in .env.local to keep using the mock
// (faster, no backend). Default is real — fetches /api/appeal which proxies
// to the Python FastAPI bridge.
const USE_MOCK = process.env.NEXT_PUBLIC_PIPELINE_MOCK === "1";

// Mock playback speed. 1.0 = realistic ~38s. 0.2 = dev-friendly ~7s.
const MOCK_SPEED = 0.2;

// Real-pipeline reveal cadence: once the orchestrator returns, we stagger
// agent rows into their final state for visual continuity (real takes 30-90s
// in a single response, no per-agent progress to display live).
const REAL_REVEAL_DELAY_MS = 220;

const initialState: PipelineState = {
  status: "idle",
  startedAt: null,
  agents: makeInitialAgents(),
  letter: null,
  flaggedClaims: [],
};

function makeRunningAgents(): AgentRun[] {
  // All five marked running so the UI shows spinners while waiting on the
  // real backend (which doesn't expose per-agent progress events).
  const startedAt = Date.now();
  return AGENT_ORDER.map((name) => ({
    name,
    status: "running",
    startedAt,
    durationMs: null,
    summary: null,
  }));
}

export function usePipeline() {
  const [state, setState] = useState<PipelineState>(initialState);
  const [error, setError] = useState<string | null>(null);
  const cancelledRef = useRef(false);

  useEffect(() => {
    return () => {
      cancelledRef.current = true;
    };
  }, []);

  const reset = useCallback(() => {
    cancelledRef.current = true;
    setState(initialState);
    setError(null);
    setTimeout(() => {
      cancelledRef.current = false;
    }, 0);
  }, []);

  const runMock = useCallback(async () => {
    setState({
      status: "running",
      startedAt: Date.now(),
      agents: makeInitialAgents(),
      letter: null,
      flaggedClaims: [],
    });

    for (let i = 0; i < AGENT_ORDER.length; i++) {
      if (cancelledRef.current) return;
      const name = AGENT_ORDER[i];
      const isVerifier = name === "Verifier";
      const startedAt = Date.now();

      setState((s) => ({
        ...s,
        agents: s.agents.map((a, idx) =>
          idx === i ? { ...a, status: "running", startedAt } : a,
        ),
      }));

      await sleep(AGENT_DURATIONS_MS[name] * MOCK_SPEED);
      if (cancelledRef.current) return;

      setState((s) => ({
        ...s,
        agents: s.agents.map((a, idx) =>
          idx === i
            ? {
                ...a,
                status: isVerifier ? "flagged" : "done",
                durationMs: Date.now() - (a.startedAt ?? startedAt),
                summary: AGENT_DONE_SUMMARY[name],
              }
            : a,
        ),
      }));
    }

    if (cancelledRef.current) return;
    setState((s) => ({
      ...s,
      status: "failed",
      letter: FLAGSHIP_LETTER_RESULT,
      flaggedClaims: FLAGGED_CLAIMS,
    }));
  }, []);

  const runReal = useCallback(async () => {
    const startedAt = Date.now();

    // Show all rows as running while we wait. The real orchestrator returns
    // one response after 30-90s; no per-agent progress until we stream events.
    setState({
      status: "running",
      startedAt,
      agents: makeRunningAgents(),
      letter: null,
      flaggedClaims: [],
    });

    let final: PipelineState;
    try {
      const resp = await fetchRealAppeal();
      if (cancelledRef.current) return;
      final = buildPipelineStateFromResponse(resp, startedAt);
    } catch (err) {
      if (cancelledRef.current) return;
      const msg = err instanceof Error ? err.message : String(err);
      setError(msg);
      setState((s) => ({
        ...s,
        status: "failed",
        agents: s.agents.map((a) => ({
          ...a,
          status: "failed",
          summary: "request failed",
        })),
      }));
      return;
    }

    // Stagger the reveal: walk each agent into its final state for some
    // visual continuity instead of a single jarring snap.
    for (let i = 0; i < final.agents.length; i++) {
      if (cancelledRef.current) return;
      await sleep(REAL_REVEAL_DELAY_MS);
      setState((s) => ({
        ...s,
        agents: s.agents.map((a, idx) => (idx <= i ? final.agents[idx] : a)),
      }));
    }

    if (cancelledRef.current) return;
    setState((s) => ({
      ...s,
      status: final.status,
      letter: final.letter,
      flaggedClaims: final.flaggedClaims,
    }));
  }, []);

  const run = useCallback(async () => {
    cancelledRef.current = false;
    setError(null);
    if (USE_MOCK) await runMock();
    else await runReal();
  }, [runMock, runReal]);

  return { state, run, reset, error, mode: USE_MOCK ? "mock" : "real" };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
