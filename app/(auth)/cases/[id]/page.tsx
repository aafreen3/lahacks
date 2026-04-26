"use client";

// ──────────────────────────────────────────────────────────────────
// Case detail router.
//
// Dispatches to either the live (API-backed) view or the seed
// (localStorage-backed) view based on whether the id matches a
// seed case in store.cases. This lets the dashboard surface both
// the demo patients (seed) and pipelined cases (live) without
// either path knowing about the other.
// ──────────────────────────────────────────────────────────────────

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { store } from "@/lib/store";
import { LiveCaseDetail } from "./LiveCaseDetail";
import { SeedCaseDetail } from "./SeedCaseDetail";

export default function CaseDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const [resolved, setResolved] = useState<"seed" | "live" | null>(null);

  useEffect(() => {
    // Seed cases live in localStorage and are only available client-side,
    // so we resolve the routing target after mount.
    setResolved(store.cases.get(id) ? "seed" : "live");
  }, [id]);

  if (resolved === null) return null;
  if (resolved === "seed") return <SeedCaseDetail />;
  return <LiveCaseDetail caseId={id} />;
}
