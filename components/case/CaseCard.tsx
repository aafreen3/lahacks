"use client";

// ──────────────────────────────────────────────────────────────────
// CaseCard — rectangular case widget for the dashboard.
//
// Hover for 2 seconds, or click, to open the summary popover. While
// hovering, a brand-green progress bar fills along the bottom edge so
// the user can see the timer running and back off if they want.
// ──────────────────────────────────────────────────────────────────

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { StatusBadge } from "@/components/brand/StatusBadge";
import { InsuranceLogo } from "@/components/brand/InsuranceLogo";
import type { Case, User } from "@/lib/types";
import { cn, formatRelative } from "@/lib/utils";

const HOVER_DELAY_MS = 2000;

export interface CaseCardProps {
  case: Case;
  patient?: User;
  drafter?: User;
  onTrigger: (caseId: string) => void;
}

export function CaseCard({
  case: c,
  patient,
  drafter,
  onTrigger,
}: CaseCardProps) {
  const [hovering, setHovering] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timerRef.current) clearTimeout(timerRef.current);
  }, []);

  const startHover = () => {
    setHovering(true);
    timerRef.current = setTimeout(() => {
      onTrigger(c.id);
      setHovering(false);
    }, HOVER_DELAY_MS);
  };
  const endHover = () => {
    setHovering(false);
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };
  const handleClick = () => {
    endHover();
    onTrigger(c.id);
  };

  const drafterShort = drafter
    ? drafter.name.replace(/^Dr\.\s+/, "").split(" ").slice(-1)[0]
    : "—";

  return (
    <motion.button
      type="button"
      onMouseEnter={startHover}
      onMouseLeave={endHover}
      onClick={handleClick}
      whileHover={{ y: -2 }}
      transition={{ type: "spring", stiffness: 380, damping: 26 }}
      className={cn(
        "group relative w-full overflow-hidden rounded-xl border border-[color:var(--border)] bg-[color:var(--bg-surface)] px-6 py-5 text-left",
        "transition-[border-color,box-shadow,background-color] duration-300",
        "hover:border-brand-300 hover:bg-brand-50/40 dark:hover:bg-brand-800/10",
        "hover:shadow-md hover:shadow-brand-500/10",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500",
      )}
    >
      <div className="flex items-center gap-5">
        <Avatar className="h-12 w-12 shrink-0 ring-2 ring-[color:var(--bg-page)]">
          {patient && (
            <>
              <AvatarImage src={patient.avatarUrl} alt={patient.name} />
              <AvatarFallback>{patient.name.slice(0, 2)}</AvatarFallback>
            </>
          )}
        </Avatar>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2.5">
            <span className="text-[15px] font-medium truncate">
              {patient?.name ?? "(unknown)"}
            </span>
            <StatusBadge status={c.status} />
          </div>
          <div
            className="mt-1 text-[13px] text-[color:var(--fg-muted)] truncate"
            title={`${c.diagnosis} · ${c.treatment}`}
          >
            <span className="text-[color:var(--fg)]">{c.diagnosis}</span>
            <span className="opacity-50 mx-1.5">·</span>
            {c.treatment}
          </div>
        </div>

        <div className="flex items-center gap-4 shrink-0">
          <InsuranceLogo provider={c.payer} size="sm" />
          <div className="text-right text-[11.5px] text-[color:var(--fg-muted)] tabular-nums leading-tight">
            <div>{formatRelative(c.updatedAt)}</div>
            <div className="text-[color:var(--fg-subtle)]">{drafterShort}</div>
          </div>
          <ArrowUpRight className="h-[18px] w-[18px] text-[color:var(--fg-subtle)] transition-all duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-brand-500" />
        </div>
      </div>

      {/* Progress bar — fills over 2s of sustained hover. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] overflow-hidden"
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
    </motion.button>
  );
}
