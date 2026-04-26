"use client";

import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { CaseIntakeForm } from "@/components/case/CaseIntakeForm";

export default function NewCasePage() {
  const router = useRouter();

  return (
    <div className="px-8 py-6 max-w-3xl mx-auto">
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-1.5 text-xs text-[color:var(--fg-muted)] hover:text-[color:var(--fg)] mb-2"
      >
        <ArrowLeft className="h-3 w-3" />
        Dashboard
      </Link>

      <header className="pb-5 mb-6 border-b border-[color:var(--border)]">
        <div className="text-xs uppercase tracking-wider text-[color:var(--fg-muted)]">
          New case
        </div>
        <h1 className="font-[family-name:var(--font-display)] font-extrabold text-2xl tracking-tight mt-0.5">
          Submit a prior-authorization denial
        </h1>
        <p className="mt-2 text-sm text-[color:var(--fg-muted)]">
          Drop the patient chart, the denial letter, and the payer's coverage policy.
          Greenlight runs the five specialist agents and renders a verified appeal letter — typically in under two minutes on the flagship case.
        </p>
      </header>

      <CaseIntakeForm
        onSubmitted={(caseId) => {
          router.push(`/cases/${caseId}`);
        }}
      />
    </div>
  );
}
