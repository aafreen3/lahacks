"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Sidebar } from "@/components/layout/Sidebar";
import { SeedBoot } from "@/components/brand/SeedBoot";
import { currentUser } from "@/lib/store";
import type { User } from "@/lib/types";
import { seedIfEmpty } from "@/lib/seed-data";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    seedIfEmpty();
    const u = currentUser();
    if (!u) {
      router.replace("/login");
      return;
    }
    setUser(u);
    setReady(true);
  }, [router]);

  if (!ready || !user) {
    return (
      <div className="min-h-dvh grid place-items-center text-xs text-[color:var(--fg-subtle)]">
        Loading…
      </div>
    );
  }

  return (
    <>
      <SeedBoot />
      <div className="flex min-h-dvh">
        <Sidebar user={user} />
        <main className="flex-1 min-w-0">{children}</main>
      </div>
    </>
  );
}
