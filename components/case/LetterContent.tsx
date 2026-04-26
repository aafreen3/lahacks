"use client";

// ──────────────────────────────────────────────────────────────────
// LetterContent — renders an appeal letter with inline `[N]` markers
// turned into green-highlighted citation badges. Hovering a badge
// surfaces the full source span (chart pointer / policy span /
// literature reference) in a tooltip.
//
// `[N]` is 1-indexed and resolves to citations[N-1]. Markers without
// a matching citation render as plain text (so a half-edited letter
// in the appeal editor still reads correctly).
// ──────────────────────────────────────────────────────────────────

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { Citation } from "@/lib/types";
import { cn } from "@/lib/utils";

const SOURCE_TYPE_LABEL: Record<Citation["sourceType"], string> = {
  chart: "Chart",
  policy: "Payer policy",
  literature: "Literature",
};

interface LetterContentProps {
  content: string;
  citations: Citation[];
  className?: string;
}

export function LetterContent({
  content,
  citations,
  className,
}: LetterContentProps) {
  // Split on `[N]` keeping the markers as separate elements.
  const parts = content.split(/(\[\d+\])/g);

  return (
    <div
      className={cn(
        "text-[12px] leading-relaxed font-mono whitespace-pre-wrap text-[color:var(--fg)]",
        className,
      )}
    >
      {parts.map((part, i) => {
        const m = part.match(/^\[(\d+)\]$/);
        if (!m) return <span key={i}>{part}</span>;

        const idx = parseInt(m[1], 10) - 1;
        const cite = citations[idx];
        if (!cite) return <span key={i}>{part}</span>;

        return (
          <Tooltip key={i}>
            <TooltipTrigger asChild>
              <sup
                tabIndex={0}
                className={cn(
                  "inline-flex items-center px-1.5 mx-0.5 align-super rounded-sm",
                  "bg-brand-100 text-brand-700 dark:bg-brand-800/50 dark:text-brand-200",
                  "text-[10px] font-bold tracking-tight no-underline cursor-help",
                  "transition-colors duration-150",
                  "hover:bg-brand-200 hover:text-brand-800 dark:hover:bg-brand-700/70 dark:hover:text-brand-100",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/60",
                )}
              >
                {idx + 1}
              </sup>
            </TooltipTrigger>
            <TooltipContent className="max-w-md text-left">
              <div className="text-[10px] uppercase tracking-wider text-[color:var(--fg-subtle)]">
                {SOURCE_TYPE_LABEL[cite.sourceType]}
              </div>
              <div className="font-medium mt-0.5 leading-snug">
                {cite.label}
              </div>
              <div className="mt-1.5 text-[11px] opacity-90 leading-relaxed">
                {cite.text}
              </div>
            </TooltipContent>
          </Tooltip>
        );
      })}
    </div>
  );
}
