"use client";

// ──────────────────────────────────────────────────────────────────
// Live appeal editor — backed by /api/cases/{id}/letter (GET) and
// /api/cases/{id}/letter (PATCH).
//
// "id" here is a CASE id (the same id used in /cases/{id}). We don't
// have a separate letter resource on the live API — each case has
// one letter.
//
// Citations panel pulls from claims[].source_ids → source_registry,
// matching the resolution used by LiveLetterContent so the in-letter
// [N] markers and the panel agree.
// ──────────────────────────────────────────────────────────────────

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Save, Send, ChevronLeft, CheckCircle2, Loader2, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { StatusBadge } from "@/components/brand/StatusBadge";
import { api, ApiError, API_BASE } from "@/lib/api";
import type { CaseDetail, SourceRegistryEntry } from "@/lib/api-types";
import { cn } from "@/lib/utils";

// Try to find `claim_text` inside `letter`. Falls back to a whitespace-tolerant
// match (the drafter wraps lines), and finally to the longest leading prefix
// of the claim that DOES appear in the letter so we still place the cursor
// somewhere reasonable. Returns [start, end] indices into the letter, or
// null if even the prefix heuristic gives up.
function locateClaimInLetter(
  letter: string,
  claimText: string,
): [number, number] | null {
  if (!letter || !claimText) return null;

  const trimmed = claimText.trim();
  const exact = letter.indexOf(trimmed);
  if (exact !== -1) return [exact, exact + trimmed.length];

  const tokens = trimmed.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return null;

  const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const tolerant = new RegExp(tokens.map(escape).join("\\s+"));
  const m = letter.match(tolerant);
  if (m && m.index !== undefined) return [m.index, m.index + m[0].length];

  // Drop trailing tokens until we find a prefix that lives in the letter —
  // covers the case where the drafter wrote the first half of the claim
  // verbatim then paraphrased the rest. Minimum 3-token anchor so we don't
  // place the cursor on a stray "the".
  for (let n = tokens.length - 1; n >= 3; n--) {
    const prefix = new RegExp(tokens.slice(0, n).map(escape).join("\\s+"));
    const pm = letter.match(prefix);
    if (pm && pm.index !== undefined) return [pm.index, pm.index + pm[0].length];
  }
  return null;
}

interface LiveAppealEditorProps {
  caseId: string;
}

interface PanelCitation {
  ordinal: number;
  ids: string[];
  entries: SourceRegistryEntry[];
  claimText: string;
  grounded: boolean;
}

