import type { CaseStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

const STAGES: { key: CaseStatus | "intake"; label: string }[] = [
  { key: "submitted", label: "Submitted" },
  { key: "denied", label: "Denied" },
  { key: "drafting", label: "Appeal drafting" },
  { key: "ready_to_send", label: "Ready for review" },
  { key: "sent", label: "Appeal sent" },
  { key: "approved", label: "Decision" },
];

export function StatusTimeline({ status }: { status: CaseStatus }) {
  // Map current status to the index it represents.
  const currentIdx = (() => {
    switch (status) {
      case "submitted":
        return 0;
      case "denied":
        return 1;
      case "drafting":
        return 2;
      case "ready_to_send":
        return 3;
      case "sent":
        return 4;
      case "approved":
      case "rejected":
        return 5;
      default:
        return 0;
    }
  })();

  return (
    <ol className="relative pl-5">
      {STAGES.map((s, i) => {
        const reached = i <= currentIdx;
        const current = i === currentIdx;
        return (
          <li key={s.key} className="relative pb-3 last:pb-0">
            {/* connector */}
            {i < STAGES.length - 1 && (
              <span
                className={cn(
                  "absolute left-[-13px] top-4 h-full w-px",
                  reached ? "bg-brand-500/60" : "bg-[color:var(--border)]",
                )}
              />
            )}
            {/* dot */}
            <span
              className={cn(
                "absolute left-[-19px] top-1 h-3 w-3 rounded-full border-2",
                current
                  ? "bg-brand-500 border-brand-500"
                  : reached
                    ? "bg-brand-300 border-brand-400"
                    : "bg-[color:var(--bg-surface)] border-[color:var(--border-strong)]",
              )}
            />
            <div
              className={cn(
                "text-[12px]",
                current
                  ? "font-semibold text-[color:var(--fg)]"
                  : reached
                    ? "text-[color:var(--fg)]"
                    : "text-[color:var(--fg-subtle)]",
              )}
            >
              {s.label}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
