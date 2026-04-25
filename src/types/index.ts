export interface PatientChart {
  patient: { age: number; sex: string };
  diagnoses: string[];
  labs: { name: string; value: string; date: string }[];
  medications: string[];
  notes: string[];
}

export interface AgentTraceStep {
  agent: string;
  status: "running" | "done" | "error";
  output: string;
  timestamp: string;
}

export interface Citation {
  claim: string;
  source: string;
  sourceType: "chart" | "literature" | "policy";
  verified: boolean;
}

export interface AppealCase {
  _id?: string;
  patientName: string;
  treatment: string;
  denialReason: string;
  payerName: string;
  status: "pending" | "drafting" | "review" | "sent" | "approved" | "denied";
  appealLetter?: string;
  citations?: Citation[];
  agentTrace?: AgentTraceStep[];
  createdAt: string;
  updatedAt: string;
}
