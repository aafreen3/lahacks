"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Send, FileEdit } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetBody,
  SheetFooter,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/brand/StatusBadge";
import { InsuranceLogo } from "@/components/brand/InsuranceLogo";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { store } from "@/lib/store";
import type { AppealLetter, Case, User } from "@/lib/types";
import { canSendAppeal, canMarkReady } from "@/lib/permissions";
import { formatDate, nowIso } from "@/lib/utils";

interface CaseDetailSheetProps {
  caseId: string | null;
  user: User;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Bumped by parent to force re-read after store mutations. */
  onMutated?: () => void;
}

export function CaseDetailSheet({
  caseId,
  user,
  open,
  onOpenChange,
  onMutated,
}: CaseDetailSheetProps) {
  const router = useRouter();
  const c: Case | null = caseId ? store.cases.get(caseId) : null;
  const patient = c ? store.users.get(c.patientId) : null;
  const draft: AppealLetter | null =
    c?.currentDraftId ? store.letters.get(c.currentDraftId) : null;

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
    onOpenChange(false);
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
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>{c ? c.diagnosis : "Case"}</SheetTitle>
          <SheetDescription>
            {patient ? `Patient: ${patient.name}` : null}
          </SheetDescription>
        </SheetHeader>

        <SheetBody className="space-y-5">
          {!c && <p className="text-sm">Case not found.</p>}

          {c && patient && (
            <>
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

              <div className="grid grid-cols-2 gap-3 text-xs">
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

              {/* Patients see no draft contents, only status text. */}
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
                  <div className="rounded-md border border-[color:var(--border)] bg-[color:var(--bg-muted)] p-3 text-xs whitespace-pre-wrap line-clamp-6 max-h-32 overflow-hidden font-mono">
                    {draft.content.slice(0, 400)}
                    {draft.content.length > 400 ? "…" : ""}
                  </div>
                </div>
              ) : (
                <div className="text-xs text-[color:var(--fg-muted)]">
                  No draft yet.
                </div>
              )}
            </>
          )}
        </SheetBody>

        <SheetFooter>
          {c && (
            <>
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
            </>
          )}
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
