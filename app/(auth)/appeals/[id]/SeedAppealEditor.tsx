"use client";

// ──────────────────────────────────────────────────────────────────
// Seed appeal editor — operates on a stored AppealLetter row.
// Used for the demo (seed) cases that don't go through the live agent
// pipeline. ID here is a letter ID (e.g. "letter-flagship").
// ──────────────────────────────────────────────────────────────────

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Save, Send, ChevronLeft, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { StatusBadge } from "@/components/brand/StatusBadge";
import { currentUser, store } from "@/lib/store";
import { canSendAppeal, canMarkReady, canEditDraft } from "@/lib/permissions";
import type { AppealLetter, Case, User } from "@/lib/types";
import { nowIso, cn } from "@/lib/utils";

interface SeedAppealEditorProps {
  letterId: string;
}

export function SeedAppealEditor({ letterId: id }: SeedAppealEditorProps) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [letter, setLetter] = useState<AppealLetter | null>(null);
  const [caseRow, setCaseRow] = useState<Case | null>(null);
  const [draft, setDraft] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const u = currentUser();
    if (!u) {
      router.replace("/login");
      return;
    }
    const l = store.letters.get(id);
    if (!l) {
      router.replace("/forbidden");
      return;
    }
    const c = store.cases.get(l.caseId);
    if (!canEditDraft(u, c) && u.role !== "patient") {
      router.replace("/forbidden");
      return;
    }
    setUser(u);
    setLetter(l);
    setCaseRow(c);
    setDraft(l.content);
  }, [id, router]);

  if (!user || !letter || !caseRow) return null;

  function persist(patch: Partial<AppealLetter>) {
    const next = store.letters.update(letter!.id, {
      ...patch,
      updatedAt: nowIso(),
    });
    if (next) setLetter(next);
  }

  function handleSave() {
    persist({ content: draft });
    setSaved(true);
    setTimeout(() => setSaved(false), 1800);
  }

  function handleMarkReady() {
    persist({ content: draft, status: "ready_to_send" });
    store.cases.update(caseRow!.id, { status: "ready_to_send", updatedAt: nowIso() });
    store.audit.create({
      caseId: caseRow!.id,
      actorId: user!.id,
      actorName: user!.name,
      action: "Marked appeal ready for doctor review",
      timestamp: nowIso(),
    });
    router.push(`/cases/${caseRow!.id}`);
  }

  function handleSend() {
    persist({ content: draft, status: "sent", sentAt: nowIso() });
    store.cases.update(caseRow!.id, { status: "sent", updatedAt: nowIso() });
    store.audit.create({
      caseId: caseRow!.id,
      actorId: user!.id,
      actorName: user!.name,
      action: "Sent appeal to insurer",
      timestamp: nowIso(),
    });
    router.push(`/cases/${caseRow!.id}`);
  }

  const ungrounded = letter.verifierResult.ungroundedCount;
  const grounded = letter.verifierResult.groundedCount;
  const total = grounded + ungrounded;

  return (
    <div className="flex flex-col h-dvh">
      <div className="flex items-center justify-between gap-4 px-8 py-3 border-b border-[color:var(--border)] bg-[color:var(--bg-surface)]">
        <div className="flex items-center gap-3 min-w-0">
          <Button asChild variant="ghost" size="sm">
            <Link href={`/cases/${caseRow.id}`}>
              <ChevronLeft className="h-3 w-3" />
              Case
            </Link>
          </Button>
          <div className="min-w-0">
            <div className="text-[10px] uppercase tracking-wider text-[color:var(--fg-subtle)]">
              Appeal draft
            </div>
            <div className="text-sm font-medium truncate">
              {caseRow.diagnosis} — {caseRow.treatment}
            </div>
          </div>
          <StatusBadge status={caseRow.status} />
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={handleSave}>
            <Save className="h-4 w-4" />
            {saved ? "Saved" : "Save draft"}
          </Button>
          {canMarkReady(user, caseRow) && (
            <Button variant="secondary" onClick={handleMarkReady}>
              Mark ready for doctor review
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

      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-3 gap-0 overflow-hidden">
        <div className="lg:col-span-2 flex flex-col min-h-0 border-r border-[color:var(--border)]">
          <Textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            className="flex-1 rounded-none border-0 focus:ring-0 focus:border-0 bg-[color:var(--bg-page)] resize-none px-8 py-6 text-[13px] leading-7"
            spellCheck
          />
        </div>

        <aside className="overflow-y-auto bg-[color:var(--bg-surface)]">
          <div className="px-5 py-4 border-b border-[color:var(--border)]">
            <div className="text-[10px] uppercase tracking-wider text-[color:var(--fg-subtle)]">
              Citations
            </div>
            <div className="text-xs text-[color:var(--fg-muted)] mt-1">
              {letter.citations.length} sources cited in this letter
            </div>
          </div>
          <ul className="divide-y divide-[color:var(--border)]">
            {letter.citations.map((c, i) => (
              <li
                key={c.id}
                className="px-5 py-3 hover:bg-[color:var(--bg-muted)] cursor-default"
                title={c.text}
              >
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      "h-1.5 w-1.5 rounded-full",
                      c.verified ? "bg-brand-500" : "bg-amber-500",
                    )}
                  />
                  <span className="text-[10px] uppercase tracking-wider text-[color:var(--fg-subtle)]">
                    {c.sourceType}
                  </span>
                  <span className="ml-auto text-[10px] text-[color:var(--fg-subtle)]">
                    [{i + 1}]
                  </span>
                </div>
                <div className="mt-1 text-xs font-medium">{c.label}</div>
                <div className="mt-1 text-[11px] text-[color:var(--fg-muted)] line-clamp-3">
                  {c.text}
                </div>
              </li>
            ))}
            {letter.citations.length === 0 && (
              <li className="px-5 py-6 text-xs text-[color:var(--fg-muted)] text-center">
                No citations yet.
              </li>
            )}
          </ul>
        </aside>
      </div>

      <div
        className={cn(
          "px-8 py-2 border-t flex items-center justify-between text-[11px]",
          ungrounded === 0
            ? "border-brand-200 dark:border-brand-800/40 bg-brand-50/50 dark:bg-brand-800/10 text-brand-700 dark:text-brand-200"
            : "border-amber-200 bg-amber-50/50 text-amber-700 dark:bg-amber-900/20 dark:text-amber-300 dark:border-amber-700/40",
        )}
      >
        <div className="flex items-center gap-2">
          <CheckCircle2 className="h-3 w-3" />
          <span>
            Verifier: {grounded}/{total} claims grounded · {ungrounded} ungrounded
          </span>
        </div>
        <span>Last saved {new Date(letter.updatedAt).toLocaleString()}</span>
      </div>
    </div>
  );
}
