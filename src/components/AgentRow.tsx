"use client";

import { motion } from "framer-motion";
import { Check, AlertTriangle, Loader2, Circle } from "lucide-react";
import { cn } from "@/lib/cn";
import type { AgentRun } from "@/types/pipeline";

interface AgentRowProps {
  run: AgentRun;
}

function StatusIcon({ status }: { status: AgentRun["status"] }) {
  if (status === "running")
    return <Loader2 className="w-3.5 h-3.5 text-blue animate-spin" />;
  if (status === "done")
    return <Check className="w-3.5 h-3.5 text-green" strokeWidth={3} />;
  if (status === "flagged")
    return <AlertTriangle className="w-3.5 h-3.5 text-red" strokeWidth={2.5} />;
  if (status === "failed")
    return <AlertTriangle className="w-3.5 h-3.5 text-red" strokeWidth={2.5} />;
  return <Circle className="w-3.5 h-3.5 text-fg-subtle" strokeWidth={1.5} />;
}

function formatDuration(ms: number | null): string {
  if (ms == null) return "";
  const s = ms / 1000;
  return s < 10 ? `${s.toFixed(1)}s` : `${Math.round(s)}s`;
}

export function AgentRow({ run }: AgentRowProps) {
  const isRunning = run.status === "running";
  const isFlagged = run.status === "flagged" || run.status === "failed";

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 320, damping: 28 }}
      className={cn(
        "relative flex items-center gap-3 h-9 px-3 rounded-md",
        "border-l-2",
        isRunning && "border-l-blue/80 bg-blue/5",
        isFlagged && "border-l-red bg-red/5",
        !isRunning && !isFlagged && "border-l-transparent",
      )}
    >
      <div className="w-3.5 h-3.5 flex items-center justify-center shrink-0">
        <StatusIcon status={run.status} />
      </div>

      <div
        className={cn(
          "text-sm truncate min-w-0 flex-1",
          isFlagged ? "text-red" : "text-fg",
          run.status === "idle" && "text-fg-subtle",
        )}
      >
        {run.name}
      </div>

      <div
        className={cn(
          "text-xs tabular-nums w-12 text-right shrink-0",
          isFlagged ? "text-red/80" : "text-fg-muted",
          run.status === "idle" && "text-fg-subtle/60",
        )}
      >
        {formatDuration(run.durationMs)}
      </div>

      <div
        className={cn(
          "text-sm truncate w-44 text-right shrink-0",
          isFlagged ? "text-red/90" : "text-fg-muted",
          run.status === "idle" && "text-fg-subtle/60",
        )}
      >
        {run.summary ?? (run.status === "running" ? "working…" : "")}
      </div>
    </motion.div>
  );
}
