"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Send } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { StatusBadge } from "@/components/brand/StatusBadge";
import { InsuranceLogo } from "@/components/brand/InsuranceLogo";
import { currentUser, store } from "@/lib/store";
import { canViewPatientProfile } from "@/lib/permissions";
import type { Case, Note, PatientUser, User } from "@/lib/types";
import { formatDate, formatRelative, nowIso } from "@/lib/utils";

export default function PatientProfilePage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = params.id;
  const [user, setUser] = useState<User | null>(null);
  const [patient, setPatient] = useState<PatientUser | null>(null);
  const [cases, setCases] = useState<Case[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [draft, setDraft] = useState("");
  const [bump, setBump] = useState(0);

  useEffect(() => {
    const u = currentUser();
    if (!u) {
      router.replace("/login");
      return;
    }
    const access = canViewPatientProfile(u);
    if (!access.allowed) {
      router.replace("/dashboard");
      return;
    }
    const p = store.users.get(id);
    if (!p || p.role !== "patient") {
      router.replace("/forbidden");
      return;
    }
    setUser(u);
    setPatient(p);
    setCases(
      store.cases.list().filter((c) => c.patientId === id).sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1)),
    );
    setNotes(
      store.notes.list().filter((n) => n.patientId === id).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)),
    );
  }, [id, router, bump]);

  function handleAddNote(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !patient || !draft.trim()) return;
    store.notes.create({
      patientId: patient.id,
      authorId: user.id,
      authorName: user.name,
      text: draft.trim(),
      createdAt: nowIso(),
    });
    setDraft("");
    setBump((b) => b + 1);
  }

  if (!user || !patient) return null;

  return (
    <div className="px-8 py-6 space-y-6">
      <div className="text-xs text-[color:var(--fg-muted)]">
        <Link href="/dashboard" className="hover:underline">Dashboard</Link>{" "}
        / Patient profile
      </div>

      {/* Header */}
      <div className="flex items-start gap-5 pb-6 border-b border-[color:var(--border)]">
        <Avatar className="h-20 w-20">
          <AvatarImage src={patient.avatarUrl} alt={patient.name} />
          <AvatarFallback>{patient.name.slice(0, 2)}</AvatarFallback>
        </Avatar>
        <div className="flex-1 min-w-0">
          <h1 className="font-serif text-2xl tracking-tight">{patient.name}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-[color:var(--fg-muted)]">
            <span>DOB {formatDate(patient.dob)}</span>
            <span>·</span>
            <span>{patient.phone || "no phone on file"}</span>
            <span>·</span>
            <span>{patient.email}</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <InsuranceLogo provider={patient.insurance} size="lg" />
          <div className="text-[11px] text-[color:var(--fg-muted)]">
            <div className="uppercase tracking-wider text-[10px] text-[color:var(--fg-subtle)]">
              Member ID
            </div>
            <div className="text-[color:var(--fg)] font-medium">{patient.memberId}</div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Key clinical details */}
        <Card className="lg:col-span-2">
          <CardContent className="space-y-4">
            <div>
              <div className="text-xs uppercase tracking-wider text-[color:var(--fg-subtle)]">
                Primary diagnosis
              </div>
              <div className="mt-1 text-sm font-medium">{patient.primaryDiagnosis}</div>
            </div>
            <div>
              <div className="text-xs uppercase tracking-wider text-[color:var(--fg-subtle)]">
                Clinical history
              </div>
              <p className="mt-1 text-sm leading-relaxed text-[color:var(--fg-muted)]">
                {patient.history}
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Cases for this patient */}
        <Card>
          <CardContent>
            <div className="text-xs uppercase tracking-wider text-[color:var(--fg-subtle)] mb-3">
              Cases
            </div>
            {cases.length === 0 ? (
              <div className="text-sm text-[color:var(--fg-muted)]">
                No cases for this patient.
              </div>
            ) : (
              <ul className="divide-y divide-[color:var(--border)] -my-2">
                {cases.map((c) => (
                  <li key={c.id} className="py-2.5">
                    <Link
                      href={`/cases/${c.id}`}
                      className="block hover:bg-[color:var(--bg-muted)] rounded-md -mx-2 px-2 py-1.5 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="text-sm truncate">{c.treatment}</div>
                        <StatusBadge status={c.status} />
                      </div>
                      <div className="text-[11px] text-[color:var(--fg-muted)] mt-0.5">
                        {c.diagnosis} · {formatRelative(c.updatedAt)}
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        {/* Notes */}
        <Card className="lg:col-span-3">
          <CardContent className="space-y-3">
            <div className="text-xs uppercase tracking-wider text-[color:var(--fg-subtle)]">
              Internal notes
            </div>
            <form onSubmit={handleAddNote} className="space-y-2">
              <Textarea
                rows={3}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Add an internal note about this patient…"
              />
              <div className="flex justify-end">
                <Button type="submit" size="sm" disabled={!draft.trim()}>
                  <Send className="h-3 w-3" /> Add note
                </Button>
              </div>
            </form>

            {notes.length > 0 && (
              <ul className="mt-4 space-y-3 border-t border-[color:var(--border)] pt-3">
                {notes.map((n) => (
                  <li key={n.id} className="text-sm">
                    <div className="text-[color:var(--fg)] whitespace-pre-wrap">
                      {n.text}
                    </div>
                    <div className="mt-1 text-[11px] text-[color:var(--fg-subtle)]">
                      {n.authorName} · {formatRelative(n.createdAt)}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
