"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  Clock4,
  HeartPulse,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const SLOGAN = "Your appeal, written and verified.";

interface StatWidget {
  icon: LucideIcon;
  value: string;
  unit: string;
  label: string;
  tone: "amber" | "red" | "brand";
}

const STATS: StatWidget[] = [
  {
    icon: Clock4,
    value: "16",
    unit: "hrs / week",
    label: "lost per doctor on prior auth paperwork",
    tone: "amber",
  },
  {
    icon: HeartPulse,
    value: "33",
    unit: "%",
    label: "of physicians report patient harm from PA delays",
    tone: "red",
  },
  {
    icon: Sparkles,
    value: "1",
    unit: "platform",
    label: "to give doctors their afternoons back",
    tone: "brand",
  },
];

// ──────────────────────────────────────────────────────────────────
// Animation variants
// ──────────────────────────────────────────────────────────────────

const heroContainer = {
  hidden: {},
  show: {
    transition: { staggerChildren: 0.12, delayChildren: 0.05 },
  },
};

const fadeUp = {
  hidden: { opacity: 0, y: 14 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.6, ease: [0.2, 0.65, 0.35, 1] as const },
  },
};

const statContainer = {
  hidden: {},
  show: {
    transition: { staggerChildren: 0.1, delayChildren: 0.4 },
  },
};

const statRise = {
  hidden: { opacity: 0, y: 18, scale: 0.97 },
  show: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.55, ease: [0.2, 0.65, 0.35, 1] as const },
  },
};

// ──────────────────────────────────────────────────────────────────
// Stat widget — the interactive ones
// ──────────────────────────────────────────────────────────────────

function StatCard({ s }: { s: StatWidget }) {
  const toneRing = {
    amber: "group-hover:border-amber-400 group-hover:shadow-amber-500/10",
    red: "group-hover:border-red-400 group-hover:shadow-red-500/10",
    brand: "group-hover:border-brand-400 group-hover:shadow-brand-500/15",
  }[s.tone];

  const toneIconBg = {
    amber:
      "bg-amber-100 text-amber-600 dark:bg-amber-900/30 dark:text-amber-300 group-hover:bg-amber-200 dark:group-hover:bg-amber-900/50",
    red: "bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-300 group-hover:bg-red-200 dark:group-hover:bg-red-900/50",
    brand:
      "bg-brand-100 text-brand-600 dark:bg-brand-800/40 dark:text-brand-300 group-hover:bg-brand-200 dark:group-hover:bg-brand-800/60",
  }[s.tone];

  const toneValue = {
    amber: "text-amber-600 dark:text-amber-300",
    red: "text-red-600 dark:text-red-300",
    brand: "text-brand-600 dark:text-brand-300",
  }[s.tone];

  return (
    <motion.div
      variants={statRise}
      whileHover={{ y: -6, scale: 1.03 }}
      transition={{ type: "spring", stiffness: 320, damping: 22 }}
      className={cn(
        "group relative cursor-default rounded-xl border border-[color:var(--border)] bg-[color:var(--bg-surface)] p-5 text-left",
        "transition-[border-color,box-shadow,background-color] duration-300",
        "shadow-sm hover:shadow-xl",
        toneRing,
      )}
    >
      <div
        className={cn(
          "mb-3 inline-flex h-9 w-9 items-center justify-center rounded-lg transition-transform duration-300 group-hover:rotate-[-6deg] group-hover:scale-110",
          toneIconBg,
        )}
      >
        <s.icon className="h-4 w-4" strokeWidth={2.25} />
      </div>

      <div className="flex items-baseline gap-1.5">
        <span
          className={cn(
            "font-[family-name:var(--font-display)] font-black leading-none tracking-tight text-4xl md:text-5xl tabular-nums",
            toneValue,
          )}
        >
          {s.value}
        </span>
        <span className="text-xs font-medium uppercase tracking-wider text-[color:var(--fg-muted)]">
          {s.unit}
        </span>
      </div>

      <p className="mt-2 text-xs leading-relaxed text-[color:var(--fg-muted)]">
        {s.label}
      </p>

      {/* Subtle corner accent that lights up on hover */}
      <div
        aria-hidden
        className={cn(
          "pointer-events-none absolute inset-x-0 bottom-0 h-px scale-x-0 origin-left transition-transform duration-300 group-hover:scale-x-100",
          s.tone === "brand" && "bg-brand-500",
          s.tone === "amber" && "bg-amber-500",
          s.tone === "red" && "bg-red-500",
        )}
      />
    </motion.div>
  );
}

// ──────────────────────────────────────────────────────────────────
// Page
// ──────────────────────────────────────────────────────────────────

