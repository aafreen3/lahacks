import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";

export default function ForbiddenPage() {
  return (
    <main className="min-h-dvh grid place-items-center px-6">
      <div className="max-w-md text-center space-y-4">
        <Logo size="md" />
        <ShieldAlert className="mx-auto h-10 w-10 text-red-500" />
        <h1 className="font-serif text-3xl tracking-tight">403 — Access denied</h1>
        <p className="text-sm text-[color:var(--fg-muted)]">
          You don't have permission to view this resource. If you think this is
          a mistake, contact your hospital's administrator.
        </p>
        <div className="flex justify-center gap-2">
          <Button asChild variant="outline">
            <Link href="/dashboard">Back to dashboard</Link>
          </Button>
        </div>
      </div>
    </main>
  );
}
