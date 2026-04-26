/*
 * NotificationCard — slide-in verifier alert.
 *
 * Slide-in pattern (from translate-x-[120%]) and the dismiss-on-hover X button
 * adapted from alanagoyal/alanagoyal MessagesNotificationBanner (MIT, see
 * THIRD-PARTY-NOTICES.md). Logic and content rewritten for our verifier
 * use case.
 */
"use client";

import { motion, AnimatePresence } from "framer-motion";
import { AlertTriangle } from "lucide-react";
import { cn } from "@/lib/cn";
import type { Claim } from "@/types/pipeline";

interface NotificationCardProps {
  claims: Claim[];
  onDismiss: () => void;
  onView?: () => void;
}

export function NotificationCard({
  claims,
  onDismiss,
  onView,
}: NotificationCardProps) {
  const visible = claims.length > 0;
  const first = claims[0];

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="notif"
          initial={{ x: "120%", opacity: 0 }}
          animate={{
            x: [120, 0, -6, 4, -2, 0].map((v, i) => (i === 0 ? "120%" : v)),
            opacity: 1,
          }}
          exit={{ x: "120%", opacity: 0 }}
          transition={{
            type: "spring",
            stiffness: 220,
            damping: 24,
            mass: 0.8,
          }}
          className="fixed top-12 right-6 z-50 w-[360px] max-w-[calc(100vw-32px)] pointer-events-none"
        >
          <div
            className={cn(
              "group relative pointer-events-auto rounded-2xl",
              "border border-white/15 bg-chrome/90 backdrop-blur-2xl",
              "shadow-[0_8px_24px_rgba(0,0,0,0.5)]",
              "px-4 py-3",
            )}
          >
            {/* Hover dismiss button (top-left, macOS style) */}
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Dismiss"
              className={cn(
                "absolute -left-2 -top-2 w-5 h-5 rounded-full",
                "bg-fg-subtle/90 backdrop-blur border border-white/20",
                "text-fg/70 grid place-items-center text-[12px] leading-none",
                "opacity-0 pointer-events-none",
                "group-hover:opacity-100 group-hover:pointer-events-auto",
                "transition-opacity",
              )}
            >
              ✕
            </button>

            <div className="flex items-start gap-3">
              <div className="shrink-0 w-8 h-8 rounded-full bg-red/20 ring-1 ring-red/40 flex items-center justify-center">
                <AlertTriangle className="w-4 h-4 text-red" strokeWidth={2.5} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[14px] font-semibold text-fg">
                    Letter held
                  </span>
                  <span className="text-[11px] text-fg-subtle shrink-0">
                    now
                  </span>
                </div>
                <p className="text-[13px] text-fg-muted leading-snug mt-0.5">
                  {claims.length === 1
                    ? "1 ungrounded claim. "
                    : `${claims.length} ungrounded claims. `}
                  {first?.reason ?? "No supporting source found."}
                </p>
                {onView && (
                  <button
                    type="button"
                    onClick={onView}
                    className="mt-2 text-[12px] font-medium text-blue hover:underline"
                  >
                    View claim →
                  </button>
                )}
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
