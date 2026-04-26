"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { motion } from "framer-motion";
import { Clock4, Plus, AlertTriangle, RotateCcw } from "lucide-react";
import { LiveCaseCard } from "@/components/case/LiveCaseCard";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { api, ApiError, API_BASE } from "@/lib/api";
import { currentUser, store } from "@/lib/store";
import { canViewCase } from "@/lib/permissions";
import type { CaseListItem, StatsResponse } from "@/lib/api-types";
import type { Case, User } from "@/lib/types";
import { cn } from "@/lib/utils";

const STATUS_FILTERS: { label: string; value: string }[] = [
  { label: "All statuses", value: "all" },
  { label: "Running", value: "running" },
  { label: "Verified", value: "verified" },
  { label: "Blocked by verifier", value: "blocked_by_verifier" },
  { label: "Failed", value: "failed" },
  { label: "Drafting", value: "drafting" },
  { label: "Ready to send", value: "ready_to_send" },
  { label: "Sent", value: "sent" },
  { label: "Approved", value: "approved" },
  { label: "Denied", value: "denied" },
];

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

// Convert a seed Case to the same slim shape LiveCaseCard expects.
// Marks `_isSeed` so consumers can route or style differently.
type DashboardCase = CaseListItem & { _isSeed?: boolean };

