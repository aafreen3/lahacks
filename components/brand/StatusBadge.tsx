import { cn } from "@/lib/utils";

// Accepts both the seed-only CaseStatus enum AND the live API statuses
// (running, verified, blocked_by_verifier). Unknown values fall back
// to a slate neutral.
type AnyStatus = string;

const STATUS: Record<
  string,
  { label: string; dot: string; tone: "approved" | "amber" | "red" | "slate" | "running" }
> = {
  // Seed/UI states
  approved:       { label: "Approved",         dot: "bg-brand-500", tone: "approved" },
  sent:           { label: "Sent",             dot: "bg-brand-500", tone: "approved" },
  drafting:       { label: "Drafting",         dot: "bg-amber-500", tone: "amber" },
  ready_to_send:  { label: "Ready for review", dot: "bg-amber-500", tone: "amber" },
  denied:         { label: "Denied",           dot: "bg-red-500",   tone: "red" },
  rejected:       { label: "Rejected",         dot: "bg-red-500",   tone: "red" },
  submitted:      { label: "Submitted",        dot: "bg-slate-500", tone: "slate" },
  // Live API states
  running:             { label: "Running",              dot: "bg-amber-500 animate-pulse", tone: "running" },
  verified:            { label: "Verified",             dot: "bg-brand-500", tone: "approved" },
  blocked_by_verifier: { label: "Blocked by verifier",  dot: "bg-red-500",   tone: "red" },
  failed:              { label: "Failed",               dot: "bg-red-500",   tone: "red" },
};

export function StatusBadge({
  status,
  className,
}: {
  status: AnyStatus;
  className?: string;
}) {
  const s = STATUS[status] ?? {
    label: status.replace(/_/g, " "),
    dot: "bg-slate-500",
    tone: "slate" as const,
  };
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
