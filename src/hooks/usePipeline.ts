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

// Default playback speed for the mock pipeline. 1.0 = realistic timing
// (~38s total). 0.2 = dev-friendly (~7s total). Bump to 1.0 for demo recording.
const SPEED = 0.2;

const initialState: PipelineState = {
  status: "idle",
  startedAt: null,
  agents: makeInitialAgents(),
  letter: null,
  flaggedClaims: [],
};

export function usePipeline() {
  const [state, setState] = useState<PipelineState>(initialState);
  const cancelledRef = useRef(false);

  // Cleanup on unmount: prevent state writes after teardown.
  useEffect(() => {
    return () => {
      cancelledRef.current = true;
    };
  }, []);

  const reset = useCallback(() => {
    cancelledRef.current = true;
    setState(initialState);
    // Re-arm for the next run.
    setTimeout(() => {
      cancelledRef.current = false;
    }, 0);
  }, []);

  const run = useCallback(async () => {
    cancelledRef.current = false;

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

      // Mark this agent as running.
      setState((s) => ({
        ...s,
        agents: s.agents.map((a, idx) =>
          idx === i ? { ...a, status: "running", startedAt } : a,
        ),
      }));

      const realDuration = AGENT_DURATIONS_MS[name] * SPEED;
      await sleep(realDuration);

      if (cancelledRef.current) return;

      // Mark this agent as done (or flagged, for verifier in this mock).
      const finalStatus: AgentRun["status"] = isVerifier ? "flagged" : "done";

      setState((s) => ({
        ...s,
        agents: s.agents.map((a, idx) =>
          idx === i
            ? {
                ...a,
                status: finalStatus,
                durationMs: Date.now() - (a.startedAt ?? startedAt),
                summary: AGENT_DONE_SUMMARY[name],
              }
            : a,
        ),
      }));
    }

    // After the last agent, populate letter + flagged claims, set final status.
    if (cancelledRef.current) return;
    setState((s) => ({
      ...s,
      status: "failed", // verifier flagged → letter held
      letter: FLAGSHIP_LETTER_RESULT,
      flaggedClaims: FLAGGED_CLAIMS,
    }));
  }, []);

  return { state, run, reset };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
