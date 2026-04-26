/*
 * Sidebar — Finder-style case list.
 *
 * Section pattern (small-caps header, listed items with hover + selected states)
 * inspired by alanagoyal/alanagoyal Finder nav (MIT, see THIRD-PARTY-NOTICES.md).
 */
"use client";

import { Plus } from "lucide-react";
import { cn } from "@/lib/cn";
import type { CaseSummary } from "@/types/pipeline";
import { StatusDot } from "./StatusDot";

interface SidebarProps {
  cases: CaseSummary[];
  selectedCaseId: string | null;
  onSelectCase: (id: string) => void;
  onNewCase?: () => void;
}

function SectionHeader({ children }: { children: React.ReactNode }) {
  return (
    <div className="px-2 pt-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">
      {children}
    </div>
  );
}

export function Sidebar({
  cases,
  selectedCaseId,
  onSelectCase,
  onNewCase,
}: SidebarProps) {
  return (
    <aside className="w-60 shrink-0 border-r border-line bg-chrome/40 flex flex-col">
      <div className="flex-1 min-h-0 overflow-y-auto px-2 py-2">
        <SectionHeader>Cases</SectionHeader>
        <ul className="space-y-px">
          {cases.map((c) => {
            const isSelected = c.id === selectedCaseId;
            return (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => onSelectCase(c.id)}
                  className={cn(
                    "group w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-left text-sm transition-colors",
                    "focus:outline-none focus-visible:ring-1 focus-visible:ring-blue/60",
                    isSelected
                      ? "bg-blue/20 text-fg"
                      : "text-fg-muted hover:bg-white/5 hover:text-fg",
                  )}
                >
                  <StatusDot status={c.status} />
                  <span className="truncate">{c.slug}</span>
                </button>
              </li>
            );
          })}
          <li>
            <button
              type="button"
              onClick={onNewCase}
              className="w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-left text-sm text-fg-subtle hover:bg-white/5 hover:text-fg-muted transition-colors"
            >
              <Plus className="w-3 h-3" strokeWidth={2.5} />
              <span>New case</span>
            </button>
          </li>
        </ul>
      </div>
    </aside>
  );
}
