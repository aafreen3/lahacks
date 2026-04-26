// ──────────────────────────────────────────────────────────────────
// PenLogo — diagonal ballpoint pen with a green-illuminated tip.
//
// The "go" dot is the pen ball. The halo behind it pulses; the body
// gently floats. Sized through the `size` prop so it scales cleanly
// from the sidebar (16px) up to the hero (96px+).
// ──────────────────────────────────────────────────────────────────
import { cn } from "@/lib/utils";

const SIZES = {
  sm: 18,
  md: 26,
  lg: 38,
  hero: 96,
} as const;

export interface PenLogoProps {
  size?: keyof typeof SIZES;
  /** Animate the float + glow. Default true; the sidebar usage turns it off. */
  animate?: boolean;
  className?: string;
}

export function PenLogo({
  size = "md",
  animate = true,
  className,
}: PenLogoProps) {
  const px = SIZES[size];
  const reactKey = animate ? "anim" : "still";

  return (
    <svg
      key={reactKey}
      width={px}
      height={px}
      viewBox="0 0 100 100"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Greenlight pen logo"
      className={cn("shrink-0", animate && "pen-float", className)}
    >
      <defs>
        {/* Soft halo around the ball — the "illuminated" part. */}
        <filter id="gl-glow" x="-100%" y="-100%" width="300%" height="300%">
          <feGaussianBlur stdDeviation="3.5" />
        </filter>
        {/* Pen barrel — gradient gives it a 3D round feel. */}
        <linearGradient id="gl-barrel" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#0f172a" />
          <stop offset="35%" stopColor="#334155" />
          <stop offset="60%" stopColor="#475569" />
          <stop offset="100%" stopColor="#1e293b" />
        </linearGradient>
        {/* Tip cone — silvery with a subtle gradient. */}
        <linearGradient id="gl-tip" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#cbd5e1" />
          <stop offset="50%" stopColor="#e2e8f0" />
          <stop offset="100%" stopColor="#94a3b8" />
        </linearGradient>
        {/* Inner radial glow for the ball itself. */}
        <radialGradient id="gl-ball" cx="50%" cy="40%" r="60%">
          <stop offset="0%" stopColor="#a0e8a0" />
          <stop offset="55%" stopColor="#3a9d3a" />
          <stop offset="100%" stopColor="#1f6b32" />
        </radialGradient>
      </defs>

      <g transform="rotate(-32 50 50)">
        {/* Cap end (top-left at this rotation) */}
        <rect x="40" y="6" width="20" height="8" rx="3" fill="#0f172a" />
        {/* Pocket clip */}
        <rect x="56" y="10" width="2" height="18" rx="1" fill="#0f172a" />
        {/* Body */}
        <rect x="40" y="14" width="20" height="56" fill="url(#gl-barrel)" />
        {/* Highlight stripe */}
        <rect x="44" y="16" width="2" height="52" fill="#64748b" opacity="0.6" />
        {/* Center band — branded green so the green theme reads in monochrome too */}
        <rect x="40" y="42" width="20" height="3" fill="#1f6b32" />
        <rect x="40" y="42" width="20" height="0.7" fill="#3a9d3a" />
        {/* Tip cone */}
        <polygon points="40,70 60,70 50,86" fill="url(#gl-tip)" />
        {/* Tip inner shadow line */}
        <polygon points="46,76 54,76 50,84" fill="#94a3b8" opacity="0.55" />
        {/* Outer halo — the "illumination" */}
        <circle
          cx="50"
          cy="88"
          r="6"
          fill="#3a9d3a"
          opacity="0.55"
          filter="url(#gl-glow)"
          className={animate ? "pen-glow" : undefined}
        />
        {/* Ball itself — radial gradient so it reads round, not flat */}
        <circle
          cx="50"
          cy="88"
          r="3"
          fill="url(#gl-ball)"
          className={animate ? "pen-ball" : undefined}
        />
        {/* Specular highlight on the ball */}
        <circle cx="48.5" cy="86.6" r="0.9" fill="#f0faf0" opacity="0.8" />
      </g>
    </svg>
  );
}
