import Link from "next/link";
import { PenLogo } from "@/components/brand/PenLogo";
import { cn } from "@/lib/utils";

export interface LogoProps {
  size?: "sm" | "md" | "lg" | "hero";
  href?: string | null;
  /** Animate the pen — pulsing tip + gentle float. Default off. */
  pulse?: boolean;
  /**
   * Apply the gradient brand-fill to the wordmark text. Heroic and used on
   * the landing only — would feel heavy in nav/sidebar contexts.
   */
  gradient?: boolean;
  className?: string;
}

const wordmarkClasses = {
  // Display face (Fraunces) for heavier weight + serif personality.
  // Tighter tracking at large sizes so the wordmark feels carved.
  sm: "text-base font-bold tracking-tight",
  md: "text-lg font-bold tracking-tight",
  lg: "text-2xl font-extrabold tracking-tight",
  hero: "text-6xl md:text-8xl font-black tracking-tighter leading-none",
};

const penSize = {
  sm: "sm",
  md: "md",
  lg: "lg",
  hero: "hero",
} as const;

export function Logo({
  size = "md",
  href = "/",
  pulse = false,
  gradient = false,
  className,
}: LogoProps) {
  const inner = (
    <span
      className={cn(
        "inline-flex items-center gap-2 font-[family-name:var(--font-display)]",
        wordmarkClasses[size],
        className,
      )}
    >
      <PenLogo size={penSize[size]} animate={pulse} />
      <span
        className={cn(
          gradient && "greenlight-wordmark-hero",
        )}
      >
        Greenlight
      </span>
    </span>
  );

  if (!href) return inner;

  return (
    <Link href={href} className="inline-flex">
      {inner}
    </Link>
  );
}
