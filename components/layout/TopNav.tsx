"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { ThemeToggle } from "@/components/brand/ThemeToggle";
import { cn } from "@/lib/utils";

const NAV_LINKS = [{ href: "/about", label: "About" }] as const;

const popHover = {
  whileHover: { y: -2, scale: 1.04 },
  whileTap: { y: 0, scale: 0.96 },
  transition: { type: "spring" as const, stiffness: 380, damping: 22 },
};

export function TopNav() {
  const pathname = usePathname();

  return (
    <motion.header
      initial={{ y: -16, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.5, ease: [0.2, 0.65, 0.35, 1] }}
      className="sticky top-0 z-30"
    >
      {/* Thin brand accent strip — gives the bar its own identity */}
      <div className="h-[2px] bg-gradient-to-r from-brand-300 via-brand-500 to-brand-700" />

      <div className="border-b border-[color:var(--border)] bg-[color:var(--bg-surface)]/85 backdrop-blur-md shadow-sm shadow-brand-500/5 dark:shadow-black/30">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3">
          {/* Logo with subtle pop on hover */}
          <motion.div
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            transition={{ type: "spring", stiffness: 400, damping: 24 }}
          >
            <Logo size="md" pulse />
          </motion.div>

          {/* Right cluster — each item a "popping" button */}
          <nav className="flex items-center gap-1.5">
            {NAV_LINKS.map((l) => {
              const active = pathname === l.href;
              return (
                <motion.div key={l.href} {...popHover}>
                  <Link
                    href={l.href}
                    className={cn(
                      "relative inline-flex h-9 items-center px-3 rounded-md text-[13px] font-medium select-none",
                      "border transition-colors",
                      active
                        ? "border-brand-300 dark:border-brand-700 bg-brand-100 dark:bg-brand-800/30 text-brand-700 dark:text-brand-200 shadow-sm shadow-brand-500/15"
                        : "border-transparent text-[color:var(--fg-muted)] hover:text-[color:var(--fg)] hover:bg-[color:var(--bg-muted)] hover:border-[color:var(--border)] hover:shadow-sm",
                    )}
                  >
                    {l.label}
                  </Link>
                </motion.div>
              );
            })}

            {/* Theme toggle gets the same pop treatment */}
            <motion.div {...popHover} className="ml-1">
              <ThemeToggle className="border border-transparent hover:border-[color:var(--border)] hover:shadow-sm" />
            </motion.div>

            {/* Primary CTA — bigger lift, brand shadow when raised */}
            <motion.div
              whileHover={{ y: -3, scale: 1.05 }}
              whileTap={{ y: 0, scale: 0.97 }}
              transition={{ type: "spring", stiffness: 380, damping: 18 }}
              className="ml-1.5"
            >
              <Link
                href="/login"
                className={cn(
                  "group inline-flex h-9 items-center gap-1.5 rounded-md px-3.5 text-[13px] font-semibold",
                  "bg-brand-500 text-white",
                  "shadow-md shadow-brand-500/25 hover:shadow-lg hover:shadow-brand-500/40",
                  "transition-shadow duration-200",
                )}
              >
                Log in
                <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
              </Link>
            </motion.div>
          </nav>
        </div>
      </div>
    </motion.header>
  );
}
