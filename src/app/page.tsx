"use client";

import { useEffect, useState } from "react";
import { Play, RotateCcw } from "lucide-react";
import { MacOSWindow } from "@/components/MacOSWindow";
import { Sidebar } from "@/components/Sidebar";
import { CaseHeader } from "@/components/CaseHeader";
import { ActivityMonitor } from "@/components/ActivityMonitor";
import { LetterDocument } from "@/components/LetterDocument";
import { NotificationCard } from "@/components/NotificationCard";
import { MOCK_CASES } from "@/mocks/cases";
import { usePipeline } from "@/hooks/usePipeline";
import { cn } from "@/lib/cn";

export default function Home() {
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(
    MOCK_CASES[0]?.id ?? null,
  );
  const selectedCase =
    MOCK_CASES.find((c) => c.id === selectedCaseId) ?? null;

  const { state, run, reset, error, mode } = usePipeline();
  const isRunning = state.status === "running";
  const hasRun = state.status !== "idle";

  // Notification visibility — auto-shown when verifier flags, dismissible by user.
  const [notifDismissed, setNotifDismissed] = useState(false);
  useEffect(() => {
    if (state.flaggedClaims.length > 0) setNotifDismissed(false);
  }, [state.flaggedClaims.length]);

  const visibleFlagged =
    notifDismissed ? [] : state.flaggedClaims;

  const handleReset = () => {
    setNotifDismissed(true);
    reset();
  };

  return (
    <main className="min-h-dvh bg-canvas p-6 lg:p-10">
      <MacOSWindow
        trailing={
          <kbd className="text-[11px] font-medium text-fg-subtle border border-line rounded px-1.5 py-0.5 bg-white/5">
            ⌘K
          </kbd>
        }
      >
        <Sidebar
          cases={MOCK_CASES}
          selectedCaseId={selectedCaseId}
          onSelectCase={setSelectedCaseId}
        />

        <section className="flex-1 min-w-0 flex flex-col">
          <CaseHeader case_={selectedCase} />

          <div className="flex-1 min-h-0 overflow-y-auto px-8 py-6 space-y-6">
            {/* Action row */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={run}
                disabled={isRunning || !selectedCase}
                className={cn(
                  "inline-flex items-center gap-1.5 h-8 px-3 rounded-md text-[13px] font-medium",
                  "bg-blue text-white hover:bg-blue/90 transition-colors",
                  "disabled:bg-blue/40 disabled:cursor-not-allowed",
                  "focus:outline-none focus-visible:ring-2 focus-visible:ring-blue/60",
                )}
              >
                <Play className="w-3 h-3" fill="currentColor" />
                {isRunning ? "Running…" : "Run pipeline"}
              </button>
              {hasRun && !isRunning && (
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md text-[13px] text-fg-muted hover:bg-white/5 hover:text-fg transition-colors"
                >
                  <RotateCcw className="w-3 h-3" />
                  Reset
                </button>
              )}
              <span className="ml-auto text-[11px] text-fg-subtle uppercase tracking-wider">
                {mode === "real" ? "Live agents" : "Mock pipeline"}
              </span>
            </div>

            {error && (
              <div className="rounded-md border border-red/40 bg-red/10 px-3 py-2 text-[13px] text-red">
                <strong>Pipeline error:</strong> {error}
              </div>
            )}

            <ActivityMonitor state={state} />

            <LetterDocument
              letter={state.letter}
              flaggedSourceIds={state.flaggedClaims.map((c) => c.source_id)}
            />
          </div>
        </section>
      </MacOSWindow>

      <NotificationCard
        claims={visibleFlagged}
        onDismiss={() => setNotifDismissed(true)}
      />
    </main>
  );
}