export function LiveAppealEditor({ caseId: id }: LiveAppealEditorProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const focusClaimId = searchParams.get("focus");

  const [detail, setDetail] = useState<CaseDetail | null>(null);
  const [draft, setDraft] = useState("");
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveErr, setSaveErr] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [focusBanner, setFocusBanner] = useState<{ claimId: string; located: boolean } | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  // Make sure we only auto-focus once per ?focus= value — otherwise editing
  // the textarea would keep snapping the selection back.
  const focusedKeyRef = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const d = await api.getCase(id);
        if (!cancelled) {
          setDetail(d);
          setDraft(d.letter ?? "");
        }
      } catch (e) {
        if (cancelled) return;
        setLoadErr(
          e instanceof ApiError
            ? `${e.message} ${e.detail ?? ""}`
            : `Could not reach the backend at ${API_BASE}.`,
        );
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [id]);

  // After the letter loads, honor any `?focus=claim_id` deep-link by
  // selecting the matching span in the textarea and scrolling it into view.
  // We retry with `locateClaimInLetter`'s prefix fallback so even claims
  // whose text was already partially edited still land roughly the right
  // place. Effect runs once per (focusClaimId, draft.length) combo.
  useEffect(() => {
    if (!focusClaimId || !detail || !draft) return;
    const key = `${focusClaimId}:${draft.length}`;
    if (focusedKeyRef.current === key) return;

    const claim = detail.claims.find((c) => c.claim_id === focusClaimId);
    if (!claim) {
      setFocusBanner({ claimId: focusClaimId, located: false });
      focusedKeyRef.current = key;
      return;
    }
    const range = locateClaimInLetter(draft, claim.claim_text);
    if (!range) {
      setFocusBanner({ claimId: focusClaimId, located: false });
      focusedKeyRef.current = key;
      return;
    }
    const el = textareaRef.current;
    if (!el) return;

    const [start, end] = range;
    el.focus();
    el.setSelectionRange(start, end);

    // Approximate scroll: jump to the line containing `start` by setting
    // scrollTop based on the line height. The textarea doesn't expose a
    // native scrollIntoView for offsets, so this gets us close enough.
    const linesBefore = draft.slice(0, start).split("\n").length - 1;
    const lineHeight = parseFloat(getComputedStyle(el).lineHeight) || 22;
    el.scrollTop = Math.max(0, linesBefore * lineHeight - el.clientHeight / 3);

    setFocusBanner({ claimId: focusClaimId, located: true });
    focusedKeyRef.current = key;
  }, [focusClaimId, detail, draft]);

  // Build the citations panel from claims + source_registry. Each [N] in the
  // letter resolves to claims[N-1].source_ids — and each id resolves to a
  // registry entry (chart / policy / literature).
  const panelCitations = useMemo<PanelCitation[]>(() => {
    if (!detail) return [];
    return detail.claims.map((claim, idx) => {
      const entries = claim.source_ids
        .map((sid) => detail.source_registry[sid])
        .filter((e): e is SourceRegistryEntry => !!e);
      const verdict = detail.verdicts.find((v) => v.claim_id === claim.claim_id);
      return {
        ordinal: idx + 1,
        ids: claim.source_ids,
        entries,
        claimText: claim.claim_text,
        grounded: verdict?.grounded ?? false,
      };
    });
  }, [detail]);

  async function handleSave() {
    setSaveErr(null);
    setSaving(true);
    try {
      await api.updateCaseLetter(id, draft);
      setSaved(true);
      setTimeout(() => setSaved(false), 1800);
      // Refresh detail to keep verdict counts / timestamps in sync.
      const d = await api.getCase(id);
      setDetail(d);
    } catch (e) {
      setSaveErr(
        e instanceof ApiError ? `${e.message} ${e.detail ?? ""}` : String(e),
      );
    } finally {
      setSaving(false);
    }
  }

  if (loadErr) {
    return (
      <div className="px-8 py-12 max-w-2xl mx-auto">
        <div className="rounded-md border border-red-300 dark:border-red-700/60 bg-red-50 dark:bg-red-900/20 px-5 py-4 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-red-600 dark:text-red-300 shrink-0 mt-0.5" />
          <div>
            <div className="font-medium text-red-700 dark:text-red-300">Could not load letter</div>
            <div className="mt-1 text-sm text-red-700 dark:text-red-300/90">{loadErr}</div>
            <Button asChild variant="outline" size="sm" className="mt-3">
              <Link href={`/cases/${id}`}>Back to case</Link>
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
          Loading letter…
        </div>
      </div>
    );
  }

  if (!detail.letter && detail.status === "running") {
    return (
      <div className="px-8 py-12 max-w-2xl mx-auto text-center">
        <Loader2 className="h-5 w-5 mx-auto text-brand-500 animate-spin mb-2" />
        <div className="text-sm font-medium">Letter is still being drafted</div>
        <div className="text-xs text-[color:var(--fg-muted)] mt-1">
          Come back when the pipeline finishes — usually under three minutes for the flagship case.
        </div>
        <Button asChild variant="outline" size="sm" className="mt-3">
          <Link href={`/cases/${id}`}>Back to case</Link>
        </Button>
      </div>
    );
  }

  const ungrounded = detail.ungrounded_count ?? 0;
  const grounded = detail.verdicts.length - ungrounded;
  const total = detail.verdicts.length;

  return (
    <div className="flex flex-col h-dvh">
      <div className="flex items-center justify-between gap-4 px-8 py-3 border-b border-[color:var(--border)] bg-[color:var(--bg-surface)]">
        <div className="flex items-center gap-3 min-w-0">
          <Button asChild variant="ghost" size="sm">
            <Link href={`/cases/${id}`}>
              <ChevronLeft className="h-3 w-3" />
              Case
            </Link>
          </Button>
          <div className="min-w-0">
            <div className="text-[10px] uppercase tracking-wider text-[color:var(--fg-subtle)]">
              Appeal draft
            </div>
            <div className="text-sm font-medium truncate">
              {detail.diagnosis ?? "Untitled"} — {detail.treatment ?? "—"}
            </div>
          </div>
          <StatusBadge status={detail.status} />
        </div>
        <div className="flex items-center gap-2">
          {saveErr && (
            <span className="text-[11px] text-red-600 dark:text-red-300 max-w-xs truncate">
              {saveErr}
            </span>
          )}
          <Button variant="outline" onClick={handleSave} disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {saved ? "Saved" : saving ? "Saving…" : "Save draft"}
          </Button>
          <Button asChild>
            <Link href={`/cases/${id}`}>
              <Send className="h-4 w-4" />
              Back to case
            </Link>
          </Button>
        </div>
      </div>

      {focusBanner && (
        <div
          className={cn(
            "px-8 py-2 border-b text-[11px] flex items-center gap-2",
            focusBanner.located
              ? "border-brand-200 bg-brand-50/60 text-brand-800 dark:border-brand-800/50 dark:bg-brand-900/20 dark:text-brand-200"
              : "border-amber-200 bg-amber-50/60 text-amber-800 dark:border-amber-800/50 dark:bg-amber-900/20 dark:text-amber-200",
          )}
        >
          <span className="font-mono uppercase tracking-wider text-[10px]">
            {focusBanner.claimId}
          </span>
          <span>
            {focusBanner.located
              ? "Cursor placed on the closest match — edit the highlighted text and click Save draft, then Re-verify on the case page."
              : "Couldn't locate this claim's text in the letter — search manually for a key phrase from the verifier's rationale."}
          </span>
        </div>
      )}

      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-3 gap-0 overflow-hidden">
        <div className="lg:col-span-2 flex flex-col min-h-0 border-r border-[color:var(--border)]">
          <Textarea
            ref={textareaRef}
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
              {panelCitations.length} claim{panelCitations.length === 1 ? "" : "s"}
              {" "}with sources
            </div>
          </div>
          <ul className="divide-y divide-[color:var(--border)]">
            {panelCitations.map((p) => (
              <li
                key={p.ordinal}
                className="px-5 py-3 hover:bg-[color:var(--bg-muted)] cursor-default"
              >
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      "h-1.5 w-1.5 rounded-full",
                      p.grounded ? "bg-brand-500" : "bg-amber-500",
                    )}
                  />
                  <span className="text-[10px] uppercase tracking-wider text-[color:var(--fg-subtle)]">
                    {p.entries[0]?.kind ?? "—"}
                  </span>
                  <span className="ml-auto text-[10px] text-[color:var(--fg-subtle)]">
                    [{p.ordinal}]
                  </span>
                </div>
                <div className="mt-1 text-xs font-medium line-clamp-2">{p.claimText}</div>
                {p.entries.map((e, i) => (
                  <div
                    key={i}
                    className="mt-1.5 text-[11px] text-[color:var(--fg-muted)] line-clamp-3 border-l-2 border-[color:var(--border)] pl-2"
                  >
                    {e.kind === "literature"
                      ? e.supporting_quote
                      : e.text}
                  </div>
                ))}
              </li>
            ))}
            {panelCitations.length === 0 && (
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
        <span>Last updated {new Date(detail.updated_at).toLocaleString()}</span>
      </div>
      {/* router import retained for future navigation hooks */}
      {router && null}
    </div>
  );
}
