"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { StatusBadge } from "@/components/brand/StatusBadge";
import { InsuranceLogo } from "@/components/brand/InsuranceLogo";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import type { Case, User } from "@/lib/types";
import { formatRelative } from "@/lib/utils";

interface CaseTableProps {
  cases: Case[];
  users: User[];
  onSelectCase: (caseId: string) => void;
}

export function CaseTable({ cases, users, onSelectCase }: CaseTableProps) {
  const userById = new Map(users.map((u) => [u.id, u]));

  if (cases.length === 0) {
    return (
      <div className="rounded-md border border-dashed border-[color:var(--border)] py-12 text-center text-sm text-[color:var(--fg-muted)]">
        No cases match the current filter.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-md border border-[color:var(--border)] bg-[color:var(--bg-surface)]">
      <table className="w-full text-sm">
        <thead className="bg-[color:var(--bg-muted)] text-[10px] uppercase tracking-wider text-[color:var(--fg-muted)]">
          <tr>
            <th className="text-left px-4 py-2 font-medium">Patient</th>
            <th className="text-left px-4 py-2 font-medium">Diagnosis</th>
            <th className="text-left px-4 py-2 font-medium">Treatment</th>
            <th className="text-left px-4 py-2 font-medium">Insurance</th>
            <th className="text-left px-4 py-2 font-medium">Status</th>
            <th className="text-left px-4 py-2 font-medium">Updated</th>
            <th className="text-left px-4 py-2 font-medium">Drafter</th>
            <th className="px-4 py-2"></th>
          </tr>
        </thead>
        <tbody>
          {cases.map((c) => {
            const patient = userById.get(c.patientId);
            const drafter = c.assistantId ? userById.get(c.assistantId) : userById.get(c.doctorId);
            return (
              <tr
                key={c.id}
                onClick={() => onSelectCase(c.id)}
                className="border-t border-[color:var(--border)] hover:bg-[color:var(--bg-muted)]/60 cursor-pointer"
              >
                <td className="px-4 py-2.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <Avatar className="h-6 w-6">
                      {patient && (
                        <>
                          <AvatarImage src={patient.avatarUrl} alt={patient.name} />
                          <AvatarFallback>{patient.name.slice(0, 2)}</AvatarFallback>
                        </>
                      )}
                    </Avatar>
                    <div className="truncate">{patient?.name ?? "(unknown)"}</div>
                  </div>
                </td>
                <td className="px-4 py-2.5 text-[color:var(--fg-muted)]">
                  <div className="max-w-[16rem] truncate" title={c.diagnosis}>
                    {c.diagnosis}
                  </div>
                </td>
                <td className="px-4 py-2.5">
                  <div className="max-w-[16rem] truncate" title={c.treatment}>
                    {c.treatment}
                  </div>
                </td>
                <td className="px-4 py-2.5">
                  <InsuranceLogo provider={c.payer} size="sm" />
                </td>
                <td className="px-4 py-2.5">
                  <StatusBadge status={c.status} />
                </td>
                <td className="px-4 py-2.5 text-[color:var(--fg-muted)]">
                  {formatRelative(c.updatedAt)}
                </td>
                <td className="px-4 py-2.5 text-[color:var(--fg-muted)]">
                  {drafter?.name ?? "—"}
                </td>
                <td className="px-4 py-2.5 text-right">
                  <Link
                    href={`/cases/${c.id}`}
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex items-center gap-1 text-xs text-brand-600 dark:text-brand-300 hover:underline"
                  >
                    Open
                    <ArrowUpRight className="h-3 w-3" />
                  </Link>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
