"use client";

// Mounts once at the root of the auth shell — guarantees seed data lands in
// localStorage before any consuming component reads from it. Idempotent.
import { useEffect } from "react";
import { seedIfEmpty } from "@/lib/seed-data";

export function SeedBoot() {
  useEffect(() => {
    seedIfEmpty();
  }, []);
  return null;
}
