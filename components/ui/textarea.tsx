import * as React from "react";
import { cn } from "@/lib/utils";

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      "flex w-full rounded-md border border-[color:var(--border)] bg-[color:var(--bg-surface)] px-3 py-2 text-sm font-mono leading-relaxed",
      "placeholder:text-[color:var(--fg-subtle)]",
      "focus:border-brand-400 focus:outline-none focus:ring-2 focus:ring-brand-500/30",
      "disabled:cursor-not-allowed disabled:opacity-50",
      className,
    )}
    {...props}
  />
));
Textarea.displayName = "Textarea";
