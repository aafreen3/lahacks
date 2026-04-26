// ──────────────────────────────────────────────────────────────────
// Greenlight type system
//
// Mock-only for MVP 2. The shape is deliberately close to what a real
// MongoDB collection would store so the swap (lib/store.ts) is mechanical.
// All timestamps are ISO 8601 strings.
// ──────────────────────────────────────────────────────────────────

export type Role = "patient" | "doctor" | "assistant";

export type InsuranceProvider =
  | "Aetna"
  | "Aetna Better Health"
  | "BCBS"
  | "Cigna"
  | "UnitedHealthcare"
  | "Humana"
  | "Kaiser"
  | "Medicare"
  | "Medicare Advantage";

export type CaseStatus =
  | "submitted"
  | "denied"
  | "drafting"
  | "ready_to_send"
  | "sent"
  | "approved"
  | "rejected";

// Discriminated union by role.
interface UserBase {
  id: string;
  email: string;
  // MOCK AUTH: plaintext only. Real auth via NextAuth + bcrypt before any real PHI.
  passwordPlaintext: string;
  name: string;
  avatarUrl: string;
  createdAt: string;
}

export interface PatientUser extends UserBase {
  role: "patient";
  dob: string;                     // ISO date
  phone: string;
  insurance: InsuranceProvider;
  memberId: string;
  primaryDiagnosis: string;
  history: string;                 // free-text paragraph
  hospitalId: string;              // primary care hospital
}

export interface DoctorUser extends UserBase {
  role: "doctor";
  npi: string;                     // 10 digits, no validation
  specialty: string;
  hospitalId: string;
}

export interface AssistantUser extends UserBase {
  role: "assistant";
  hospitalId: string;
  supervisingDoctorName: string;
}

export type User = PatientUser | DoctorUser | AssistantUser;

export interface Hospital {
  id: string;
  name: string;
}

export interface Citation {
  id: string;
  label: string;                   // e.g., "Chart, A1c 8.7% on 2026-04-10"
  sourceType: "chart" | "policy" | "literature";
  sourceRef: string;               // pointer string — opaque ID for now
  text: string;                    // the cited text span
  verified: boolean;               // verifier verdict
}

export interface ChartEvidenceItem {
  id: string;
  title: string;                   // "A1c 8.7% (most recent)"
  detail: string;                  // human-readable description
  citationId: string;              // resolves to a Citation
  date: string;
}

export interface AgentTraceStep {
  id: string;
  agent:
    | "Policy Reader"
    | "Clinical Extractor"
    | "Literature Retriever"
    | "Letter Drafter"
    | "Verifier";
  summary: string;                 // one-line outcome
  durationMs: number;
  status: "done" | "flagged";
}

export interface AppealLetter {
  id: string;
  caseId: string;
  draftedBy: string;               // userId
  content: string;                 // markdown / plain text
  citations: Citation[];
  verifierResult: {
    groundedCount: number;
    ungroundedCount: number;
  };
  status: "drafting" | "ready_to_send" | "sent";
  sentAt?: string;
  updatedAt: string;
}

export interface Case {
  id: string;
  patientId: string;
  doctorId: string;
  assistantId?: string;
  hospitalId: string;
  treatment: string;               // "Semaglutide (Ozempic) 1.0 mg weekly"
  diagnosis: string;
  payer: InsuranceProvider;
  denialReason?: string;
  status: CaseStatus;
  openedAt: string;
  updatedAt: string;
  currentDraftId?: string;
  // Demo-only embedded extras — keeps seed data self-contained.
  chartEvidence: ChartEvidenceItem[];
  agentTrace: AgentTraceStep[];
}

export interface AuditEvent {
  id: string;
  caseId: string;
  actorId: string;                 // userId
  actorName: string;               // denormalized for fast render
  action: string;                  // human-readable verb phrase
  timestamp: string;
  metadata?: Record<string, unknown>;
}

export interface Session {
  userId: string;
  role: Role;
}

export interface Note {
  id: string;
  patientId: string;
  authorId: string;
  authorName: string;
  text: string;
  createdAt: string;
}
