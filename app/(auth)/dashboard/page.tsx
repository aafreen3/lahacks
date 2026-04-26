"use client";

import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Clock4 } from "lucide-react";
import { CaseCard } from "@/components/case/CaseCard";
import { CaseHoverPopover } from "@/components/case/CaseHoverPopover";
import { Card, CardContent } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { currentUser, store } from "@/lib/store";
import type { Case, CaseStatus, User } from "@/lib/types";

const STATUS_FILTERS: { label: string; value: CaseStatus | "all" }[] = [
  { label: "All statuses", value: "all" },
  { label: "Submitted", value: "submitted" },
  { label: "Denied", value: "denied" },
  { label: "Drafting", value: "drafting" },
  { label: "Ready for review", value: "ready_to_send" },
  { label: "Sent", value: "sent" },
  { label: "Approved", value: "approved" },
];

// Card stagger — feels alive on first paint without being distracting.
const listVariants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.05, delayChildren: 0.05 } },
};
const cardVariants = {
  hidden: { opacity: 0, y: 10 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.35, ease: [0.22, 0.58, 0.32, 1] as const },
  },
};

export default function DashboardPage() {
  const [user, setUser] = useState<User | null>(null);
  const [allCases, setAllCases] = useState<Case[]>([]);
  const [allUsers, setAllUsers] = useState<User[]>([]);
  const [statusFilter, setStatusFilter] = useState<CaseStatus | "all">("all");
  const [search, setSearch] = useState("");
  const [popoverCaseId, setPopoverCaseId] = useState<string | null>(null);
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [bump, setBump] = useState(0);

  useEffect(() => {
    setUser(currentUser());
    setAllCases(store.cases.list());
    setAllUsers(store.users.list());
  }, [bump]);

  const userById = useMemo(
    () => new Map(allUsers.map((u) => [u.id, u])),
    [allUsers],
  );

  const visibleCases = useMemo(() => {
    if (!user) return [];
    let scope: Case[] = [];
    if (user.role === "patient") {
      scope = allCases.filter((c) => c.patientId === user.id);
    } else if (user.role === "doctor") {
      scope = allCases.filter((c) => c.hospitalId === user.hospitalId);
    } else {
      scope = allCases.filter((c) => c.assistantId === user.id);
    }

    if (statusFilter !== "all") {
      scope = scope.filter((c) => c.status === statusFilter);
    }

    if (search.trim()) {
      const q = search.toLowerCase();
      scope = scope.filter((c) => {
        const patient = userById.get(c.patientId);
        return (
          patient?.name.toLowerCase().includes(q) ||
          c.diagnosis.toLowerCase().includes(q) ||
          c.treatment.toLowerCase().includes(q) ||
          c.payer.toLowerCase().includes(q)
        );
      });
    }

    return scope.sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
  }, [user, allCases, statusFilter, search, userById]);

  const hoursSaved = useMemo(() => {
    if (!user || user.role !== "doctor") return null;
    const now = new Date();
    const monthly = allCases.filter((c) => {
      if (c.hospitalId !== user.hospitalId) return false;
      if (!(c.status === "approved" || c.status === "sent")) return false;
      const d = new Date(c.updatedAt);
      return (
        d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()
      );
    });
    return monthly.length * 2.5;
  }, [user, allCases]);

  if (!user) return null;

  const headline =
    user.role === "patient"
      ? "Your appeals"
      : user.role === "doctor"
        ? "Hospital queue"
        : "My drafts";

  const triggerCase = (caseId: string) => {
    setPopoverCaseId(caseId);
    setPopoverOpen(true);
  };

  return (
    <div className="px-8 py-6 space-y-6">
      {/* Top row */}
      <div className="flex items-end justify-between gap-4">
        <div>
          <div className="text-xs uppercase tracking-wider text-[color:var(--fg-muted)]">
            Dashboard
          </div>
          <h1 className="font-[family-name:var(--font-display)] font-extrabold text-2xl tracking-tight mt-0.5">
            {headline}
          </h1>
        </div>
        {hoursSaved !== null && (
          <Card className="bg-brand-50 dark:bg-brand-800/20 border-brand-200 dark:border-brand-800/40">
            <CardContent className="px-5 py-3 flex items-center gap-3">
              <Clock4 className="h-5 w-5 text-brand-600 dark:text-brand-300" />
              <div>
                <div className="text-xs text-[color:var(--fg-muted)] uppercase tracking-wider">
                  Estimated hours saved by Greenlight
                </div>
                <div className="font-[family-name:var(--font-display)] font-extrabold text-2xl text-brand-700 dark:text-brand-200">
                  {hoursSaved} hrs / mo
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Filter row */}
      <div className="flex items-center gap-2">
        <div className="w-56">
          <Input
            placeholder="Search patient, diagnosis, treatment…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="w-48">
          <Select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as CaseStatus | "all")
            }
          >
            {STATUS_FILTERS.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label}
              </option>
            ))}
          </Select>
        </div>
        <div className="ml-auto text-xs text-[color:var(--fg-muted)]">
          {visibleCases.length} case{visibleCases.length === 1 ? "" : "s"}
          <span className="mx-2 opacity-50">·</span>
          <span className="text-[color:var(--fg-subtle)]">
            Hover any case for 2 sec to preview
          </span>
        </div>
      </div>

      {/* Card list */}
      {visibleCases.length === 0 ? (
        <div className="rounded-md border border-dashed border-[color:var(--border)] py-12 text-center text-sm text-[color:var(--fg-muted)]">
          No cases match the current filter.
        </div>
      ) : (
        <motion.div
          key={visibleCases.map((c) => c.id).join("|")}
          variants={listVariants}
          initial="hidden"
          animate="show"
          className="space-y-3"
        >
          {visibleCases.map((c) => (
            <motion.div key={c.id} variants={cardVariants}>
              <CaseCard
                case={c}
                patient={userById.get(c.patientId)}
                drafter={
                  c.assistantId
                    ? userById.get(c.assistantId)
                    : userById.get(c.doctorId)
                }
                onTrigger={triggerCase}
              />
            </motion.div>
          ))}
        </motion.div>
      )}

      {/* Centered hover/click popover */}
      <CaseHoverPopover
        caseId={popoverCaseId}
        user={user}
        open={popoverOpen}
        onClose={() => setPopoverOpen(false)}
        onMutated={() => setBump((b) => b + 1)}
      />
    </div>
  );
}
