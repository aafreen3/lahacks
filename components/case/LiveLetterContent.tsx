"use client";

// ──────────────────────────────────────────────────────────────────
// LiveLetterContent — renders an appeal letter with `[N]` markers
// resolved against the API's claims[] + source_registry. Each badge
// hover shows every source span backing claim[N-1].
//
// Behaviour matches the seed-mode LetterContent (green badge + tooltip)
// but the data shape is different: claims hold source_ids, the registry
// resolves IDs to chart/policy/literature spans.
// ──────────────────────────────────────────────────────────────────

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type {
  ClaimVerdict,
  FactualClaim,
  SourceRegistry,
  SourceRegistryEntry,
} from "@/lib/api-types";
import { cn } from "@/lib/utils";

const KIND_LABEL: Record<SourceRegistryEntry["kind"], string> = {
  chart: "Chart",
  policy: "Payer policy",
  literature: "Literature",
};

interface LiveLetterContentProps {
  content: string;
  claims: FactualClaim[];
  sourceRegistry: SourceRegistry;
  verdicts?: ClaimVerdict[];
  className?: string;
}

function entryTitle(entry: SourceRegistryEntry): string {
  if (entry.kind === "literature") return entry.title;
  return entry.document_title;
}

function entryText(entry: SourceRegistryEntry): string {
  if (entry.kind === "literature") return entry.supporting_quote;
  return entry.text;
}

function entryLocation(entry: SourceRegistryEntry): string | null {
  if (entry.kind === "literature") return entry.reference || null;
  return entry.location || null;
}

// Match a bracketed group of one or more comma-separated source IDs the
// drafter emits inline (e.g. `[chart_span_001]`, `[sustain-2]`,
// `[chart_span_001, chart_span_007]`). The drafter does NOT use ordinal
// `[1]` markers — earlier versions of this component assumed it did and
// silently rendered no superscripts at all.
const SOURCE_MARKER_RE = /(\[[A-Za-z0-9_][A-Za-z0-9_\-]*(?:\s*,\s*[A-Za-z0-9_][A-Za-z0-9_\-]*)*\])/g;

function parseMarkerIds(marker: string): string[] {
  // marker is like "[chart_span_001, sustain-2]"; strip the brackets and split.
  return marker
    .slice(1, -1)
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export function LiveLetterContent({
  content,
  claims,
  sourceRegistry,
  verdicts,
  className,
}: LiveLetterContentProps) {
  const verdictsByClaim = new Map((verdicts ?? []).map((v) => [v.claim_id, v]));

  // Build a reverse index: source_id → list of claims that cite it. We use
  // this to color a marker amber when ANY claim referencing the same source
  // is currently ungrounded — the marker then doubles as a "this sentence
  // touches a flagged claim" indicator.
  const claimsBySourceId = new Map<string, FactualClaim[]>();
  for (const c of claims) {
    for (const sid of c.source_ids) {
      const existing = claimsBySourceId.get(sid);
      if (existing) existing.push(c);
      else claimsBySourceId.set(sid, [c]);
    }
  }

  const parts = content.split(SOURCE_MARKER_RE);

  return (
    <div
      className={cn(
        "text-[12px] leading-relaxed font-mono whitespace-pre-wrap text-[color:var(--fg)]",
        className,
      )}
    >
      {parts.map((part, i) => {
        if (!SOURCE_MARKER_RE.test(part)) {
          // Re-init lastIndex — `test` on a /g regex is stateful.
          SOURCE_MARKER_RE.lastIndex = 0;
          return <span key={i}>{part}</span>;
        }
        SOURCE_MARKER_RE.lastIndex = 0;

        const ids = parseMarkerIds(part);
        const sources = ids
          .map((sid) => sourceRegistry[sid])
          .filter(Boolean) as SourceRegistryEntry[];

        // Pick the "primary" claim for the tooltip header. If multiple
        // claims share these source ids we just take the first; the
        // tooltip lists every backing source regardless.
        const linkedClaims = ids.flatMap((sid) => claimsBySourceId.get(sid) ?? []);
        const primaryClaim = linkedClaims[0];
        const ungrounded = linkedClaims.some((c) => {
          const v = verdictsByClaim.get(c.claim_id);
          return v ? !v.grounded : false;
        });
        const flaggedVerdict = primaryClaim
          ? verdictsByClaim.get(primaryClaim.claim_id)
          : undefined;

        const unresolved = ids.length > 0 && sources.length === 0;
        const label =
          sources.length > 0 ? sources.length : ids.length > 0 ? "?" : "·";

        return (
          <Tooltip key={i}>
            <TooltipTrigger asChild>
              <sup
                tabIndex={0}
                className={cn(
                  "inline-flex items-center px-1.5 mx-0.5 align-super rounded-sm text-[10px] font-bold tracking-tight no-underline cursor-help transition-colors duration-150",
                  unresolved
                    ? "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300 hover:bg-red-200 dark:hover:bg-red-800/60"
                    : ungrounded
                      ? "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300 hover:bg-amber-200 dark:hover:bg-amber-800/60"
                      : "bg-brand-100 text-brand-700 dark:bg-brand-800/50 dark:text-brand-200 hover:bg-brand-200 dark:hover:bg-brand-700/70",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/60",
                )}
              >
                {label}
              </sup>
            </TooltipTrigger>
            <TooltipContent className="max-w-md text-left">
              {primaryClaim && (
                <div className="text-[11px] font-medium leading-snug mb-2">
                  {primaryClaim.claim_text}
                </div>
              )}
              {ungrounded && flaggedVerdict && (
                <div className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-300">
                  Verifier flagged this claim · {flaggedVerdict.severity ?? "minor"}
                </div>
              )}
              {unresolved && (
                <div className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-red-600 dark:text-red-300">
                  Unknown source: {ids.join(", ")}
                </div>
              )}
              {sources.length === 0 ? (
                !unresolved && (
                  <div className="text-[10px] uppercase tracking-wider text-[color:var(--fg-subtle)]">
                    No source registered
                  </div>
                )
              ) : (
                <div className="space-y-2 border-t border-[color:var(--border)] pt-2">
                  {sources.map((s, j) => (
                    <div key={j}>
                      <div className="text-[9px] uppercase tracking-wider text-[color:var(--fg-subtle)]">
                        {KIND_LABEL[s.kind]}
                        {entryLocation(s) ? ` · ${entryLocation(s)}` : ""}
                      </div>
                      <div className="text-[11px] font-medium leading-snug mt-0.5">
                        {entryTitle(s)}
                      </div>
                      <div className="text-[11px] opacity-80 leading-relaxed mt-0.5">
                        {entryText(s)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </TooltipContent>
          </Tooltip>
        );
      })}
    </div>
  );
}
