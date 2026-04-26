"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Stethoscope,
  ClipboardList,
  HeartPulse,
  ArrowRight,
  type LucideIcon,
} from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { attemptLogin, store } from "@/lib/store";
import {
  seedIfEmpty,
  SEED_DEMO_PASSWORD,
  SEED_DOCTOR_EMAIL,
} from "@/lib/seed-data";
import type { Role } from "@/lib/types";
import { cn } from "@/lib/utils";

interface RoleTile {
  role: Role;
  title: string;
  short: string;
  subtitle: string;
  icon: LucideIcon;
}

const ROLE_TILES: RoleTile[] = [
  {
    role: "patient",
    title: "I'm a Patient",
    short: "Patient",
    subtitle: "See the status of your appeal",
    icon: HeartPulse,
  },
  {
    role: "doctor",
    title: "I'm a Doctor",
    short: "Doctor",
    subtitle: "Manage your hospital's queue",
    icon: Stethoscope,
  },
  {
    role: "assistant",
    title: "I'm a Medical Assistant",
    short: "Assistant",
    subtitle: "Draft and route appeals",
    icon: ClipboardList,
  },
];

// Snappy spring used everywhere — direct, not floaty.
const snap = { type: "spring" as const, stiffness: 380, damping: 26 };

function LoginInner() {
  const router = useRouter();
  const params = useSearchParams();
  const initialRole = (params.get("role") as Role) || null;
  const [role, setRole] = useState<Role | null>(initialRole);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState<{
    kind: "no_user" | "bad_password";
    email?: string;
  } | null>(null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    seedIfEmpty();
    const r = attemptLogin(email.trim(), password);
    if (!r.ok) {
      setErr({ kind: r.reason, email: email.trim() });
      return;
    }
    store.session.set({ userId: r.user.id, role: r.user.role });
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <main className="relative min-h-[calc(100dvh-59px)] flex items-center justify-center px-6 py-12">
      {/* Brand-flash backdrop on entry — held longer so it visually picks up
          the green flood from the landing-page burst. */}
      <motion.div
        aria-hidden
        initial={{ opacity: 0.7 }}
        animate={{ opacity: 0 }}
        transition={{ duration: 1.4, ease: [0.22, 0.58, 0.32, 1] }}
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          background:
            "radial-gradient(ellipse at center, var(--color-brand-300) 0%, var(--color-brand-200) 35%, transparent 75%)",
        }}
      />

      {/* The login card — emerges through the green flood with a softer spring. */}
      <motion.div
        initial={{ opacity: 0, scale: 0.84, y: 28, filter: "blur(10px)" }}
        animate={{ opacity: 1, scale: 1, y: 0, filter: "blur(0px)" }}
        transition={{
          type: "spring",
          stiffness: 140,
          damping: 22,
          mass: 0.9,
          delay: 0.1,
        }}
        className="w-full max-w-md"
      >
        <Card className="overflow-hidden shadow-xl shadow-brand-500/10 dark:shadow-black/40 border-brand-200/60 dark:border-brand-800/40">
          <CardContent className="p-8 space-y-6">
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...snap, delay: 0.15 }}
              className="text-center space-y-1"
            >
              <Logo size="lg" pulse href={null} />
              <p className="text-sm text-[color:var(--fg-muted)]">
                Welcome back. Pick your role to continue.
              </p>
            </motion.div>

            {/* Role tiles — motion widgets that pop on hover */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...snap, delay: 0.22 }}
              className="grid grid-cols-3 gap-2"
            >
              {ROLE_TILES.map((t) => {
                const active = role === t.role;
                return (
                  <motion.button
                    key={t.role}
                    type="button"
                    onClick={() => setRole(t.role)}
                    whileHover={{ y: -5, scale: 1.06 }}
                    whileTap={{ y: 0, scale: 0.96 }}
                    animate={
                      active
                        ? { y: -3, scale: 1.04 }
                        : { y: 0, scale: 1 }
                    }
                    transition={{ type: "spring", stiffness: 420, damping: 22 }}
                    className={cn(
                      "group relative flex flex-col items-center gap-1.5 rounded-lg border p-3 text-center select-none",
                      "transition-[border-color,background-color,box-shadow] duration-200",
                      active
                        ? "border-brand-500 bg-brand-100 text-brand-700 dark:bg-brand-800/40 dark:text-brand-200 shadow-md shadow-brand-500/30"
                        : "border-[color:var(--border)] bg-[color:var(--bg-surface)] hover:border-brand-300 hover:bg-brand-50/60 dark:hover:bg-brand-800/20 hover:shadow-md hover:shadow-brand-500/15",
                    )}
                  >
                    <div
                      className={cn(
                        "h-9 w-9 rounded-full grid place-items-center transition-colors",
                        active
                          ? "bg-brand-500 text-white"
                          : "bg-[color:var(--bg-muted)] text-[color:var(--fg-muted)] group-hover:bg-brand-100 group-hover:text-brand-700 dark:group-hover:bg-brand-800/50 dark:group-hover:text-brand-200",
                      )}
                    >
                      <t.icon className="h-4 w-4" strokeWidth={2.25} />
                    </div>
                    <span className="text-[11px] font-semibold leading-tight">
                      {t.short}
                    </span>

                    {/* Active indicator dot */}
                    <motion.span
                      aria-hidden
                      className="pointer-events-none absolute -top-1 right-1 h-2 w-2 rounded-full bg-brand-500"
                      initial={false}
                      animate={
                        active
                          ? { scale: 1, opacity: 1 }
                          : { scale: 0, opacity: 0 }
                      }
                      transition={{ type: "spring", stiffness: 500, damping: 22 }}
                    />
                  </motion.button>
                );
              })}
            </motion.div>

            {/* Form — appears with snappy height + opacity transition */}
            <AnimatePresence initial={false} mode="wait">
              {role && (
                <motion.form
                  key="login-form"
                  initial={{ opacity: 0, y: -6, height: 0 }}
                  animate={{ opacity: 1, y: 0, height: "auto" }}
                  exit={{ opacity: 0, y: -6, height: 0 }}
                  transition={{ duration: 0.25, ease: [0.2, 0.65, 0.35, 1] }}
                  className="space-y-3 overflow-hidden"
                  onSubmit={handleSubmit}
                >
                  <div className="space-y-1.5">
                    <Label htmlFor="email">Email</Label>
                    <Input
                      id="email"
                      type="email"
                      placeholder="you@hospital.example"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      autoComplete="email"
                      required
                      autoFocus
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="password">Password</Label>
                    <Input
                      id="password"
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete="current-password"
                      required
                    />
                  </div>

                  {err?.kind === "no_user" && (
                    <motion.div
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="text-xs text-red-500"
                    >
                      No account with that email.{" "}
                      <Link
                        href={`/signup?role=${role}&email=${encodeURIComponent(err.email ?? "")}`}
                        className="underline hover:text-red-600"
                      >
                        Create an account
                      </Link>
                    </motion.div>
                  )}
                  {err?.kind === "bad_password" && (
                    <motion.div
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="text-xs text-red-500"
                    >
                      Incorrect password.
                    </motion.div>
                  )}

                  <motion.div
                    whileHover={{ y: -2, scale: 1.02 }}
                    whileTap={{ y: 0, scale: 0.98 }}
                    transition={{ type: "spring", stiffness: 380, damping: 22 }}
                  >
                    <Button type="submit" className="w-full shadow-md shadow-brand-500/25 hover:shadow-lg hover:shadow-brand-500/40" size="lg">
                      Sign in
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </motion.div>
                </motion.form>
              )}
            </AnimatePresence>

            <div className="text-center text-xs text-[color:var(--fg-muted)]">
              No account?{" "}
              <Link
                href={role ? `/signup?role=${role}` : "/signup"}
                className="text-brand-600 dark:text-brand-300 hover:underline"
              >
                Sign up
              </Link>
            </div>

            <div className="rounded-md border border-dashed border-[color:var(--border)] p-3 text-[11px] text-[color:var(--fg-muted)] leading-relaxed">
              <span className="font-semibold uppercase tracking-wider">
                Demo
              </span>
              <br />
              Try{" "}
              <code className="rounded bg-[color:var(--bg-muted)] px-1 py-0.5">
                {SEED_DOCTOR_EMAIL}
              </code>{" "}
              with password{" "}
              <code className="rounded bg-[color:var(--bg-muted)] px-1 py-0.5">
                {SEED_DEMO_PASSWORD}
              </code>
              . All seeded users share that password.
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginInner />
    </Suspense>
  );
}
