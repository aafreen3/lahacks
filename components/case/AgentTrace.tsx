import { CheckCircle2, AlertTriangle, Workflow } from "lucide-react";
import type { AgentTraceStep } from "@/lib/types";
import { cn } from "@/lib/utils";

export function AgentTrace({
  steps,
  className,
}: {
  steps: AgentTraceStep[];
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-md border border-[color:var(--border)] bg-[color:var(--bg-surface)] p-4",
        className,
      )}
    >
      <div className="flex items-center gap-2 pb-3 mb-3 border-b border-[color:var(--border)]">
        <Workflow className="h-3.5 w-3.5 text-brand-500" />
        <span className="text-xs font-semibold tracking-tight">
          Agent reasoning trace
        </span>
      </div>
      <ol className="space-y-3">
        {steps.map((s, i) => {
          const isFlagged = s.status === "flagged";
          return (
            <li key={s.id} className="flex gap-3">
              <div className="shrink-0">
                <div
                  className={cn(
                    "h-5 w-5 rounded-full grid place-items-center",
                    isFlagged
                      ? "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300"
                      : "bg-brand-100 text-brand-700 dark:bg-brand-800/40 dark:text-brand-300",
                  )}
                >
                  {isFlagged ? (
                    <AlertTriangle className="h-3 w-3" />
                  ) : (
                    <CheckCircle2 className="h-3 w-3" />
                  )}
                </div>
                {i < steps.length - 1 && (
                  <div className="ml-2.5 mt-1 h-6 w-px bg-[color:var(--border)]" />
                )}
              </div>
              <div className="min-w-0 -mt-0.5">
                <div className="flex items-center gap-2">
                  <div className="text-[12px] font-medium">{s.agent}</div>
                  <div className="text-[10px] text-[color:var(--fg-subtle)]">
                    {(s.durationMs / 1000).toFixed(1)}s
                  </div>
                </div>
                <div
                  className={cn(
                    "text-[11px] mt-0.5 leading-relaxed",
                    isFlagged
                      ? "text-amber-700 dark:text-amber-300"
                      : "text-[color:var(--fg-muted)]",
                  )}
                >
                  {s.summary}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
