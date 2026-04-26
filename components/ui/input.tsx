import * as React from "react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, type = "text", ...props }, ref) => (
  <input
    ref={ref}
    type={type}
    className={cn(
      "flex h-9 w-full rounded-md border border-[color:var(--border)] bg-[color:var(--bg-surface)] px-3 text-sm",
      "placeholder:text-[color:var(--fg-subtle)]",
      "focus:border-brand-400 focus:outline-none focus:ring-2 focus:ring-brand-500/30",
      "disabled:cursor-not-allowed disabled:opacity-50",
      className,
    )}
    {...props}
  />
));
Input.displayName = "Input";
