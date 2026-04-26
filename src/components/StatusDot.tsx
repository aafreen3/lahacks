import { cn } from "@/lib/cn";
import type { CaseStatus } from "@/types/pipeline";

const STATUS_TO_CLASS: Record<CaseStatus, string> = {
  intake: "bg-fg-subtle",
  drafting: "bg-amber",
  verifying: "bg-blue",
  ready: "bg-green",
  flagged: "bg-red",
  sent: "bg-fg-muted",
  approved: "bg-green",
  denied: "bg-red",
};

interface StatusDotProps {
  status: CaseStatus;
  className?: string;
}

export function StatusDot({ status, className }: StatusDotProps) {
  return (
    <span
      aria-label={`Status: ${status}`}
      className={cn(
        "inline-block w-2 h-2 rounded-full shrink-0",
        STATUS_TO_CLASS[status],
        className,
      )}
    />
  );
}
