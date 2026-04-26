"use client";

// ──────────────────────────────────────────────────────────────────
// CaseHoverPopover — centered modal-style popover with the same case
// summary content as the previous side-sheet, animated softly with
// framer-motion. Triggered from a 2-second hover or click on a CaseCard.
// ──────────────────────────────────────────────────────────────────

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Send, FileEdit, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { StatusBadge } from "@/components/brand/StatusBadge";
import { InsuranceLogo } from "@/components/brand/InsuranceLogo";
import { LetterContent } from "@/components/case/LetterContent";
import { canSendAppeal, canMarkReady } from "@/lib/permissions";
import { store } from "@/lib/store";
import type { Case, User } from "@/lib/types";
import { formatDate, nowIso } from "@/lib/utils";

interface CaseHoverPopoverProps {
  caseId: string | null;
  user: User;
  open: boolean;
  onClose: () => void;
  onMutated?: () => void;
}

export function CaseHoverPopover({
  caseId,
  user,
  open,
  onClose,
  onMutated,
}: CaseHoverPopoverProps) {
  const router = useRouter();
  const c: Case | null = caseId ? store.cases.get(caseId) : null;
  const patient = c ? store.users.get(c.patientId) : null;
  const draft = c?.currentDraftId ? store.letters.get(c.currentDraftId) : null;

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  function handleSend() {
    if (!c) return;
    store.cases.update(c.id, { status: "sent", updatedAt: nowIso() });
    if (c.currentDraftId) {
      store.letters.update(c.currentDraftId, {
        status: "sent",
        sentAt: nowIso(),
        updatedAt: nowIso(),
      });
    }
    store.audit.create({
      caseId: c.id,
      actorId: user.id,
      actorName: user.name,
      action: "Sent appeal to insurer",
      timestamp: nowIso(),
    });
    onMutated?.();
    onClose();
  }
  function handleContinueDraft() {
    if (!c) return;
    if (c.currentDraftId) {
      router.push(`/appeals/${c.currentDraftId}`);
    } else {
      router.push(`/cases/${c.id}`);
    }
  }

  return (
    <AnimatePresence>
      {open && c && patient && (
        <div className="fixed inset-0 z-50 grid place-items-center px-4">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5, ease: [0.22, 0.58, 0.32, 1] }}
            onClick={onClose}
            className="absolute inset-0 bg-black/45 backdrop-blur-sm"
          />

          {/* Popover card */}
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 18, filter: "blur(8px)" }}
            animate={{ opacity: 1, scale: 1, y: 0, filter: "blur(0px)" }}
            exit={{
              opacity: 0,
              scale: 0.96,
              y: 8,
              filter: "blur(4px)",
              transition: { duration: 0.32 },
            }}
            transition={{
              type: "spring",
              stiffness: 170,
              damping: 26,
              mass: 0.85,
            }}
            className="relative w-full max-w-xl rounded-xl border border-[color:var(--border)] bg-[color:var(--bg-surface)] shadow-2xl shadow-brand-500/20 overflow-hidden"
          >
            <button
              onClick={onClose}
              className="absolute top-3 right-3 z-10 rounded-md p-1.5 text-[color:var(--fg-subtle)] hover:bg-[color:var(--bg-muted)] hover:text-[color:var(--fg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="px-6 pt-5 pb-4 border-b border-[color:var(--border)]">
              <div className="text-[10px] uppercase tracking-wider text-[color:var(--fg-subtle)]">
                Case summary
              </div>
              <div className="text-base font-semibold mt-0.5 pr-8">
                {c.diagnosis}
              </div>
            </div>

            <div className="px-6 py-5 space-y-5">
              {/* Patient row */}
              <div className="flex items-center gap-3">
                <Avatar className="h-12 w-12">
                  <AvatarImage src={patient.avatarUrl} alt={patient.name} />
                  <AvatarFallback>{patient.name.slice(0, 2)}</AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium">{patient.name}</div>
                  {patient.role === "patient" && (
                    <div className="text-xs text-[color:var(--fg-muted)]">
                      DOB {formatDate(patient.dob)} · ID {patient.memberId}
                    </div>
                  )}
                </div>
                <StatusBadge status={c.status} />
              </div>

              <div className="grid grid-cols-2 gap-x-4 gap-y-3 text-xs">
                <div>
                  <div className="uppercase tracking-wider text-[10px] text-[color:var(--fg-subtle)]">
                    Treatment
                  </div>
                  <div className="mt-0.5">{c.treatment}</div>
                </div>
                <div>
                  <div className="uppercase tracking-wider text-[10px] text-[color:var(--fg-subtle)]">
                    Payer
                  </div>
                  <div className="mt-0.5">
                    <InsuranceLogo provider={c.payer} size="sm" />
                  </div>
                </div>
                <div className="col-span-2">
                  <div className="uppercase tracking-wider text-[10px] text-[color:var(--fg-subtle)]">
                    Denial reason
                  </div>
                  <div className="mt-0.5 text-[color:var(--fg-muted)]">
                    {c.denialReason ?? "—"}
                  </div>
                </div>
              </div>

              {user.role === "patient" ? (
                <div className="rounded-md border border-[color:var(--border)] bg-[color:var(--bg-muted)] px-4 py-3 text-sm">
                  {c.status === "sent" || c.status === "approved" ? (
                    <>Appeal {c.status} on {formatDate(c.updatedAt)}.</>
                  ) : c.status === "denied" ? (
                    <>Your prior authorization was denied. An appeal is being prepared by your care team.</>
                  ) : (
                    <>Appeal in progress. We'll update you when the status changes.</>
                  )}
                </div>
              ) : draft ? (
                <div>
                  <div className="uppercase tracking-wider text-[10px] text-[color:var(--fg-subtle)] mb-1">
                    Latest draft excerpt
                  </div>
                  <div className="rounded-md border border-[color:var(--border)] bg-[color:var(--bg-muted)] p-3 max-h-32 overflow-hidden">
                    <LetterContent
                      content={
                        draft.content.slice(0, 420) +
                        (draft.content.length > 420 ? "…" : "")
                      }
                      citations={draft.citations}
                      className="text-[11px] leading-snug"
                    />
                  </div>
                </div>
              ) : (
                <div className="text-xs text-[color:var(--fg-muted)]">
                  No draft yet.
                </div>
              )}
            </div>

            <div className="px-6 py-4 border-t border-[color:var(--border)] flex items-center gap-2 justify-end bg-[color:var(--bg-muted)]/40">
              <Button asChild variant="outline">
                <Link href={`/cases/${c.id}`}>
                  Open full case
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              {canSendAppeal(user, c) && (
                <Button onClick={handleSend}>
                  <Send className="h-4 w-4" />
                  Send to insurer
                </Button>
              )}
              {canMarkReady(user, c) && (
                <Button onClick={handleContinueDraft}>
                  <FileEdit className="h-4 w-4" />
                  Continue drafting
                </Button>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
