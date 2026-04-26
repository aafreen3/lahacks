// ──────────────────────────────────────────────────────────────────
// Greenlight store — localStorage-backed mock persistence
//
// MOCK AUTH: do not ship. Real auth via NextAuth + bcrypt before any real PHI.
// Real persistence: swap each `read()` / `write()` for a Mongo collection call.
// The collection-shaped API below is intentional so the swap is mechanical.
//
// Safe under SSR — every accessor returns sensible defaults when `window` is
// undefined. Pages that depend on store state should mount client-only.
// ──────────────────────────────────────────────────────────────────

import type {
  AppealLetter,
  AuditEvent,
  Case,
  Hospital,
  Note,
  Session,
  User,
} from "./types";

const KEYS = {
  hospitals: "greenlight_hospitals",
  users: "greenlight_users",
  cases: "greenlight_cases",
  letters: "greenlight_letters",
  audit: "greenlight_audit",
  notes: "greenlight_notes",
  session: "greenlight_session",
  seeded: "greenlight_seeded",
} as const;

function isBrowser() {
  return typeof window !== "undefined";
}

function read<T>(key: string, fallback: T): T {
  if (!isBrowser()) return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function write<T>(key: string, value: T): void {
  if (!isBrowser()) return;
  window.localStorage.setItem(key, JSON.stringify(value));
}

function remove(key: string): void {
  if (!isBrowser()) return;
  window.localStorage.removeItem(key);
}

function uid(prefix: string) {
  // Deterministic-enough for a hackathon demo. Not cryptographically random.
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

// ──────────────────────────────────────────────────────────────────
// Collections
// ──────────────────────────────────────────────────────────────────

function makeCollection<T extends { id: string }>(key: string) {
  return {
    list(): T[] {
      return read<T[]>(key, []);
    },
    get(id: string): T | null {
      return this.list().find((row) => row.id === id) ?? null;
    },
    upsert(row: T): T {
      const all = this.list();
      const idx = all.findIndex((r) => r.id === row.id);
      if (idx >= 0) all[idx] = row;
      else all.push(row);
      write(key, all);
      return row;
    },
    create(row: Omit<T, "id"> & { id?: string }): T {
      const id = row.id ?? uid(key.replace("greenlight_", "").slice(0, 4));
      const next = { ...row, id } as T;
      const all = this.list();
      all.push(next);
      write(key, all);
      return next;
    },
    update(id: string, patch: Partial<T>): T | null {
      const all = this.list();
      const idx = all.findIndex((r) => r.id === id);
      if (idx < 0) return null;
      all[idx] = { ...all[idx], ...patch };
      write(key, all);
      return all[idx];
    },
    remove(id: string): void {
      const all = this.list().filter((r) => r.id !== id);
      write(key, all);
    },
    replaceAll(rows: T[]): void {
      write(key, rows);
    },
  };
}

export const store = {
  hospitals: makeCollection<Hospital>(KEYS.hospitals),
  users: makeCollection<User>(KEYS.users),
  cases: makeCollection<Case>(KEYS.cases),
  letters: makeCollection<AppealLetter>(KEYS.letters),
  audit: makeCollection<AuditEvent>(KEYS.audit),
  notes: makeCollection<Note>(KEYS.notes),

  // Auth helpers
  session: {
    get(): Session | null {
      return read<Session | null>(KEYS.session, null);
    },
    set(s: Session): void {
      write(KEYS.session, s);
    },
    clear(): void {
      remove(KEYS.session);
    },
  },

  seeded: {
    is(version: string): boolean {
      return read<string | null>(KEYS.seeded, null) === version;
    },
    mark(version: string): void {
      write(KEYS.seeded, version);
    },
  },

  // Wipe everything — useful for the dev / reset button.
  resetAll(): void {
    Object.values(KEYS).forEach(remove);
  },
};

// ──────────────────────────────────────────────────────────────────
// Auth (mock — plaintext compare only)
// ──────────────────────────────────────────────────────────────────

export function findUserByEmail(email: string): User | null {
  return store.users.list().find(
    (u) => u.email.toLowerCase() === email.toLowerCase(),
  ) ?? null;
}

export function attemptLogin(
  email: string,
  password: string,
): { ok: true; user: User } | { ok: false; reason: "no_user" | "bad_password" } {
  const user = findUserByEmail(email);
  if (!user) return { ok: false, reason: "no_user" };
  if (user.passwordPlaintext !== password) {
    return { ok: false, reason: "bad_password" };
  }
  return { ok: true, user };
}

export function currentUser(): User | null {
  const s = store.session.get();
  if (!s) return null;
  return store.users.get(s.userId);
}
