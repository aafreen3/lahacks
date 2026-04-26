import type { CaseStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

const STATUS: Record<
  CaseStatus,
  { label: string; dot: string; tone: "approved" | "amber" | "red" | "slate" }
> = {
  approved:       { label: "Approved",        dot: "bg-brand-500", tone: "approved" },
  sent:           { label: "Sent",            dot: "bg-brand-500", tone: "approved" },
  drafting:       { label: "Drafting",        dot: "bg-amber-500", tone: "amber" },
  ready_to_send:  { label: "Ready for review",dot: "bg-amber-500", tone: "amber" },
  denied:         { label: "Denied",          dot: "bg-red-500",   tone: "red" },
  rejected:       { label: "Rejected",        dot: "bg-red-500",   tone: "red" },
  submitted:      { label: "Submitted",       dot: "bg-slate-500", tone: "slate" },
};

export function StatusBadge({
  status,
  className,
}: {
  status: CaseStatus;
  className?: string;
}) {
  const s = STATUS[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300",
        className,
      )}
      aria-label={`Status: ${s.label}`}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", s.dot)} aria-hidden />
      {s.label}
    </span>
  );
}