export default function LandingPage() {
  const router = useRouter();
  const [burst, setBurst] = useState<{ x: number; y: number } | null>(null);

  const handleLoginClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    setBurst({
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    });
    // Navigate after the green flood has nearly filled the viewport so
    // the login page's own pop-in continues the moment without a hard cut.
    setTimeout(() => router.push("/login"), 750);
  };

  return (
    <main className="relative">
      {/* Burst overlay — green expansion from the click point. */}
      <AnimatePresence>
        {burst && (
          <motion.div
            key="burst"
            aria-hidden
            initial={{ scale: 0, opacity: 0.85 }}
            animate={{ scale: 14, opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.25, ease: [0.22, 0.58, 0.32, 1] }}
            className="pointer-events-none fixed z-[60] h-40 w-40 -translate-x-1/2 -translate-y-1/2 rounded-full bg-radial-[ellipse_at_center,_var(--color-brand-500),_var(--color-brand-700)]"
            style={{
              left: burst.x,
              top: burst.y,
              background:
                "radial-gradient(circle at center, var(--color-brand-400) 0%, var(--color-brand-500) 45%, var(--color-brand-700) 100%)",
              boxShadow:
                "0 0 80px 20px var(--color-brand-500), 0 0 200px 80px var(--color-brand-400)",
            }}
          />
        )}
      </AnimatePresence>

      {/* Hero */}
      <section className="relative isolate overflow-hidden">
        {/* Animated gradient backdrop */}
        <div
          aria-hidden
          className="hero-drift absolute inset-0 -z-10 bg-gradient-to-b from-brand-50 via-brand-50/60 to-transparent dark:from-brand-800/20 dark:via-brand-900/30 dark:to-transparent"
        />
        {/* Subtle radial vignette to spotlight the hero */}
        <div
          aria-hidden
          className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,rgba(58,157,58,0.08),transparent_60%)] dark:bg-[radial-gradient(ellipse_at_top,rgba(58,157,58,0.18),transparent_60%)]"
        />

        <motion.div
          initial="hidden"
          animate="show"
          variants={heroContainer}
          className="mx-auto max-w-6xl px-6 pt-20 pb-24 md:pt-28 md:pb-32 text-center"
        >
          {/* Wordmark */}
          <motion.div variants={fadeUp} className="inline-block">
            <Logo size="hero" pulse gradient href={null} />
          </motion.div>

          {/* Slogan */}
          <motion.p
            variants={fadeUp}
            className="mt-6 mx-auto max-w-2xl font-serif text-xl md:text-2xl text-[color:var(--fg-muted)] leading-snug"
          >
            {SLOGAN}
          </motion.p>

          {/* Description */}
          <motion.p
            variants={fadeUp}
            className="mt-4 mx-auto max-w-2xl text-sm md:text-base text-[color:var(--fg-muted)]"
          >
            Greenlight is a multi-agent platform that turns denied prior
            authorizations into cited, ready-to-send appeal letters — so
            doctors can spend their afternoons on patients, not paperwork.
          </motion.p>

          {/* CTA buttons */}
          <motion.div
            variants={fadeUp}
            className="mt-10 flex items-center justify-center gap-3"
          >
            <motion.div
              whileHover={{ y: -3, scale: 1.05 }}
              whileTap={{ y: 0, scale: 0.96 }}
              transition={{ type: "spring", stiffness: 380, damping: 20 }}
            >
              <Button
                asChild
                size="lg"
                className="shadow-md shadow-brand-500/25 hover:shadow-xl hover:shadow-brand-500/40"
              >
                <Link href="/login" onClick={handleLoginClick}>
                  Log in
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </Link>
              </Button>
            </motion.div>
            <motion.div
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.97 }}
              transition={{ type: "spring", stiffness: 400, damping: 20 }}
            >
              <Button asChild variant="ghost" size="lg">
                <Link href="#about">Learn more</Link>
              </Button>
            </motion.div>
          </motion.div>

          {/* Stat widgets */}
          <motion.div
            variants={statContainer}
            className="mt-16 mx-auto max-w-4xl"
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {STATS.map((s) => (
                <StatCard key={s.label} s={s} />
              ))}
            </div>
            <p className="mt-4 text-[10px] uppercase tracking-wider text-[color:var(--fg-subtle)]">
              Source: AMA 2024 Prior Authorization Survey
            </p>
          </motion.div>
        </motion.div>
      </section>

      {/* About teaser */}
      <section
        id="about"
        className="border-t border-[color:var(--border)] bg-[color:var(--bg-muted)]"
      >
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.7, ease: [0.2, 0.65, 0.35, 1] }}
          className="mx-auto max-w-6xl px-6 py-20"
        >
          <div className="max-w-2xl">
            <div className="text-xs uppercase tracking-wider text-brand-600 dark:text-brand-300">
              How it works
            </div>
            <h2 className="mt-2 font-[family-name:var(--font-display)] text-3xl md:text-4xl font-extrabold tracking-tight">
              Five specialist agents. One verifier. Every claim cited.
            </h2>
            <p className="mt-4 text-[color:var(--fg-muted)]">
              Drop in the chart and the denial. Greenlight reads the payer's
              coverage policy, maps chart evidence to each criterion, retrieves
              supporting literature, drafts the appeal, and verifies every
              factual claim against its source. If a single claim can't be
              grounded, the letter doesn't ship — it surfaces the gap to a
              human.
            </p>
            <div className="mt-6">
              <motion.div
                whileHover={{ scale: 1.04 }}
                whileTap={{ scale: 0.97 }}
                transition={{ type: "spring", stiffness: 400, damping: 20 }}
                className="inline-block"
              >
                <Button asChild variant="secondary">
                  <Link href="/about">Read the full story</Link>
                </Button>
              </motion.div>
            </div>
          </div>
        </motion.div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[color:var(--border)]">
        <div className="mx-auto max-w-6xl px-6 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[color:var(--fg-muted)]">
          <div className="flex items-center gap-3 flex-wrap">
            <Logo size="sm" href={null} />
            <span className="opacity-50">·</span>
            <span>Built at LA Hacks 2026 · Catalyst for Care</span>
            <span className="opacity-50">·</span>
            <span className="opacity-80">
              Rishabh Chhabra, Aafreen Nazimuddin, Ainesh Basu — UIUC
            </span>
          </div>
          <div className="flex items-center gap-4">
            <Link href="/about" className="hover:text-[color:var(--fg)]">
              About
            </Link>
            <Link href="/login" className="hover:text-[color:var(--fg)]">
              Log in
            </Link>
          </div>
        </div>
      </footer>
    </main>
  );
}
