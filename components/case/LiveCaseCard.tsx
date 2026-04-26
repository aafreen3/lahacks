"use client";

// ──────────────────────────────────────────────────────────────────
// LiveCaseCard — case widget for the API-backed dashboard.
// Mirrors the visual language of the seed-mode CaseCard but consumes
// the slim CaseListItem shape from /api/cases.
// ──────────────────────────────────────────────────────────────────

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { StatusBadge } from "@/components/brand/StatusBadge";
import { InsuranceLogo } from "@/components/brand/InsuranceLogo";
import type { CaseListItem } from "@/lib/api-types";
import { cn, formatRelative } from "@/lib/utils";

const HOVER_DELAY_MS = 2000;

function initials(name: string | null | undefined): string {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

interface LiveCaseCardProps {
  item: CaseListItem;
  onTrigger: (caseId: string) => void;
}

export function LiveCaseCard({ item, onTrigger }: LiveCaseCardProps) {
  const [hovering, setHovering] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timerRef.current) clearTimeout(timerRef.current);
  }, []);

  const start = () => {
    setHovering(true);
    timerRef.current = setTimeout(() => {
      onTrigger(item.case_id);
      setHovering(false);
    }, HOVER_DELAY_MS);
  };
  const end = () => {
    setHovering(false);
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  return (
    <motion.div
      onMouseEnter={start}
      onMouseLeave={end}
      whileHover={{ y: -2 }}
      transition={{ type: "spring", stiffness: 380, damping: 26 }}
      className="relative"
    >
      <Link
        href={`/cases/${item.case_id}`}
        className={cn(
          "group flex items-center gap-5 w-full overflow-hidden rounded-xl border border-[color:var(--border)] bg-[color:var(--bg-surface)] px-6 py-5",
          "transition-[border-color,box-shadow,background-color] duration-300",
          "hover:border-brand-300 hover:bg-brand-50/40 dark:hover:bg-brand-800/10",
          "hover:shadow-md hover:shadow-brand-500/10",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500",
        )}
      >
        <Avatar className="h-12 w-12 shrink-0 ring-2 ring-[color:var(--bg-page)]">
          <AvatarFallback>{initials(item.patient_name)}</AvatarFallback>
        </Avatar>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2.5">
            <span className="text-[15px] font-medium truncate">
              {item.patient_name ?? "(unnamed patient)"}
            </span>
            <StatusBadge status={item.status} />
            {item.ungrounded_count != null && item.ungrounded_count > 0 && (
              <span className="text-[11px] text-amber-700 dark:text-amber-300 font-medium">
                {item.ungrounded_count} ungrounded
              </span>
            )}
          </div>
          <div className="mt-1 text-[13px] text-[color:var(--fg-muted)] truncate">
            <span className="text-[color:var(--fg)]">
              {item.diagnosis ?? "No diagnosis"}
            </span>
            <span className="opacity-50 mx-1.5">·</span>
            {item.treatment ?? "—"}
          </div>
        </div>

        <div className="flex items-center gap-4 shrink-0">
          {item.payer && <InsuranceLogo provider={item.payer} size="sm" />}
          <div className="text-right text-[11.5px] text-[color:var(--fg-muted)] tabular-nums leading-tight">
            <div>{formatRelative(item.updated_at)}</div>
            <div className="text-[color:var(--fg-subtle)] uppercase tracking-wider text-[10px]">
              {item.case_id.slice(0, 6)}
            </div>
          </div>
          <ArrowUpRight className="h-[18px] w-[18px] text-[color:var(--fg-subtle)] transition-all duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-brand-500" />
        </div>
      </Link>

      {/* Progress bar — fills over 2s of sustained hover, then triggers
          the popover preview. Click navigates immediately. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] overflow-hidden rounded-b-xl"
      >
        <div
          className={cn("h-full bg-brand-500", hovering ? "w-full" : "w-0")}
          style={{
            transitionProperty: "width",
            transitionDuration: hovering ? `${HOVER_DELAY_MS}ms` : "220ms",
            transitionTimingFunction: hovering ? "linear" : "ease-out",
          }}
        />
      </div>
    </motion.div>
  );
}
