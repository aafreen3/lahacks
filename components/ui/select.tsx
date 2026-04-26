// Native <select> wrapped for consistent styling. We don't need Radix Select's
// custom-popover behavior for the MVP — keyboard, accessibility, and form
// submission are all handled by the browser.
import * as React from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, children, ...props }, ref) => (
  <div className="relative">
    <select
      ref={ref}
      className={cn(
        "flex h-9 w-full appearance-none rounded-md border border-[color:var(--border)] bg-[color:var(--bg-surface)] px-3 pr-8 text-sm",
        "focus:border-brand-400 focus:outline-none focus:ring-2 focus:ring-brand-500/30",
        "disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    >
      {children}
    </select>
    <ChevronDown className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 h-4 w-4 text-[color:var(--fg-subtle)]" />
  </div>
));
Select.displayName = "Select";
