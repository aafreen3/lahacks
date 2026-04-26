/*
 * MacOSWindow — the static outer chrome that wraps the entire app.
 *
 * Inspired by alanagoyal/alanagoyal's window architecture (MIT, see
 * THIRD-PARTY-NOTICES.md), simplified to a single non-draggable window
 * suitable for our single-screen MVP 1 dashboard.
 */
import { cn } from "@/lib/cn";
import { WindowControls } from "./WindowControls";

interface MacOSWindowProps {
  title?: string;
  trailing?: React.ReactNode; // right side of title bar (e.g. ⌘K hint pill)
  children: React.ReactNode;
  className?: string;
}

export function MacOSWindow({
  title = "Greenlight — Prior Auth Appeals",
  trailing,
  children,
  className,
}: MacOSWindowProps) {
  return (
    <div
      className={cn(
        "flex flex-col overflow-hidden rounded-xl bg-window",
        "border border-line shadow-[0_24px_60px_rgba(0,0,0,0.55)]",
        className,
      )}
    >
      {/* Title bar */}
      <div className="relative flex items-center h-9 px-3 bg-chrome border-b border-line">
        <WindowControls />
        <div className="absolute inset-x-0 flex justify-center pointer-events-none">
          <span className="text-[13px] font-medium text-fg-muted tracking-tight">
            {title}
          </span>
        </div>
        <div className="ml-auto flex items-center">{trailing}</div>
      </div>

      {/* Body */}
      <div className="flex-1 min-h-0 flex">{children}</div>
    </div>
  );
}
