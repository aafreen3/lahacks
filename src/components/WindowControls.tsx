/*
 * Window controls — three macOS-style traffic-light buttons.
 *
 * Adapted from alanagoyal/alanagoyal (MIT, see THIRD-PARTY-NOTICES.md).
 * Simplified for our use case — buttons are decorative in MVP 1 (we don't
 * actually minimize/maximize the only window). Hover reveals the canonical
 * close/minimize/zoom glyphs.
 */
import { cn } from "@/lib/cn";

interface WindowControlsProps {
  className?: string;
  onClose?: () => void;
  onMinimize?: () => void;
  onZoom?: () => void;
}

function Glyph({ children }: { children: React.ReactNode }) {
  return (
    <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-black/55 opacity-0 group-hover:opacity-100 transition-opacity">
      {children}
    </span>
  );
}

function CloseGlyph() {
  return (
    <svg className="w-2.5 h-2.5" viewBox="0 0 10 10" fill="currentColor">
      <path d="M2.5 1.5L5 4L7.5 1.5L8.5 2.5L6 5L8.5 7.5L7.5 8.5L5 6L2.5 8.5L1.5 7.5L4 5L1.5 2.5Z" />
    </svg>
  );
}

function MinimizeGlyph() {
  return (
    <svg
      className="w-2.5 h-2.5"
      viewBox="0 0 10 10"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
    >
      <path d="M2 5h6" />
    </svg>
  );
}

function ZoomGlyph() {
  return (
    <svg className="w-2.5 h-2.5" viewBox="0 0 10 10" fill="currentColor">
      <polygon points="2,2 6,2 2,6" />
      <polygon points="8,8 4,8 8,4" />
    </svg>
  );
}

export function WindowControls({
  className,
  onClose,
  onMinimize,
  onZoom,
}: WindowControlsProps) {
  return (
    <div className={cn("group flex items-center gap-1.5", className)}>
      <button
        type="button"
        onClick={onClose}
        aria-label="Close"
        className="relative w-3 h-3 rounded-full bg-traffic-red"
      >
        <Glyph>
          <CloseGlyph />
        </Glyph>
      </button>
      <button
        type="button"
        onClick={onMinimize}
        aria-label="Minimize"
        className="relative w-3 h-3 rounded-full bg-traffic-yellow"
      >
        <Glyph>
          <MinimizeGlyph />
        </Glyph>
      </button>
      <button
        type="button"
        onClick={onZoom}
        aria-label="Zoom"
        className="relative w-3 h-3 rounded-full bg-traffic-green"
      >
        <Glyph>
          <ZoomGlyph />
        </Glyph>
      </button>
    </div>
  );
}