function seedToListItem(c: Case): DashboardCase {
  const patient = store.users.get(c.patientId);
  const draft = c.currentDraftId ? store.letters.get(c.currentDraftId) : null;
  const ungrounded = draft?.verifierResult.ungroundedCount ?? null;
  const grounded = draft?.verifierResult.groundedCount ?? 0;
  const verified =
    ungrounded != null ? ungrounded === 0 && grounded > 0 : null;
  return {
    case_id: c.id,
    status: c.status,
    verified,
    patient_name: patient?.name ?? null,
    diagnosis: c.diagnosis,
    treatment: c.treatment,
    payer: c.payer,
    ungrounded_count: ungrounded,
    created_at: c.openedAt,
    updated_at: c.updatedAt,
    _isSeed: true,
  };
}

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [liveCases, setLiveCases] = useState<CaseListItem[]>([]);
  const [seedCases, setSeedCases] = useState<DashboardCase[]>([]);
  const [stats, setStats] = useState<StatsResponse | null>(null);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [search, setSearch] = useState("");

  // Pull seed cases the current user is allowed to view (mirrors the
  // role-based access used elsewhere). Patients see only their own cases,
  // doctors see all hospital cases, assistants see cases they drafted.
  function loadSeed(u: User) {
    const all = store.cases.list();
    const visible = all.filter((c) => canViewCase(u, c).allowed);
    setSeedCases(visible.map(seedToListItem));
  }

  async function refresh() {
    setLoadErr(null);
    setLoading(true);
    try {
      const [list, s] = await Promise.all([api.listCases(), api.stats()]);
      setLiveCases(list);
      setStats(s);
    } catch (e) {
      setLoadErr(
        e instanceof ApiError
          ? `${e.message} ${e.detail ?? ""}`
          : `Could not reach the agent backend at ${API_BASE}. Is uvicorn running on port 8000?`,
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const u = currentUser();
    setUser(u);
    if (u) loadSeed(u);
    refresh();
  }, []);

  // Merge: live cases come first, then seed (demo) cases. Patients don't
  // see live cases (no patient association in the live API yet).
  const allCases = useMemo<DashboardCase[]>(() => {
    if (!user) return [];
    const live = user.role === "patient" ? [] : liveCases;
    return [...live, ...seedCases];
  }, [liveCases, seedCases, user]);

  const hasRunning = useMemo(
    () => allCases.some((c) => c.status === "running"),
    [allCases],
  );
  useEffect(() => {
    if (!hasRunning) return;
    const id = setInterval(refresh, 3000);
    return () => clearInterval(id);
  }, [hasRunning]);

  const visibleCases = useMemo(() => {
    let scope = allCases;
    if (statusFilter !== "all") {
      scope = scope.filter((c) => c.status === statusFilter);
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      scope = scope.filter((c) =>
        [c.patient_name, c.diagnosis, c.treatment, c.payer]
          .filter(Boolean)
          .some((s) => s!.toLowerCase().includes(q)),
      );
    }
    return scope;
  }, [allCases, statusFilter, search]);

  if (!user) return null;

  const headline =
    user.role === "patient"
      ? "Your appeals"
      : user.role === "doctor"
        ? "Hospital queue"
        : "My drafts";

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

        <div className="flex items-center gap-3">
          {stats && stats.completed_cases > 0 && user.role !== "patient" && (
            <Card className="bg-brand-50 dark:bg-brand-800/20 border-brand-200 dark:border-brand-800/40">
              <CardContent className="px-5 py-3 flex items-center gap-3">
                <Clock4 className="h-5 w-5 text-brand-600 dark:text-brand-300" />
                <div>
                  <div className="text-xs text-[color:var(--fg-muted)] uppercase tracking-wider">
                    Estimated hours saved by Greenlight
                  </div>
                  <div className="font-[family-name:var(--font-display)] font-extrabold text-2xl text-brand-700 dark:text-brand-200">
                    {stats.hours_saved} hrs
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
          <motion.div
            whileHover={{ y: -2, scale: 1.04 }}
            whileTap={{ y: 0, scale: 0.96 }}
            transition={{ type: "spring", stiffness: 380, damping: 22 }}
          >
            <Button asChild size="lg">
              <Link href="/dashboard/new">
                <Plus className="h-4 w-4" />
                New case
              </Link>
            </Button>
          </motion.div>
        </div>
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
        <div className="w-52">
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            {STATUS_FILTERS.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label}
              </option>
            ))}
          </Select>
        </div>
        <button
          type="button"
          onClick={refresh}
          className="inline-flex items-center gap-1.5 h-9 px-3 rounded-md text-[13px] text-[color:var(--fg-muted)] hover:bg-[color:var(--bg-muted)] hover:text-[color:var(--fg)]"
          aria-label="Refresh case list"
        >
          <RotateCcw className={cn("h-3 w-3", loading && "animate-spin")} />
          Refresh
        </button>
        <div className="ml-auto text-xs text-[color:var(--fg-muted)]">
          {visibleCases.length} case{visibleCases.length === 1 ? "" : "s"}
          {hasRunning && (
            <span className="ml-2 text-amber-600 dark:text-amber-300">
              · auto-refreshing
            </span>
          )}
        </div>
      </div>

      {/* Backend error banner — non-blocking; seed cases still render. */}
      {loadErr && (
        <div className={cn(
          "rounded-md border border-red-300 dark:border-red-700/60 bg-red-50 dark:bg-red-900/20",
          "px-4 py-3 text-sm text-red-700 dark:text-red-300 flex items-start gap-2",
        )}>
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          <div>
            <div className="font-medium">Live agent backend unreachable</div>
            <div className="text-xs opacity-90 mt-0.5">{loadErr}</div>
            <div className="text-xs opacity-75 mt-0.5">Showing demo cases only.</div>
          </div>
        </div>
      )}

      {/* Empty state */}
      {visibleCases.length === 0 && !loading && (
        <div className="rounded-md border border-dashed border-[color:var(--border)] py-16 text-center">
          <div className="text-sm text-[color:var(--fg-muted)] mb-3">
            {allCases.length === 0
              ? "No cases yet."
              : "No cases match the current filter."}
          </div>
          {allCases.length === 0 && (
            <Button asChild>
              <Link href="/dashboard/new">
                <Plus className="h-4 w-4" />
                Submit the first case
              </Link>
            </Button>
          )}
        </div>
      )}

      {visibleCases.length > 0 && (
        <motion.div
          key={visibleCases.map((c) => c.case_id).join("|")}
          variants={listVariants}
          initial="hidden"
          animate="show"
          className="space-y-3"
        >
          {visibleCases.map((c) => (
            <motion.div key={c.case_id} variants={cardVariants}>
              <LiveCaseCard
                item={c}
                onTrigger={(id) => router.push(`/cases/${id}`)}
              />
            </motion.div>
          ))}
        </motion.div>
      )}
    </div>
  );
}
