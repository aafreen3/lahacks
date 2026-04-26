"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/cn";
import type { PipelineState } from "@/types/pipeline";
import { AgentRow } from "./AgentRow";

interface ActivityMonitorProps {
  state: PipelineState;
}

function useElapsed(startedAt: number | null, isRunning: boolean): number {
  const [now, setNow] = useState<number>(Date.now());
  useEffect(() => {
    if (!isRunning || startedAt == null) return;
    let raf = 0;
    const tick = () => {
      setNow(Date.now());
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isRunning, startedAt]);
  if (startedAt == null) return 0;
  return now - startedAt;
}

function formatElapsed(ms: number): string {
  const s = ms / 1000;
  return s < 10 ? `${s.toFixed(1)}s` : `${Math.round(s)}s`;
}

export function ActivityMonitor({ state }: ActivityMonitorProps) {
  const isRunning = state.status === "running";
  const elapsed = useElapsed(state.startedAt, isRunning);
  const showElapsed = state.status !== "idle";

  return (
    <motion.div
      layout
      className={cn(
        "rounded-lg border border-line bg-white/[0.03] backdrop-blur-xl",
        "shadow-[0_1px_2px_rgba(0,0,0,0.2)]",
      )}
    >
      {/* Header */}
      <div className="flex items-center justify-between h-9 px-4 border-b border-line">
        <div className="flex items-center gap-2">
          <span className="text-[13px] font-semibold text-fg tracking-tight">
            Pipeline
          </span>
          {state.status === "failed" && (
            <span className="text-[11px] uppercase font-semibold tracking-wider text-red">
              held
            </span>
          )}
          {state.status === "done" && (
            <span className="text-[11px] uppercase font-semibold tracking-wider text-green">
              ready
            </span>
          )}
        </div>
        {showElapsed && (
          <span className="text-xs text-fg-muted tabular-nums">
            {formatElapsed(elapsed)}
          </span>
        )}
      </div>

      {/* Body */}
      <div className="p-2 space-y-0.5">
        <AnimatePresence initial={false}>
          {state.agents.map((run) => (
            <AgentRow key={run.name} run={run} />
          ))}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
