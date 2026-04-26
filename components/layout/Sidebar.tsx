"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LayoutDashboard, LogOut } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { ThemeToggle } from "@/components/brand/ThemeToggle";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { store } from "@/lib/store";
import type { Role, User } from "@/lib/types";
import { cn } from "@/lib/utils";

interface SidebarProps {
  user: User;
}

// Only routes that actually exist. Patients/Settings stubs removed —
// they were dead links that visually highlighted the wrong nav item.
const NAV_BY_ROLE: Record<
  Role,
  { href: string; label: string; icon: typeof LayoutDashboard }[]
> = {
  patient: [{ href: "/dashboard", label: "Dashboard", icon: LayoutDashboard }],
  doctor: [{ href: "/dashboard", label: "Dashboard", icon: LayoutDashboard }],
  assistant: [{ href: "/dashboard", label: "Dashboard", icon: LayoutDashboard }],
};

export function Sidebar({ user }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const items = NAV_BY_ROLE[user.role];

  const handleSignOut = () => {
    store.session.clear();
    router.push("/login");
    router.refresh();
  };

  return (
    <aside className="flex h-dvh w-56 shrink-0 flex-col border-r border-[color:var(--border)] bg-[color:var(--bg-surface)]">
      <div className="px-4 pt-4 pb-3 border-b border-[color:var(--border)]">
        <Logo size="md" />
      </div>

      <nav className="flex-1 px-2 py-3">
        {items.map((it) => {
          // Active = exact pathname match. Don't strip query-strings — that
          // caused both Dashboard and a query-string sibling to highlight at once.
          const active = pathname === it.href;
          return (
            <Link
              key={it.href}
              href={it.href}
              className={cn(
                "flex items-center gap-2 px-2.5 h-8 rounded-md text-[13px] font-medium",
                active
                  ? "bg-brand-100 text-brand-700 dark:bg-brand-800/40 dark:text-brand-200"
                  : "text-[color:var(--fg-muted)] hover:bg-[color:var(--bg-muted)] hover:text-[color:var(--fg)]",
              )}
            >
              <it.icon className="h-3.5 w-3.5" />
              {it.label}
            </Link>
          );
        })}
        <div className="mt-1">
          <button
            type="button"
            onClick={handleSignOut}
            className="flex w-full items-center gap-2 px-2.5 h-8 rounded-md text-[13px] font-medium text-[color:var(--fg-muted)] hover:bg-[color:var(--bg-muted)] hover:text-[color:var(--fg)]"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign out
          </button>
        </div>
      </nav>

      <div className="border-t border-[color:var(--border)] p-3 flex items-center gap-2">
        <Avatar className="h-8 w-8">
          <AvatarImage src={user.avatarUrl} alt={user.name} />
          <AvatarFallback>{user.name.slice(0, 2)}</AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[12px] font-medium">{user.name}</div>
          <div className="truncate text-[10px] text-[color:var(--fg-subtle)] uppercase tracking-wider">
            {user.role}
          </div>
        </div>
        <ThemeToggle />
      </div>
    </aside>
  );
}
