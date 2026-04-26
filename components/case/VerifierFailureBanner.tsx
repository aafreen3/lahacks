"use client";

// ──────────────────────────────────────────────────────────────────
// VerifierFailureBanner — surfaces ungrounded claims and lets the
// user apply the verifier's suggested fixes.
//
// The verifier acts as an active collaborator here, not just a gate:
// every ungrounded claim ships with a `suggested_fix` rewrite, and
// the banner exposes one-click apply-and-re-verify per claim plus a
// bulk "Apply all" button. Applying triggers a server-side patch of
// the letter + a verifier re-run, and the parent page refetches the
// updated case state via onApplied().
// ──────────────────────────────────────────────────────────────────

import Link from "next/link";
import { useState } from "react";
import {
  ShieldAlert,
  AlertCircle,
  Wand2,
  Loader2,
  CheckCheck,
  RefreshCcw,
  Crosshair,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { api, ApiError } from "@/lib/api";
import type {
  ApplyAllFixesResult,
  ClaimVerdict,
  FactualClaim,
} from "@/lib/api-types";
import { cn } from "@/lib/utils";

interface VerifierFailureBannerProps {
  caseId: string;
  verdicts: ClaimVerdict[];
  claims: FactualClaim[];
  ungroundedCount: number;
  onApplied: () => void;
}

export function VerifierFailureBanner({
  caseId,
  verdicts,
  claims,
  ungroundedCount,
  onApplied,
}: VerifierFailureBannerProps) {
  const claimsById = new Map(claims.map((c) => [c.claim_id, c]));
  const ungrounded = verdicts.filter((v) => !v.grounded);
  const fixable = ungrounded.filter((v) => !!v.suggested_fix);

  const [applyingId, setApplyingId] = useState<string | null>(null);
  const [applyAllRunning, setApplyAllRunning] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [lastRun, setLastRun] = useState<ApplyAllFixesResult | null>(null);
  const [unmatchedSingles, setUnmatchedSingles] = useState<string[]>([]);

  async function handleApply(claimId: string) {
    setErr(null);
    setApplyingId(claimId);
    try {
      const res = await api.applyFix(caseId, claimId);
      // Single-claim apply returns applied/unmatched too; merge unmatched
      // into the local set so the banner can call out the bad one.
      setUnmatchedSingles((prev) =>
        Array.from(new Set([...prev, ...(res.unmatched ?? [])])),
      );
      onApplied();
    } catch (e) {
      setErr(e instanceof ApiError ? `${e.message} ${e.detail ?? ""}` : String(e));
    } finally {
      setApplyingId(null);
    }
  }

  async function handleApplyAll() {
    setErr(null);
    setApplyAllRunning(true);
    try {
      const res = await api.applyAllFixes(caseId);
      setLastRun(res);
      onApplied();
    } catch (e) {
      setErr(e instanceof ApiError ? `${e.message} ${e.detail ?? ""}` : String(e));
    } finally {
      setApplyAllRunning(false);
    }
  }

  const anyRunning = applyingId !== null || applyAllRunning;
  const unmatchedFromBulk = lastRun?.unmatched ?? [];
  const allUnmatched = Array.from(
    new Set([...unmatchedFromBulk, ...unmatchedSingles]),
  );
  const lastRunSummary = lastRun
    ? `${lastRun.applied.length} fix${lastRun.applied.length === 1 ? "" : "es"} applied across ${lastRun.iterations_run} iteration${lastRun.iterations_run === 1 ? "" : "s"} · ${lastRun.ungrounded_count} still ungrounded${
        lastRun.unmatched.length
          ? ` · ${lastRun.unmatched.length} unmatched`
          : ""
      }`
    : null;

  return (
    <div className="rounded-xl border border-red-300 dark:border-red-700/60 bg-red-50 dark:bg-red-900/20 px-5 py-4 mb-6">
      <div className="flex items-start gap-3">
        <ShieldAlert className="h-5 w-5 text-red-600 dark:text-red-300 shrink-0 mt-0.5" />
        <div className="flex-1 min-w-0">
          <div className="flex items-baseline gap-2 flex-wrap">
            <h3 className="font-[family-name:var(--font-display)] font-extrabold text-red-700 dark:text-red-300 text-base">
              Letter blocked by verifier
            </h3>
            <span className="text-[11px] uppercase tracking-wider text-red-700 dark:text-red-400 font-semibold">
              not ready to send
            </span>
            {fixable.length > 0 && (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={handleApplyAll}
                disabled={anyRunning}
                className="ml-auto"
              >
                {applyAllRunning ? (
                  <>
                    <Loader2 className="h-3 w-3 animate-spin" />
                    Looping fix &amp; re-verify…
                  </>
                ) : (
                  <>
                    <RefreshCcw className="h-3 w-3" />
                    Apply all {fixable.length} fix{fixable.length === 1 ? "" : "es"} &amp; loop until clean
                  </>
                )}
              </Button>
            )}
          </div>
          <p className="mt-1 text-sm text-red-700 dark:text-red-300/90">
            {ungroundedCount} claim{ungroundedCount === 1 ? "" : "s"} could not be grounded against the chart, payer policy, or literature corpus. The verifier has proposed concrete rewrites — apply them individually, or run the bulk loop which patches the letter, re-verifies, and re-applies any fresh fixes the verifier surfaces (up to {lastRun?.max_iterations ?? 3} iterations).
          </p>

          {lastRunSummary && (
            <div className="mt-2 rounded-md border border-red-200 dark:border-red-800/60 bg-red-100/60 dark:bg-red-900/30 px-3 py-2 text-[12px] text-red-800 dark:text-red-200">
              <div className="font-semibold">Last bulk run</div>
              <div className="mt-0.5">{lastRunSummary}</div>
              {lastRun && lastRun.iteration_log.length > 0 && (
                <ul className="mt-1.5 space-y-0.5 font-mono text-[11px]">
                  {lastRun.iteration_log.map((it) => (
                    <li key={it.iteration}>
                      pass {it.iteration}: applied {it.applied.length}, unmatched{" "}
                      {it.unmatched.length}, ungrounded after → {it.ungrounded_after}
                      {it.stopped ? ` · stopped (${it.stopped})` : ""}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {allUnmatched.length > 0 && (
            <div className="mt-2 rounded-md border border-amber-300 dark:border-amber-700/60 bg-amber-50 dark:bg-amber-900/20 px-3 py-2 text-[12px] text-amber-900 dark:text-amber-100">
              <div className="font-semibold">Could not auto-patch {allUnmatched.length} claim{allUnmatched.length === 1 ? "" : "s"}</div>
              <div className="mt-0.5">
                The original sentence wasn&apos;t found in the letter (likely already
                edited or wrapped differently). Open the editor on each claim — it
                jumps the cursor to the closest match it can find:
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {allUnmatched.map((cid) => (
                  <Button
                    key={cid}
                    asChild
                    size="sm"
                    variant="outline"
                    className="h-7 px-2 text-[11px] font-mono"
                  >
                    <Link href={`/appeals/${caseId}?focus=${cid}`}>
                      <Crosshair className="h-3 w-3" />
                      {cid}
                    </Link>
                  </Button>
                ))}
              </div>
            </div>
          )}

          {err && (
            <div className="mt-2 text-[12px] text-red-700 dark:text-red-300 font-mono">
              {err}
            </div>
          )}

          {ungrounded.length > 0 && (
            <ol className="mt-3 space-y-2 border-t border-red-200 dark:border-red-800/50 pt-3">
              {ungrounded.map((v) => {
                const claim = claimsById.get(v.claim_id);
                const isApplying = applyingId === v.claim_id;
                return (
                  <li key={v.claim_id} className="flex items-start gap-2">
                    <AlertCircle className="h-3.5 w-3.5 text-red-500 dark:text-red-400 shrink-0 mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[11px] font-mono uppercase tracking-wider text-red-700 dark:text-red-300">
                          {v.claim_id}
                        </span>
                        {v.severity && (
                          <span className="text-[10px] uppercase font-semibold rounded-sm px-1.5 py-0.5 bg-red-200 text-red-800 dark:bg-red-900/60 dark:text-red-200">
                            {v.severity}
                          </span>
                        )}
                        <Link
                          href={`/appeals/${caseId}?focus=${v.claim_id}`}
                          className="ml-auto text-[10px] uppercase tracking-wider text-red-700 dark:text-red-300 hover:text-red-900 dark:hover:text-red-100 inline-flex items-center gap-1"
                          title="Jump the editor cursor to this claim"
                        >
                          <Crosshair className="h-3 w-3" />
                          Locate in editor
                        </Link>
                      </div>
                      {claim && (
                        <div className="mt-1 text-[12px] text-red-900 dark:text-red-200 leading-snug italic">
                          “{claim.claim_text}”
                        </div>
                      )}
                      <div className="mt-1 text-[12px] text-red-700 dark:text-red-300/90 leading-snug">
                        <span className="font-semibold">Why: </span>
                        {v.rationale}
                      </div>
                      {v.suggested_fix && (
                        <div className="mt-2 rounded-md border border-amber-300 dark:border-amber-700/60 bg-amber-50 dark:bg-amber-900/20 px-3 py-2">
                          <div className="flex items-center gap-1.5">
                            <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider font-semibold text-amber-700 dark:text-amber-300">
                              <Wand2 className="h-3 w-3" />
                              Suggested fix
                            </div>
                            <Button
                              type="button"
                              size="sm"
                              variant="primary"
                              onClick={() => handleApply(v.claim_id)}
                              disabled={anyRunning}
                              className={cn("ml-auto h-7 px-2 text-[11px]")}
                            >
                              {isApplying ? (
                                <>
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                  Applying…
                                </>
                              ) : (
                                <>
                                  <CheckCheck className="h-3 w-3" />
                                  Apply & re-verify
                                </>
                              )}
                            </Button>
                          </div>
                          <div className="mt-1 text-[12px] text-amber-900 dark:text-amber-100 leading-snug">
                            {v.suggested_fix}
                          </div>
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      </div>
    </div>
  );
}
