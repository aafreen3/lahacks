"use client";

// ──────────────────────────────────────────────────────────────────
// Live (API-backed) case detail.
//
// Renders pipelined cases coming out of /api/cases. Streams agent
// progress via SSE while the case is running, then settles into the
// drafted letter + verdict state once /api/cases/{id} returns the
// final payload.
//
// The agent reasoning trace widget on the right hosts the
// "Re-run pipeline" button (POST /api/cases/{id}/rerun) so a
// user can re-invoke the agents on a case after edits or after
// a verifier-blocked run.
// ──────────────────────────────────────────────────────────────────

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  Send,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  Workflow,
  Layers,
  Loader2,
  Play,
  FileEdit,
  ShieldCheck,
} from "lucide-react";
import {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { StatusBadge } from "@/components/brand/StatusBadge";
import { InsuranceLogo } from "@/components/brand/InsuranceLogo";
import { PopWidget } from "@/components/case/PopWidget";
import { LiveLetterContent } from "@/components/case/LiveLetterContent";
import { VerifierFailureBanner } from "@/components/case/VerifierFailureBanner";
import { api, ApiError, API_BASE } from "@/lib/api";
import { useCaseStream } from "@/hooks/useCaseStream";
import { AGENT_DISPLAY, AGENT_ORDER } from "@/lib/api-types";
import type {
  AgentName,
  CaseDetail,
} from "@/lib/api-types";
import { cn, formatDate, formatRelative } from "@/lib/utils";

const widgetSurface =
  "rounded-xl border border-[color:var(--border)] bg-[color:var(--bg-surface)] shadow-md transition-shadow duration-300 hover:shadow-2xl hover:shadow-brand-500/15 hover:border-brand-300/60 dark:hover:border-brand-700/60 h-full";

interface LiveCaseDetailProps {
  caseId: string;
}

export function LiveCaseDetail({ caseId: id }: LiveCaseDetailProps) {
  const router = useRouter();

  const [detail, setDetail] = useState<CaseDetail | null>(null);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [bump, setBump] = useState(0);
  const [rerunning, setRerunning] = useState(false);
  const [rerunErr, setRerunErr] = useState<string | null>(null);
  const [reverifying, setReverifying] = useState(false);
  const [reverifyErr, setReverifyErr] = useState<string | null>(null);

  // Live SSE stream — meaningful while status === "running".
  const isRunning = detail?.status === "running";
  const stream = useCaseStream(isRunning ? id : null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const d = await api.getCase(id);
        if (!cancelled) setDetail(d);
      } catch (e) {
        if (cancelled) return;
        if (e instanceof ApiError && e.status === 404) {
          setLoadErr(`Case ${id} not found in the backend at ${API_BASE}.`);
        } else {
          setLoadErr(
            e instanceof ApiError
              ? `${e.message} ${e.detail ?? ""}`
              : `Could not reach the backend at ${API_BASE}. Is uvicorn running on port 8000?`,
          );
        }
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [id, bump]);

  // Coalesce to a stable, always-defined value so the dep array length is
  // constant across renders (React errors on length changes; an undefined
  // here on first render would shrink the array).
  const ungroundedSignal = stream.verdict?.ungroundedCount ?? -1;
  useEffect(() => {
    // Refetch whenever the pipeline reaches a terminal state OR the verdict
    // count shifts. The latter covers the auto-fix loop: when it completes
    // with claims still ungrounded, status stays "blocked" but the count
    // dropped, so a status-only dep would silently miss the update.
    if (
      stream.status === "verified" ||
      stream.status === "blocked" ||
      stream.status === "failed"
    ) {
      setBump((b) => b + 1);
    }
  }, [stream.status, ungroundedSignal]);

  async function handleRerun() {
    setRerunErr(null);
    setRerunning(true);
    try {
      await api.rerunCase(id);
      setBump((b) => b + 1);
    } catch (e) {
      setRerunErr(
        e instanceof ApiError
          ? `${e.message} ${e.detail ?? ""}`
          : String(e),
      );
    } finally {
      setRerunning(false);
    }
  }

  async function handleReverify() {
    setReverifyErr(null);
    setReverifying(true);
    try {
      await api.reverifyCase(id);
      setBump((b) => b + 1);
    } catch (e) {
      setReverifyErr(
        e instanceof ApiError
          ? `${e.message} ${e.detail ?? ""}`
          : String(e),
      );
    } finally {
      setReverifying(false);
    }
  }

  if (loadErr) {
    return (
      <div className="px-8 py-12 max-w-2xl mx-auto">
        <div className="rounded-md border border-red-300 dark:border-red-700/60 bg-red-50 dark:bg-red-900/20 px-5 py-4 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-red-600 dark:text-red-300 shrink-0 mt-0.5" />
          <div>
            <div className="font-medium text-red-700 dark:text-red-300">Could not load case</div>
            <div className="mt-1 text-sm text-red-700 dark:text-red-300/90">{loadErr}</div>
            <Button asChild variant="outline" size="sm" className="mt-3">
              <Link href="/dashboard">Back to dashboard</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (!detail) {
    return (
      <div className="px-8 py-12 grid place-items-center text-xs text-[color:var(--fg-subtle)]">
        <div className="inline-flex items-center gap-2">
          <Loader2 className="h-3 w-3 animate-spin" />
          Loading case…
        </div>
      </div>
    );
  }

  const isBlocked = detail.status === "blocked_by_verifier";
  const isFailed = detail.status === "failed";
  const isVerified = detail.status === "verified";
  const hasLetter = !!detail.letter;

  return (
    <div className="px-8 py-6">
      <div className="text-xs text-[color:var(--fg-muted)] mb-2">
        <Link href="/dashboard" className="hover:underline">Dashboard</Link>{" "}
        / <span className="text-[color:var(--fg)]">Case {id.slice(0, 8)}</span>
      </div>

      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 pb-4 mb-6 border-b border-[color:var(--border)]">
        <div>
          <h1 className="font-[family-name:var(--font-display)] font-extrabold text-2xl tracking-tight">
            {detail.diagnosis ?? "Untitled case"}
          </h1>
          <div className="mt-1 flex items-center gap-3 text-xs text-[color:var(--fg-muted)] flex-wrap">
            <span>{detail.treatment ?? "—"}</span>
            <span>·</span>
            {detail.payer && <InsuranceLogo provider={detail.payer} size="sm" />}
            <span>·</span>
            <StatusBadge status={detail.status} />
            {detail.patient_name && (
              <>
                <span>·</span>
                <span>{detail.patient_name}</span>
              </>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {hasLetter && (
            <Button asChild variant="outline">
              <Link href={`/appeals/${id}`}>
                <FileEdit className="h-4 w-4" />
                Edit letter
              </Link>
            </Button>
          )}
          {hasLetter && (
            <Button
              type="button"
              variant="outline"
              onClick={handleReverify}
              disabled={reverifying || isRunning}
              title="Re-run only the verifier against the current letter"
            >
              {reverifying ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Re-verifying…
                </>
              ) : (
                <>
                  <ShieldCheck className="h-4 w-4" />
                  Re-verify
                </>
              )}
            </Button>
          )}
          <Tooltip>
            <TooltipTrigger asChild>
              <span>
                <Button
                  disabled={!isVerified}
                  className={cn(!isVerified && "opacity-60 cursor-not-allowed")}
                >
                  <Send className="h-4 w-4" />
                  Send to insurer
                </Button>
              </span>
            </TooltipTrigger>
            <TooltipContent>
              {isVerified
                ? "Send the verified letter to the payer's appeal address."
                : isBlocked
                  ? "Verifier blocked this letter — fix or remove the ungrounded claims first."
                  : isRunning
                    ? "Pipeline is still running."
                    : "Letter not ready to send."}
            </TooltipContent>
          </Tooltip>
        </div>
      </div>

      {reverifyErr && (
        <div className="rounded-md border border-red-300 dark:border-red-700/60 bg-red-50 dark:bg-red-900/20 px-4 py-3 mb-4 text-sm text-red-700 dark:text-red-300 flex items-start gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          <div>
            <div className="font-medium">Re-verify failed</div>
            <div className="text-xs opacity-90 mt-0.5">{reverifyErr}</div>
          </div>
        </div>
      )}

      {/* Verifier failure banner */}
      {isBlocked && (
        <VerifierFailureBanner
          caseId={id}
          verdicts={detail.verdicts}
          claims={detail.claims}
          ungroundedCount={detail.ungrounded_count ?? 0}
          onApplied={() => setBump((b) => b + 1)}
        />
      )}

      {/* Hard-fail banner */}
      {isFailed && detail.error && (
        <div className="rounded-md border border-red-300 dark:border-red-700/60 bg-red-50 dark:bg-red-900/20 px-5 py-4 mb-6 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-red-600 dark:text-red-300 shrink-0 mt-0.5" />
          <div className="text-sm text-red-700 dark:text-red-300">
            <div className="font-medium">Pipeline failed</div>
            <div className="mt-1 text-xs opacity-90 font-mono">{detail.error}</div>
          </div>
        </div>
      )}

      <motion.div
        initial="hidden"
        animate="show"
        variants={{
          hidden: {},
          show: { transition: { staggerChildren: 0.08, delayChildren: 0.05 } },
        }}
        className="relative flex flex-col lg:flex-row gap-4"
      >
        {/* LEFT — Patient · Case Status · Letter Status */}
        <motion.div
          variants={{
            hidden: { opacity: 0, x: -12 },
            show: { opacity: 1, x: 0, transition: { duration: 0.4 } },
          }}
          className="relative flex flex-col w-full lg:w-[26%] shrink-0 gap-4"
        >
          <PopWidget zClass="z-10">
            <div className={cn(widgetSurface, "p-5")}>
              <div className="text-[10px] uppercase tracking-wider text-[color:var(--fg-muted)] mb-2">
                Patient
              </div>
              <div className="text-sm font-semibold">
                {detail.patient_name ?? "(unnamed)"}
              </div>
              {detail.diagnosis && (
                <div className="mt-2 text-xs">
                  <div className="uppercase tracking-wider text-[10px] text-[color:var(--fg-subtle)]">
                    Primary diagnosis
                  </div>
                  <div className="mt-0.5">{detail.diagnosis}</div>
                </div>
              )}
              {detail.payer && (
                <div className="mt-2 text-xs">
                  <div className="uppercase tracking-wider text-[10px] text-[color:var(--fg-subtle)]">
                    Payer
                  </div>
                  <div className="mt-1">
                    <InsuranceLogo provider={detail.payer} size="sm" />
                  </div>
                </div>
              )}
              {detail.payload && (
                <Button asChild variant="ghost" size="sm" className="w-full justify-center mt-3">
                  <Link href={`/cases/${id}#raw`}>
                    Show raw input
                    <ExternalLink className="h-3 w-3" />
                  </Link>
                </Button>
              )}
            </div>
          </PopWidget>

          <PopWidget zClass="z-10">
            <div className={cn(widgetSurface, "p-5")}>
              <div className="flex items-center gap-2">
                <Layers className="h-3.5 w-3.5 text-brand-500" />
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[color:var(--fg-muted)]">
                  Case status
                </span>
              </div>
              <div className="mt-3">
                <StatusBadge status={detail.status} className="text-sm" />
              </div>
              <div className="mt-3 pt-3 border-t border-[color:var(--border)] space-y-1.5 text-[11px] text-[color:var(--fg-muted)]">
                <KV k="Opened" v={formatDate(detail.created_at)} />
                <KV k="Updated" v={formatRelative(detail.updated_at)} />
                {detail.ungrounded_count != null && (
                  <KV
                    k="Ungrounded"
                    v={`${detail.ungrounded_count} of ${detail.verdicts.length} claims`}
                  />
                )}
              </div>
            </div>
          </PopWidget>

          <PopWidget zClass="z-10">
            <div className={cn(widgetSurface, "p-5")}>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-brand-500" />
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[color:var(--fg-muted)]">
                  Letter status
                </span>
              </div>
              {detail.letter ? (
                <div className="mt-3 space-y-3">
                  <div className="text-sm font-semibold capitalize">
                    {isVerified ? "Verified · ready to send" : isBlocked ? "Blocked" : "Drafted"}
                  </div>
                  <VerifierMeter
                    grounded={detail.verdicts.length - (detail.ungrounded_count ?? 0)}
                    ungrounded={detail.ungrounded_count ?? 0}
                  />
                  <div className="text-[11px] text-[color:var(--fg-muted)]">
                    {detail.letter.length.toLocaleString()} chars · {detail.claims.length} claims
                  </div>
                </div>
              ) : (
                <div className="mt-3 text-xs text-[color:var(--fg-muted)]">
                  {isRunning ? "Drafting…" : "No letter yet."}
                </div>
              )}
            </div>
          </PopWidget>
        </motion.div>

        {/* CENTER — letter content */}
        <motion.div
          variants={{
            hidden: { opacity: 0, y: 10 },
            show: { opacity: 1, y: 0, transition: { duration: 0.45 } },
          }}
          className="relative flex-1 min-w-0"
        >
          <PopWidget zClass="z-10" lift={6} scale={1.012}>
            <div className={cn(widgetSurface, "p-5 lg:p-6")}>
              <Tabs defaultValue={detail.letter ? "appeal" : "denial"}>
                <TabsList>
                  <TabsTrigger value="appeal">Appeal draft</TabsTrigger>
                  <TabsTrigger value="denial">Denial letter</TabsTrigger>
                  <TabsTrigger value="audit">Audit log</TabsTrigger>
                </TabsList>

                <TabsContent value="appeal">
                  {isRunning && !detail.letter ? (
                    <RunningLetterPlaceholder />
                  ) : detail.letter ? (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="text-[10px] uppercase tracking-wider text-[color:var(--fg-subtle)]">
                          Draft · last updated {formatDate(detail.updated_at)} · hover any{" "}
                          <span className="inline-flex items-center px-1 mx-0.5 rounded-sm bg-brand-100 text-brand-700 dark:bg-brand-800/50 dark:text-brand-200 text-[10px] font-bold not-italic">
                            2
                          </span>{" "}
                          superscript for the backing chart / policy / literature spans
                        </div>
                        <Button asChild variant="ghost" size="sm">
                          <Link href={`/appeals/${id}`}>
                            <FileEdit className="h-3 w-3" />
                            Edit
                          </Link>
                        </Button>
                      </div>
                      <LiveLetterContent
                        content={detail.letter}
                        claims={detail.claims}
                        sourceRegistry={detail.source_registry}
                        verdicts={detail.verdicts}
                      />
                    </div>
                  ) : (
                    <div className="text-sm text-[color:var(--fg-muted)]">
                      No appeal draft yet.
                    </div>
                  )}
                </TabsContent>

                <TabsContent value="denial">
                  <div className="text-[10px] uppercase tracking-wider text-[color:var(--fg-subtle)] mb-2">
                    Denial reason — {detail.payer ?? "Unknown payer"}
                  </div>
                  <p className="text-sm leading-relaxed text-[color:var(--fg-muted)] whitespace-pre-wrap">
                    {((detail.payload?.denial as { denial_reason_text?: string } | undefined)?.denial_reason_text)
                      ?? "No denial documented for this case."}
                  </p>
                </TabsContent>

                <TabsContent value="audit">
                  {detail.audit_log.length === 0 ? (
                    <div className="text-sm text-[color:var(--fg-muted)]">
                      No audit events yet.
                    </div>
                  ) : (
                    <ol className="space-y-3 text-xs">
                      {detail.audit_log.map((e, i) => (
                        <li
                          key={i}
                          className="flex items-start gap-3 pb-3 border-b border-[color:var(--border)] last:border-0 last:pb-0"
                        >
                          <div className="mt-1 h-1.5 w-1.5 rounded-full bg-brand-500 shrink-0" />
                          <div className="flex-1 min-w-0">
                            <div className="text-[color:var(--fg)]">
                              <span className="font-mono text-[10px] uppercase tracking-wider mr-2 opacity-70">
                                {e.event}
                              </span>
                              {e.summary ?? (e.agent ?? "")}
                            </div>
                            <div className="text-[10px] text-[color:var(--fg-subtle)] mt-0.5">
                              {e.agent && <>{e.agent} · </>}
                              {e.duration_ms != null && <>{e.duration_ms}ms · </>}
                              {formatRelative(e.ts)}
                            </div>
                          </div>
                        </li>
                      ))}
                    </ol>
                  )}
                </TabsContent>
              </Tabs>
            </div>
          </PopWidget>
        </motion.div>

        {/* RIGHT — agent reasoning trace + Run button */}
        <motion.div
          variants={{
            hidden: { opacity: 0, x: 12 },
            show: { opacity: 1, x: 0, transition: { duration: 0.4 } },
          }}
          className="relative w-full lg:w-[26%] shrink-0"
        >
          <PopWidget zClass="z-10">
            <div className={cn(widgetSurface, "p-5")}>
              <div className="flex items-center gap-2 pb-3 mb-3 border-b border-[color:var(--border)]">
                <Workflow className="h-3.5 w-3.5 text-brand-500" />
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[color:var(--fg-muted)]">
                  Agent reasoning trace
                </span>
                {isRunning && (
                  <span className="ml-auto text-[10px] text-amber-600 dark:text-amber-300 inline-flex items-center gap-1">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    live
                  </span>
                )}
              </div>

              {/* Run / Re-run pipeline button — primary CTA inside this widget. */}
              <Button
                type="button"
                size="lg"
                onClick={handleRerun}
                disabled={isRunning || rerunning}
                className="w-full justify-center mb-4"
              >
                {isRunning || rerunning ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {isRunning ? "Pipeline running…" : "Starting…"}
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4" />
                    {hasLetter ? "Re-run pipeline" : "Run pipeline"}
                  </>
                )}
              </Button>
              {rerunErr && (
                <div className="mb-3 text-[11px] text-red-700 dark:text-red-300">
                  {rerunErr}
                </div>
              )}

              <ol className="space-y-3">
                {AGENT_ORDER.map((agent, i) => (
                  <LiveTraceStep
                    key={agent}
                    agent={agent}
                    stream={stream}
                    detail={detail}
                    last={i === AGENT_ORDER.length - 1}
                  />
                ))}
              </ol>
            </div>
          </PopWidget>
        </motion.div>
      </motion.div>
      {/* router import retained for future navigation hooks */}
      {router && null}
    </div>
  );
}

// ──────────────────────────────────────────────────────────────────
// Inline atoms
// ──────────────────────────────────────────────────────────────────

function KV({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <span className="uppercase tracking-wider text-[10px] text-[color:var(--fg-subtle)]">
        {k}
      </span>
      <span className="text-[color:var(--fg)] truncate text-right">{v}</span>
    </div>
  );
}

function VerifierMeter({
  grounded,
  ungrounded,
}: {
  grounded: number;
  ungrounded: number;
}) {
  const total = grounded + ungrounded;
  const pct = total === 0 ? 0 : (grounded / total) * 100;
  const ok = ungrounded === 0;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[10px] uppercase tracking-wider text-[color:var(--fg-subtle)]">
          Verifier
        </span>
        <span
          className={cn(
            "text-xs font-medium",
            ok
              ? "text-brand-600 dark:text-brand-300"
              : "text-amber-600 dark:text-amber-300",
          )}
        >
          {grounded} / {total} grounded
        </span>
      </div>
      <div className="mt-1.5 h-1.5 rounded-full bg-[color:var(--bg-muted)] overflow-hidden">
        <div
          className={cn(
            "h-full transition-all duration-700 ease-out",
            ok ? "bg-brand-500" : "bg-amber-500",
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

function RunningLetterPlaceholder() {
  return (
    <div className="rounded-md border border-dashed border-[color:var(--border)] bg-[color:var(--bg-muted)]/40 p-6 text-center">
      <Loader2 className="h-5 w-5 mx-auto text-brand-500 animate-spin mb-2" />
      <div className="text-sm font-medium">Drafting your appeal…</div>
      <div className="text-xs text-[color:var(--fg-muted)] mt-1">
        The Letter Drafter is the longest stage — usually 90 to 130 seconds. The
        full letter renders here when the Verifier finishes.
      </div>
    </div>
  );
}

function LiveTraceStep({
  agent,
  stream,
  detail,
  last,
}: {
  agent: AgentName;
  stream: ReturnType<typeof useCaseStream>;
  detail: CaseDetail;
  last: boolean;
}) {
  const live = stream.agents[agent];
  const auditCompleted = detail.audit_log.find(
    (a) => a.event === "agent_completed" && a.agent === agent,
  );
  const auditFailed = detail.audit_log.find(
    (a) => a.event === "agent_failed" && a.agent === agent,
  );

  let status: "pending" | "running" | "done" | "failed";
  let summary: string | null;
  let durationMs: number | null;

  if (detail.status === "running") {
    status = live.status;
    summary = live.summary;
    durationMs = live.durationMs;
  } else if (auditFailed) {
    status = "failed";
    summary = auditFailed.summary;
    durationMs = auditFailed.duration_ms;
  } else if (auditCompleted) {
    status = "done";
    summary = auditCompleted.summary;
    durationMs = auditCompleted.duration_ms;
  } else {
    status = "pending";
    summary = null;
    durationMs = null;
  }

  const isFlagged = status === "failed";
  const isRunning = status === "running";
  const isDone = status === "done";

  return (
    <li className="flex gap-3">
      <div className="shrink-0">
        <div
          className={cn(
            "h-5 w-5 rounded-full grid place-items-center transition-colors",
            isDone &&
              "bg-brand-100 text-brand-700 dark:bg-brand-800/40 dark:text-brand-300",
            isFlagged &&
              "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300",
            isRunning && "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300",
            status === "pending" &&
              "bg-[color:var(--bg-muted)] text-[color:var(--fg-subtle)]",
          )}
        >
          {isFlagged ? (
            <AlertTriangle className="h-3 w-3" />
          ) : isRunning ? (
            <Loader2 className="h-3 w-3 animate-spin" />
          ) : isDone ? (
            <CheckCircle2 className="h-3 w-3" />
          ) : (
            <span className="h-1 w-1 rounded-full bg-current" />
          )}
        </div>
        {!last && (
          <div className="ml-2.5 mt-1 h-6 w-px bg-[color:var(--border)]" />
        )}
      </div>
      <div className="min-w-0 -mt-0.5">
        <div className="flex items-center gap-2">
          <div className="text-[12px] font-medium">{AGENT_DISPLAY[agent]}</div>
          {durationMs != null && (
            <div className="text-[10px] text-[color:var(--fg-subtle)]">
              {(durationMs / 1000).toFixed(1)}s
            </div>
          )}
        </div>
        <div
          className={cn(
            "text-[11px] mt-0.5 leading-relaxed",
            isFlagged
              ? "text-amber-700 dark:text-amber-300"
              : "text-[color:var(--fg-muted)]",
          )}
        >
          {summary ??
            (isRunning
              ? "Working…"
              : status === "pending"
                ? "Pending"
                : "")}
        </div>
      </div>
    </li>
  );
}
