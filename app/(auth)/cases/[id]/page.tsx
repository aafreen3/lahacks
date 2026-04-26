"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Send,
  FileEdit,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  Workflow,
  Layers,
} from "lucide-react";
import {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from "@/components/ui/tooltip";
import { StatusBadge } from "@/components/brand/StatusBadge";
import { InsuranceLogo } from "@/components/brand/InsuranceLogo";
import { PopWidget } from "@/components/case/PopWidget";
import { StatusTimeline } from "@/components/case/StatusTimeline";
import { LetterContent } from "@/components/case/LetterContent";
import { currentUser, store } from "@/lib/store";
import { canSendAppeal, canViewCase, canEditDraft } from "@/lib/permissions";
import type { AgentTraceStep, AppealLetter, AuditEvent, Case, User } from "@/lib/types";
import { cn, formatDate, formatRelative, nowIso } from "@/lib/utils";

// Shared widget surface — applied to the inner div of every PopWidget
// so the popping behavior comes from PopWidget but the framing comes
// from a single source of truth.
const widgetSurface =
  "rounded-xl border border-[color:var(--border)] bg-[color:var(--bg-surface)] shadow-md transition-shadow duration-300 hover:shadow-2xl hover:shadow-brand-500/15 hover:border-brand-300/60 dark:hover:border-brand-700/60 h-full";

// ──────────────────────────────────────────────────────────────────
// Page
// ──────────────────────────────────────────────────────────────────

export default function CaseDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = params.id;
  const [user, setUser] = useState<User | null>(null);
  const [caseRow, setCaseRow] = useState<Case | null>(null);
  const [patient, setPatient] = useState<User | null>(null);
  const [doctor, setDoctor] = useState<User | null>(null);
  const [assistant, setAssistant] = useState<User | null>(null);
  const [draft, setDraft] = useState<AppealLetter | null>(null);
  const [audit, setAudit] = useState<AuditEvent[]>([]);
  const [bump, setBump] = useState(0);

  useEffect(() => {
    const u = currentUser();
    if (!u) {
      router.replace("/login");
      return;
    }
    const c = store.cases.get(id);
    const access = canViewCase(u, c);
    if (!access.allowed) {
      router.replace("/forbidden");
      return;
    }
    setUser(u);
    setCaseRow(c);
    setPatient(c ? store.users.get(c.patientId) : null);
    setDoctor(c ? store.users.get(c.doctorId) : null);
    setAssistant(c?.assistantId ? store.users.get(c.assistantId) : null);
    setDraft(c?.currentDraftId ? store.letters.get(c.currentDraftId) : null);
    setAudit(
      store.audit
        .list()
        .filter((a) => a.caseId === id)
        .sort((a, b) => (a.timestamp < b.timestamp ? -1 : 1)),
    );
  }, [id, router, bump]);

  const canEdit = useMemo(
    () => canEditDraft(user, caseRow),
    [user, caseRow],
  );

  if (!user || !caseRow || !patient) return null;

  function handleSend() {
    if (!user || !caseRow) return;
    store.cases.update(caseRow.id, { status: "sent", updatedAt: nowIso() });
    if (draft) {
      store.letters.update(draft.id, {
        status: "sent",
        sentAt: nowIso(),
        updatedAt: nowIso(),
      });
    }
    store.audit.create({
      caseId: caseRow.id,
      actorId: user.id,
      actorName: user.name,
      action: "Sent appeal to insurer",
      timestamp: nowIso(),
    });
    setBump((b) => b + 1);
  }

  return (
    <div className="px-8 py-6">
      {/* Breadcrumbs */}
      <div className="text-xs text-[color:var(--fg-muted)] mb-2">
        <Link href="/dashboard" className="hover:underline">
          Dashboard
        </Link>{" "}
        / <span className="text-[color:var(--fg)]">Case {caseRow.id}</span>
      </div>

      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 pb-4 mb-8 border-b border-[color:var(--border)]">
        <div>
          <h1 className="font-[family-name:var(--font-display)] font-extrabold text-2xl tracking-tight">
            {caseRow.diagnosis}
          </h1>
          <div className="mt-1 flex items-center gap-3 text-xs text-[color:var(--fg-muted)]">
            <span>{caseRow.treatment}</span>
            <span>·</span>
            <InsuranceLogo provider={caseRow.payer} size="sm" />
            <span>·</span>
            <StatusBadge status={caseRow.status} />
          </div>
        </div>
        <div className="flex items-center gap-2">
          {canEdit && draft && (
            <Button asChild variant="outline">
              <Link href={`/appeals/${draft.id}`}>
                <FileEdit className="h-4 w-4" />
                Edit draft
              </Link>
            </Button>
          )}
          {canSendAppeal(user, caseRow) && (
            <Button onClick={handleSend}>
              <Send className="h-4 w-4" />
              Send to insurer
            </Button>
          )}
        </div>
      </div>

      {/* ────────────── 5 widgets, cleanly tiled ────────────── */}
      <motion.div
        initial="hidden"
        animate="show"
        variants={{
          hidden: {},
          show: { transition: { staggerChildren: 0.08, delayChildren: 0.05 } },
        }}
        className="relative flex flex-col lg:flex-row gap-4"
      >
        {/* LEFT COLUMN — Patient · Case Status · Letter Status */}
        <motion.div
          variants={{
            hidden: { opacity: 0, x: -12 },
            show: { opacity: 1, x: 0, transition: { duration: 0.4 } },
          }}
          className="relative flex flex-col w-full lg:w-[26%] shrink-0 gap-4"
        >
          {/* 1. Patient widget */}
          <PopWidget zClass="z-10">
            <div className={cn(widgetSurface, "p-5")}>
              <div className="flex items-center gap-3">
                <Avatar className="h-11 w-11">
                  <AvatarImage src={patient.avatarUrl} alt={patient.name} />
                  <AvatarFallback>{patient.name.slice(0, 2)}</AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold truncate">
                    {patient.name}
                  </div>
                  {patient.role === "patient" && (
                    <div className="text-[11px] text-[color:var(--fg-muted)]">
                      DOB {formatDate(patient.dob)}
                    </div>
                  )}
                </div>
              </div>

              {patient.role === "patient" && (
                <div className="mt-4 space-y-3 text-xs">
                  <Field
                    label="Primary diagnosis"
                    value={patient.primaryDiagnosis}
                  />
                  <div>
                    <div className="uppercase tracking-wider text-[10px] text-[color:var(--fg-subtle)]">
                      Insurance
                    </div>
                    <div className="mt-1 flex items-center gap-2">
                      <InsuranceLogo
                        provider={patient.insurance}
                        size="sm"
                      />
                      <span className="text-[color:var(--fg-muted)]">
                        {patient.memberId}
                      </span>
                    </div>
                  </div>
                  {user.role !== "patient" && (
                    <Button
                      asChild
                      variant="ghost"
                      size="sm"
                      className="w-full justify-center mt-1"
                    >
                      <Link href={`/patients/${patient.id}`}>
                        Open profile
                        <ExternalLink className="h-3 w-3" />
                      </Link>
                    </Button>
                  )}
                </div>
              )}
            </div>
          </PopWidget>

          {/* 2. Case Status (timeline) */}
          <PopWidget zClass="z-10">
            <div className={cn(widgetSurface, "p-5")}>
              <WidgetEyebrow icon={Layers}>Case status</WidgetEyebrow>
              <div className="mt-3">
                <StatusTimeline status={caseRow.status} />
              </div>
              <div className="mt-4 pt-3 border-t border-[color:var(--border)] space-y-1.5 text-[11px] text-[color:var(--fg-muted)]">
                <KV k="Opened" v={formatDate(caseRow.openedAt)} />
                <KV k="Doctor" v={doctor?.name ?? "—"} />
                {assistant && <KV k="Drafter" v={assistant.name} />}
              </div>
            </div>
          </PopWidget>

          {/* 3. Letter Status */}
          <PopWidget zClass="z-10">
            <div className={cn(widgetSurface, "p-5")}>
              <WidgetEyebrow icon={CheckCircle2}>Letter status</WidgetEyebrow>
              {draft ? (
                <div className="mt-3 space-y-3">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold capitalize">
                      {draft.status.replace("_", " ")}
                    </span>
                  </div>
                  <VerifierMeter
                    grounded={draft.verifierResult.groundedCount}
                    ungrounded={draft.verifierResult.ungroundedCount}
                  />
                  <div className="space-y-1.5 text-[11px] text-[color:var(--fg-muted)] pt-2 border-t border-[color:var(--border)]">
                    <KV k="Updated" v={formatRelative(draft.updatedAt)} />
                    <KV
                      k="Drafted by"
                      v={
                        store.users.get(draft.draftedBy)?.name ?? "—"
                      }
                    />
                    {draft.sentAt && (
                      <KV k="Sent" v={formatDate(draft.sentAt)} />
                    )}
                  </div>
                </div>
              ) : (
                <div className="mt-3 text-xs text-[color:var(--fg-muted)]">
                  No draft yet for this case.
                </div>
              )}
            </div>
          </PopWidget>
        </motion.div>

        {/* CENTER — Letter widget (largest) */}
        <motion.div
          variants={{
            hidden: { opacity: 0, y: 10 },
            show: { opacity: 1, y: 0, transition: { duration: 0.45 } },
          }}
          className="relative flex-1 min-w-0"
        >
          <PopWidget zClass="z-10" lift={6} scale={1.012}>
            <div className={cn(widgetSurface, "p-5 lg:p-6")}>
              <Tabs defaultValue="appeal">
                <TabsList>
                  <TabsTrigger value="appeal">Appeal draft</TabsTrigger>
                  <TabsTrigger value="denial">Denial letter</TabsTrigger>
                  <TabsTrigger value="evidence">Chart evidence</TabsTrigger>
                  <TabsTrigger value="audit">Audit log</TabsTrigger>
                </TabsList>

                <TabsContent value="denial">
                  <div className="text-[10px] uppercase tracking-wider text-[color:var(--fg-subtle)] mb-2">
                    Denial reason — {caseRow.payer}
                  </div>
                  <p className="text-sm leading-relaxed text-[color:var(--fg-muted)]">
                    {caseRow.denialReason ??
                      "No denial documented for this case."}
                  </p>
                </TabsContent>

                <TabsContent value="appeal">
                  {user.role === "patient" ? (
                    <div className="text-sm">
                      {caseRow.status === "sent" || caseRow.status === "approved"
                        ? `Appeal ${caseRow.status} on ${formatDate(caseRow.updatedAt)}.`
                        : caseRow.status === "denied"
                          ? "Your prior authorization was denied. An appeal is being prepared by your care team."
                          : "Appeal in progress. We'll update you when the status changes."}
                    </div>
                  ) : draft ? (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="text-[10px] uppercase tracking-wider text-[color:var(--fg-subtle)]">
                          Draft · last updated {formatDate(draft.updatedAt)}
                        </div>
                        {canEdit && (
                          <Button asChild variant="ghost" size="sm">
                            <Link href={`/appeals/${draft.id}`}>
                              <FileEdit className="h-3 w-3" />
                              Edit
                            </Link>
                          </Button>
                        )}
                      </div>
                      <LetterContent
                        content={draft.content}
                        citations={draft.citations}
                      />
                    </div>
                  ) : (
                    <div className="text-sm text-[color:var(--fg-muted)]">
                      No appeal draft yet for this case.
                    </div>
                  )}
                </TabsContent>

                <TabsContent value="evidence">
                  <div className="space-y-3">
                    {caseRow.chartEvidence.length === 0 && (
                      <div className="text-sm text-[color:var(--fg-muted)]">
                        No chart evidence captured yet.
                      </div>
                    )}
                    {caseRow.chartEvidence.map((ev) => {
                      const cite = draft?.citations.find(
                        (c) => c.id === ev.citationId,
                      );
                      return (
                        <div
                          key={ev.id}
                          className="rounded-md border border-[color:var(--border)] p-3"
                        >
                          <div className="text-sm font-medium">{ev.title}</div>
                          <div className="mt-1 text-xs text-[color:var(--fg-muted)] leading-relaxed">
                            {ev.detail}
                            {cite && (
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <sup className="ml-1 inline-flex items-center px-1 rounded-sm bg-brand-100 text-brand-700 dark:bg-brand-800/40 dark:text-brand-200 text-[10px] font-medium cursor-help">
                                    {ev.citationId.replace("cit-", "")}
                                  </sup>
                                </TooltipTrigger>
                                <TooltipContent>
                                  <div className="font-medium">{cite.label}</div>
                                  <div className="mt-1 opacity-80">{cite.text}</div>
                                </TooltipContent>
                              </Tooltip>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </TabsContent>

                <TabsContent value="audit">
                  {audit.length === 0 ? (
                    <div className="text-sm text-[color:var(--fg-muted)]">
                      No audit events yet.
                    </div>
                  ) : (
                    <ol className="space-y-3 text-xs">
                      {audit.map((e) => (
                        <li
                          key={e.id}
                          className="flex items-start gap-3 pb-3 border-b border-[color:var(--border)] last:border-0 last:pb-0"
                        >
                          <div className="mt-1 h-1.5 w-1.5 rounded-full bg-brand-500 shrink-0" />
                          <div className="flex-1 min-w-0">
                            <div className="text-[color:var(--fg)]">{e.action}</div>
                            <div className="text-[10px] text-[color:var(--fg-subtle)] mt-0.5">
                              {e.actorName} · {formatDate(e.timestamp)}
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

        {/* RIGHT — Agent reasoning trace */}
        <motion.div
          variants={{
            hidden: { opacity: 0, x: 12 },
            show: { opacity: 1, x: 0, transition: { duration: 0.4 } },
          }}
          className="relative w-full lg:w-[26%] shrink-0"
        >
          <PopWidget zClass="z-10">
            <div className={cn(widgetSurface, "p-5")}>
              <WidgetEyebrow icon={Workflow}>Agent reasoning trace</WidgetEyebrow>
              <ol className="mt-3 space-y-3">
                {caseRow.agentTrace.map((s, i) => (
                  <TraceStep
                    key={s.id}
                    step={s}
                    last={i === caseRow.agentTrace.length - 1}
                  />
                ))}
              </ol>
            </div>
          </PopWidget>
        </motion.div>
      </motion.div>

      <p className="mt-6 text-[11px] text-[color:var(--fg-subtle)] italic">
        Tip: hover any{" "}
        <span className="inline-flex items-center px-1 mx-0.5 rounded-sm bg-brand-100 text-brand-700 dark:bg-brand-800/50 dark:text-brand-200 text-[10px] font-bold not-italic">
          1
        </span>{" "}
        in the appeal letter to see its source.
      </p>
    </div>
  );
}

// ──────────────────────────────────────────────────────────────────
// Small atoms
// ──────────────────────────────────────────────────────────────────

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="uppercase tracking-wider text-[10px] text-[color:var(--fg-subtle)]">
        {label}
      </div>
      <div className="mt-0.5">{value}</div>
    </div>
  );
}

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

function WidgetEyebrow({
  icon: Icon,
  children,
}: {
  icon: typeof Workflow;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-2">
      <Icon className="h-3.5 w-3.5 text-brand-500" />
      <span className="text-[10px] font-semibold uppercase tracking-wider text-[color:var(--fg-muted)]">
        {children}
      </span>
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

function TraceStep({ step, last }: { step: AgentTraceStep; last: boolean }) {
  const isFlagged = step.status === "flagged";
  return (
    <li className="flex gap-3">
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
        {!last && (
          <div className="ml-2.5 mt-1 h-6 w-px bg-[color:var(--border)]" />
        )}
      </div>
      <div className="min-w-0 -mt-0.5">
        <div className="flex items-center gap-2">
          <div className="text-[12px] font-medium">{step.agent}</div>
          <div className="text-[10px] text-[color:var(--fg-subtle)]">
            {(step.durationMs / 1000).toFixed(1)}s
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
          {step.summary}
        </div>
      </div>
    </li>
  );
}
