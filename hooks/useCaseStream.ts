"use client";

// ──────────────────────────────────────────────────────────────────
// useCaseStream — subscribes to /api/cases/{id}/stream via EventSource
// and reduces the event log into a friendlier shape for the UI:
//
//   {
//     status:    "running" | "verified" | "blocked" | "failed" | "idle",
//     agents:    Map<AgentName, AgentRunState>,
//     verdict:   { verified, ungroundedCount } | null,
//     duration:  number | null,
//     events:    StreamEvent[]   // raw, in order — useful for the audit pane
//     error:     string | null,
//   }
//
// The hook is idempotent: replayed events from the server (which fires
// when a consumer reconnects mid-run) drop in cleanly because the
// reducer dispatches by agent name, not by sequence index.
// ──────────────────────────────────────────────────────────────────

import { useEffect, useReducer, useRef } from "react";
import { api } from "@/lib/api";
import type { AgentName, StreamEvent } from "@/lib/api-types";
import { AGENT_ORDER } from "@/lib/api-types";

export type AgentRunState = {
  agent: AgentName;
  status: "pending" | "running" | "done" | "failed";
  startedAt: number | null;
  durationMs: number | null;
  summary: string | null;
};

export type StreamStatus = "idle" | "connecting" | "running" | "verified" | "blocked" | "failed";

export interface CaseStreamState {
  status: StreamStatus;
  agents: Record<AgentName, AgentRunState>;
  verdict: { verified: boolean; ungroundedCount: number } | null;
  durationMs: number | null;
  events: StreamEvent[];
  error: string | null;
}

function initialAgents(): Record<AgentName, AgentRunState> {
  const out = {} as Record<AgentName, AgentRunState>;
  for (const a of AGENT_ORDER) {
    out[a] = {
      agent: a,
      status: "pending",
      startedAt: null,
      durationMs: null,
      summary: null,
    };
  }
  return out;
}

const initial: CaseStreamState = {
  status: "idle",
  agents: initialAgents(),
  verdict: null,
  durationMs: null,
  events: [],
  error: null,
};

type Action =
  | { type: "reset" }
  | { type: "connecting" }
  | { type: "event"; event: StreamEvent }
  | { type: "transport_error"; error: string };

function reducer(state: CaseStreamState, action: Action): CaseStreamState {
  switch (action.type) {
    case "reset":
      return initial;
    case "connecting":
      return { ...initial, status: "connecting" };
    case "transport_error":
      return { ...state, status: "failed", error: action.error };
    case "event": {
      const ev = action.event;
      const events = state.events.concat(ev);
      switch (ev.event) {
        case "pipeline_started":
          return { ...state, status: "running", events, error: null };
        case "agent_started": {
          const agents = {
            ...state.agents,
            [ev.agent]: {
              ...state.agents[ev.agent],
              status: "running",
              startedAt: ev.elapsed_ms ?? null,
            } as AgentRunState,
          };
          return { ...state, status: "running", agents, events };
        }
        case "agent_completed": {
          const agents = {
            ...state.agents,
            [ev.agent]: {
              ...state.agents[ev.agent],
              status: "done",
              durationMs: ev.duration_ms ?? null,
              summary: ev.summary ?? null,
            } as AgentRunState,
          };
          return { ...state, agents, events };
        }
        case "agent_failed": {
          const agents = {
            ...state.agents,
            [ev.agent]: {
              ...state.agents[ev.agent],
              status: "failed",
              durationMs: ev.duration_ms ?? null,
              summary: ev.summary ?? null,
            } as AgentRunState,
          };
          return { ...state, agents, events };
        }
        case "verifier_complete":
          return {
            ...state,
            verdict: { verified: ev.verified, ungroundedCount: ev.ungrounded_count },
            events,
          };
        case "pipeline_complete":
          return {
            ...state,
            status: ev.verified ? "verified" : "blocked",
            verdict: state.verdict ?? {
              verified: ev.verified,
              ungroundedCount: ev.ungrounded_count,
            },
            durationMs: ev.duration_ms,
            events,
          };
        case "auto_fix_started":
        case "auto_fix_iteration":
        case "auto_fix_failed":
          // Pure progress signals — keep accumulating, status unchanged.
          return { ...state, events };
        case "auto_fix_complete":
          return {
            ...state,
            status: ev.payload.verified ? "verified" : "blocked",
            verdict: {
              verified: ev.payload.verified,
              ungroundedCount: ev.payload.ungrounded_count,
            },
            events,
          };
        case "pipeline_failed":
          return { ...state, status: "failed", error: ev.error, events };
        case "error":
          return { ...state, status: "failed", error: ev.message, events };
        default:
          return { ...state, events };
      }
    }
    default:
      return state;
  }
}

export function useCaseStream(caseId: string | null) {
  const [state, dispatch] = useReducer(reducer, initial);
  const sourceRef = useRef<EventSource | null>(null);

  useEffect(() => {
    if (!caseId) return;
    dispatch({ type: "connecting" });
    const es = new EventSource(api.streamUrl(caseId));
    sourceRef.current = es;

    es.onmessage = (msg) => {
      try {
        const parsed = JSON.parse(msg.data) as StreamEvent;
        dispatch({ type: "event", event: parsed });
      } catch (e) {
        console.warn("useCaseStream: failed to parse event", e, msg.data);
      }
    };
    es.onerror = () => {
      // EventSource auto-reconnects on transient errors. Only surface a
      // hard error if we're not already in a terminal state.
      if (state.status !== "verified" && state.status !== "blocked" && state.status !== "failed") {
        // No-op: let auto-reconnect retry.
      }
    };

    return () => {
      es.close();
      sourceRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional, only re-subscribe on case_id change
  }, [caseId]);

  return state;
}
