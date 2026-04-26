"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Upload } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { findUserByEmail, store } from "@/lib/store";
import { seedIfEmpty } from "@/lib/seed-data";
import type {
  AssistantUser,
  DoctorUser,
  InsuranceProvider,
  PatientUser,
  Role,
  User,
} from "@/lib/types";
import { nowIso } from "@/lib/utils";

const INSURANCE_OPTIONS: InsuranceProvider[] = [
  "Aetna",
  "Aetna Better Health",
  "BCBS",
  "Cigna",
  "UnitedHealthcare",
  "Humana",
  "Kaiser",
  "Medicare",
  "Medicare Advantage",
];

const SPECIALTIES = [
  "Endocrinology",
  "Oncology",
  "Cardiology",
  "Neurology",
  "Rheumatology",
  "Pulmonology",
  "Internal Medicine",
  "Family Medicine",
  "Other",
];

function uid(prefix: string) {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

function fallbackAvatar(name: string) {
  // Use a deterministic pravatar id per name hash.
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return `https://i.pravatar.cc/150?img=${(h % 70) + 1}`;
}

function SignupInner() {
  const params = useSearchParams();
  const router = useRouter();
  const role = (params.get("role") as Role) || "patient";
  const presetEmail = params.get("email") ?? "";

  const [avatarDataUrl, setAvatarDataUrl] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState(presetEmail);
  const [password, setPassword] = useState("");
  const [submitErr, setSubmitErr] = useState<string | null>(null);

  // Patient-only
  const [dob, setDob] = useState("");
  const [phone, setPhone] = useState("");
  const [insurance, setInsurance] = useState<InsuranceProvider>("Aetna");
  const [memberId, setMemberId] = useState("");
  const [primaryDiagnosis, setPrimaryDiagnosis] = useState("");
  const [history, setHistory] = useState("");

  // Doctor-only
  const [npi, setNpi] = useState("");
  const [specialty, setSpecialty] = useState("Internal Medicine");

  // Assistant-only
  const [supervisingDoctorName, setSupervisingDoctorName] = useState("");

  // Doctor + Assistant
  const [hospital, setHospital] = useState("");

  function onAvatarPick(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      setAvatarDataUrl(typeof reader.result === "string" ? reader.result : null);
    };
    reader.readAsDataURL(f);
  }

  function ensureHospitalId(name: string): string {
    const trimmed = name.trim();
    if (!trimmed) return "hosp-misc";
    const existing = store.hospitals
      .list()
      .find((h) => h.name.toLowerCase() === trimmed.toLowerCase());
    if (existing) return existing.id;
    const id = uid("hosp");
    store.hospitals.create({ id, name: trimmed });
    return id;
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitErr(null);
    seedIfEmpty();

    if (findUserByEmail(email.trim())) {
      setSubmitErr("An account with that email already exists. Try logging in.");
      return;
    }

    const id =
      role === "patient" ? uid("pat") : role === "doctor" ? uid("doc") : uid("asst");
    const avatarUrl = avatarDataUrl ?? fallbackAvatar(name || email);
    const base = {
      id,
      email: email.trim(),
      passwordPlaintext: password,
      name: name.trim(),
      avatarUrl,
      createdAt: nowIso(),
    };

    let user: User;
    if (role === "patient") {
      const hospitalId = ensureHospitalId("UCLA Health"); // patient's care location — best-effort default
      const u: PatientUser = {
        ...base,
        role: "patient",
        dob,
        phone,
        insurance,
        memberId,
        primaryDiagnosis,
        history,
        hospitalId,
      };
      user = u;
    } else if (role === "doctor") {
      const hospitalId = ensureHospitalId(hospital);
      const u: DoctorUser = {
        ...base,
        role: "doctor",
        npi,
        specialty,
        hospitalId,
      };
      user = u;
    } else {
      const hospitalId = ensureHospitalId(hospital);
      const u: AssistantUser = {
        ...base,
        role: "assistant",
        hospitalId,
        supervisingDoctorName,
      };
      user = u;
    }

    store.users.create(user as Omit<User, "id"> & { id: string });
    store.session.set({ userId: id, role });
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <main className="min-h-[calc(100dvh-57px)] flex items-center justify-center px-6 py-12">
      <Card className="w-full max-w-xl">
        <CardContent className="p-8 space-y-5">
          <div className="text-center space-y-1">
            <Logo size="lg" href={null} />
            <p className="text-sm text-[color:var(--fg-muted)]">
              Create your{" "}
              <span className="font-medium text-[color:var(--fg)]">{role}</span>{" "}
              account.
            </p>
            <div className="text-xs">
              <Link
                href="/signup?role=patient"
                className={role === "patient" ? "text-brand-600 dark:text-brand-300" : "text-[color:var(--fg-muted)] hover:underline"}
              >
                Patient
              </Link>
              {" · "}
              <Link
                href="/signup?role=doctor"
                className={role === "doctor" ? "text-brand-600 dark:text-brand-300" : "text-[color:var(--fg-muted)] hover:underline"}
              >
                Doctor
              </Link>
              {" · "}
              <Link
                href="/signup?role=assistant"
                className={role === "assistant" ? "text-brand-600 dark:text-brand-300" : "text-[color:var(--fg-muted)] hover:underline"}
              >
                Medical assistant
              </Link>
            </div>
          </div>

          <form className="space-y-4" onSubmit={handleSubmit}>
            {/* Avatar */}
            <div className="flex items-center gap-4">
              <div className="h-16 w-16 rounded-full overflow-hidden bg-[color:var(--bg-muted)] border border-[color:var(--border)] flex items-center justify-center">
                {avatarDataUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={avatarDataUrl} alt="" className="h-full w-full object-cover" />
                ) : (
                  <Upload className="h-5 w-5 text-[color:var(--fg-subtle)]" />
                )}
              </div>
              <label className="inline-flex h-8 items-center px-3 rounded-md text-[13px] font-medium border border-[color:var(--border)] cursor-pointer hover:bg-[color:var(--bg-muted)]">
                Upload picture
                <input type="file" accept="image/*" className="hidden" onChange={onAvatarPick} />
              </label>
            </div>

            {/* Common */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="name">Full name</Label>
                <Input id="name" value={name} onChange={(e) => setName(e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="password">Password</Label>
                <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={4} />
              </div>
            </div>

            {/* Patient fields */}
            {role === "patient" && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="dob">Date of birth</Label>
                    <Input id="dob" type="date" value={dob} onChange={(e) => setDob(e.target.value)} required />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="phone">Phone</Label>
                    <Input id="phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="(555) 555-5555" />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="insurance">Insurance provider</Label>
                    <Select id="insurance" value={insurance} onChange={(e) => setInsurance(e.target.value as InsuranceProvider)}>
                      {INSURANCE_OPTIONS.map((p) => (
                        <option key={p} value={p}>{p}</option>
                      ))}
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="memberId">Member ID</Label>
                    <Input id="memberId" value={memberId} onChange={(e) => setMemberId(e.target.value)} />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="dx">Primary diagnosis</Label>
                  <Input id="dx" value={primaryDiagnosis} onChange={(e) => setPrimaryDiagnosis(e.target.value)} placeholder="e.g., Type 2 diabetes mellitus" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="history">Brief medical history</Label>
                  <textarea
                    id="history"
                    value={history}
                    onChange={(e) => setHistory(e.target.value)}
                    rows={3}
                    className="flex w-full rounded-md border border-[color:var(--border)] bg-[color:var(--bg-surface)] px-3 py-2 text-sm focus:border-brand-400 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
                  />
                </div>
              </>
            )}

            {/* Doctor fields */}
            {role === "doctor" && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="npi">NPI number</Label>
                    <Input id="npi" value={npi} onChange={(e) => setNpi(e.target.value)} placeholder="10 digits" maxLength={10} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="specialty">Specialty</Label>
                    <Select id="specialty" value={specialty} onChange={(e) => setSpecialty(e.target.value)}>
                      {SPECIALTIES.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </Select>
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="hospital">Hospital / clinic</Label>
                    <Input id="hospital" value={hospital} onChange={(e) => setHospital(e.target.value)} placeholder="e.g., UCLA Health" required />
                  </div>
                </div>
              </>
            )}

            {/* Assistant fields */}
            {role === "assistant" && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="hospital">Hospital / clinic</Label>
                    <Input id="hospital" value={hospital} onChange={(e) => setHospital(e.target.value)} placeholder="e.g., UCLA Health" required />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="supdoc">Supervising doctor</Label>
                    <Input id="supdoc" value={supervisingDoctorName} onChange={(e) => setSupervisingDoctorName(e.target.value)} placeholder="Dr. Last Name" />
                  </div>
                </div>
              </>
            )}

            {submitErr && (
              <div className="text-xs text-red-500">{submitErr}</div>
            )}

            <Button type="submit" size="lg" className="w-full">
              Create account
              <ArrowRight className="h-4 w-4" />
            </Button>

            <div className="text-center text-xs text-[color:var(--fg-muted)]">
              Already have an account?{" "}
              <Link href={`/login?role=${role}`} className="text-brand-600 dark:text-brand-300 hover:underline">
                Log in
              </Link>
            </div>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}

export default function SignupPage() {
  return (
    <Suspense fallback={null}>
      <SignupInner />
    </Suspense>
  );
}
