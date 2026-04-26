"use client";

// ──────────────────────────────────────────────────────────────────
// PopWidget — wrapper that lifts a card on hover and brings it above
// its overlapping siblings. Used by the case-detail "stacked widgets"
// layout. The visual styling (border/bg/padding) lives on the inner
// content so each widget can choose its own framing.
// ──────────────────────────────────────────────────────────────────

import type { ReactNode } from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

export interface PopWidgetProps {
  children: ReactNode;
  className?: string;
  /** Tailwind z-index utility. Higher = on top of siblings at rest. */
  zClass?: string;
  /** Pixels to lift on hover. */
  lift?: number;
  /** Hover scale (subtle — 1.01 to 1.03 reads best for big widgets). */
  scale?: number;
}

export function PopWidget({
  children,
  className,
  zClass = "z-10",
  lift = 8,
  scale = 1.02,
}: PopWidgetProps) {
  return (
    <motion.div
      whileHover={{ y: -lift, scale }}
      whileTap={{ scale: scale - 0.01 }}
      transition={{ type: "spring", stiffness: 290, damping: 22, mass: 0.9 }}
      className={cn(
        "relative transition-[z-index] duration-0",
        // hover:!z-50 wins over the per-widget z so the hovered one pops
        // above every neighbour reliably.
        "hover:!z-50",
        zClass,
        className,
      )}
    >
      {children}
    </motion.div>
  );
}
