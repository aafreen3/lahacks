"use client";

// ──────────────────────────────────────────────────────────────────
// Appeal editor router.
//
// If the URL id matches a seed letter (lib/store), render the seed
// editor against that letter row. Otherwise treat the id as a live
// case_id and render the live editor against /api/cases/{id}.
// ──────────────────────────────────────────────────────────────────

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { store } from "@/lib/store";
import { SeedAppealEditor } from "./SeedAppealEditor";
import { LiveAppealEditor } from "./LiveAppealEditor";

export default function AppealEditorPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const [resolved, setResolved] = useState<"seed" | "live" | null>(null);

  useEffect(() => {
    setResolved(store.letters.get(id) ? "seed" : "live");
  }, [id]);

  if (resolved === null) return null;
  if (resolved === "seed") return <SeedAppealEditor letterId={id} />;
  return <LiveAppealEditor caseId={id} />;
}
