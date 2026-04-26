// Centralized permission checks. Every protected page should run one of these
// before rendering — and ideally hand the result to a 403 redirect.

import type { Case, Role, User } from "./types";

export type AccessResult =
  | { allowed: true }
  | { allowed: false; reason: "not_authenticated" | "wrong_role" | "wrong_hospital" | "not_owner" };

// ──────────────────────────────────────────────────────────────────
// Case access
//
//   Patient    → only own cases
//   Doctor     → cases at their hospital
//   Assistant  → only cases they drafted
//   Otherwise  → 403
// ──────────────────────────────────────────────────────────────────

export function canViewCase(user: User | null, c: Case | null): AccessResult {
  if (!user) return { allowed: false, reason: "not_authenticated" };
  if (!c) return { allowed: false, reason: "not_owner" };

  if (user.role === "patient") {
    return c.patientId === user.id
      ? { allowed: true }
      : { allowed: false, reason: "not_owner" };
  }
  if (user.role === "doctor") {
    return c.hospitalId === user.hospitalId
      ? { allowed: true }
      : { allowed: false, reason: "wrong_hospital" };
  }
  if (user.role === "assistant") {
    return c.assistantId === user.id
      ? { allowed: true }
      : { allowed: false, reason: "not_owner" };
  }
  return { allowed: false, reason: "wrong_role" };
}

// Patient profile pages — doctors + assistants only, never patients.
export function canViewPatientProfile(user: User | null): AccessResult {
  if (!user) return { allowed: false, reason: "not_authenticated" };
  if (user.role === "patient") return { allowed: false, reason: "wrong_role" };
  return { allowed: true };
}

// Send button on a case — doctors only, only when status is ready_to_send.
export function canSendAppeal(user: User | null, c: Case | null): boolean {
  if (!user || !c) return false;
  if (user.role !== "doctor") return false;
  if (c.hospitalId !== user.hospitalId) return false;
  return c.status === "ready_to_send";
}

// Mark-ready button — assistants only, when they're the drafter and status is drafting.
export function canMarkReady(user: User | null, c: Case | null): boolean {
  if (!user || !c) return false;
  if (user.role !== "assistant") return false;
  if (c.assistantId !== user.id) return false;
  return c.status === "drafting";
}

// Edit-draft access — doctors at hospital + assistant on case.
export function canEditDraft(user: User | null, c: Case | null): boolean {
  if (!user || !c) return false;
  if (user.role === "patient") return false;
  if (user.role === "doctor" && c.hospitalId === user.hospitalId) return true;
  if (user.role === "assistant" && c.assistantId === user.id) return true;
  return false;
}

// Convenience for nav guards.
export const REQUIRES_AUTH: Role[] = ["patient", "doctor", "assistant"];
