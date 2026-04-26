// ──────────────────────────────────────────────────────────────────
// Greenlight seed data
//
// Seeds on first app load when localStorage is empty. The flagship case is
// the demo centerpiece — fully polished letter, chart evidence, audit
// trail, agent trace.
// ──────────────────────────────────────────────────────────────────

import { store } from "./store";
import { nowIso } from "./utils";
import type {
  AgentTraceStep,
  AppealLetter,
  AuditEvent,
  Case,
  ChartEvidenceItem,
  Citation,
  DoctorUser,
  Hospital,
  AssistantUser,
  Note,
  PatientUser,
  User,
} from "./types";

const HOSPITALS: Hospital[] = [
  { id: "hosp-ucla", name: "UCLA Health" },
  { id: "hosp-cedars", name: "Cedars-Sinai" },
  { id: "hosp-kaiser", name: "Kaiser West LA" },
];

const PASS = "demo123"; // shared mock password — tell judges at the booth

const DOCTORS: DoctorUser[] = [
  {
    id: "doc-chen",
    role: "doctor",
    email: "rchen@ucla.example",
    passwordPlaintext: PASS,
    name: "Dr. Rachel Chen",
    avatarUrl: "https://i.pravatar.cc/150?img=16",
    createdAt: "2025-01-12T10:00:00Z",
    npi: "1234567890",
    specialty: "Endocrinology",
    hospitalId: "hosp-ucla",
  },
  {
    id: "doc-patel",
    role: "doctor",
    email: "mpatel@cedars.example",
    passwordPlaintext: PASS,
    name: "Dr. Marcus Patel",
    avatarUrl: "https://i.pravatar.cc/150?img=8",
    createdAt: "2024-09-03T10:00:00Z",
    npi: "2233445566",
    specialty: "Oncology",
    hospitalId: "hosp-cedars",
  },
  {
    id: "doc-okafor",
    role: "doctor",
    email: "lokafor@kaiser.example",
    passwordPlaintext: PASS,
    name: "Dr. Linda Okafor",
    avatarUrl: "https://i.pravatar.cc/150?img=36",
    createdAt: "2024-11-19T10:00:00Z",
    npi: "9988776655",
    specialty: "Cardiology",
    hospitalId: "hosp-kaiser",
  },
];

const ASSISTANTS: AssistantUser[] = [
  {
    id: "asst-rivera",
    role: "assistant",
    email: "drivera@ucla.example",
    passwordPlaintext: PASS,
    name: "Daniel Rivera",
    avatarUrl: "https://i.pravatar.cc/150?img=13",
    createdAt: "2025-02-10T10:00:00Z",
    hospitalId: "hosp-ucla",
    supervisingDoctorName: "Dr. Rachel Chen",
  },
  {
    id: "asst-shah",
    role: "assistant",
    email: "pshah@cedars.example",
    passwordPlaintext: PASS,
    name: "Priya Shah",
    avatarUrl: "https://i.pravatar.cc/150?img=26",
    createdAt: "2024-10-22T10:00:00Z",
    hospitalId: "hosp-cedars",
    supervisingDoctorName: "Dr. Marcus Patel",
  },
  {
    id: "asst-kim",
    role: "assistant",
    email: "jkim@kaiser.example",
    passwordPlaintext: PASS,
    name: "Jordan Kim",
    avatarUrl: "https://i.pravatar.cc/150?img=22",
    createdAt: "2025-01-05T10:00:00Z",
    hospitalId: "hosp-kaiser",
    supervisingDoctorName: "Dr. Linda Okafor",
  },
];

const PATIENTS: PatientUser[] = [
  {
    id: "pat-john",
    role: "patient",
    email: "john.sample@example.com",
    passwordPlaintext: PASS,
    name: "John Sample",
    avatarUrl: "https://i.pravatar.cc/150?img=12",
    createdAt: "2023-04-15T10:00:00Z",
    dob: "1971-08-12",
    phone: "(310) 555-0142",
    insurance: "Aetna Better Health",
    memberId: "ABH-M-00472913",
    primaryDiagnosis: "Type 2 diabetes mellitus (E11.9)",
    history:
      "54M with T2DM diagnosed March 2022. BMI 34. Started metformin 1000 mg BID at diagnosis. Glipizide 10 mg added July 2025 after A1c rose to 9.2%. Currently adherent to dual oral therapy x 9 months; A1c trajectory 9.2 → 8.9 → 8.7. No hypoglycemic episodes. Comorbidities: HTN (lisinopril 10 mg), HLD (atorvastatin 20 mg), obesity. eGFR 88. No personal/FHx of MTC. Provider escalating to GLP-1 RA.",
    hospitalId: "hosp-ucla",
  },
  {
    id: "pat-maria",
    role: "patient",
    email: "maria.gomez@example.com",
    passwordPlaintext: PASS,
    name: "Maria Gomez",
    avatarUrl: "https://i.pravatar.cc/150?img=25",
    createdAt: "2022-08-04T10:00:00Z",
    dob: "1962-11-03",
    phone: "(310) 555-0119",
    insurance: "Medicare Advantage",
    memberId: "MA-887716235",
    primaryDiagnosis: "Type 2 diabetes mellitus with CKD (E11.22)",
    history:
      "62F with T2DM x 12 years, stage 3a CKD (eGFR 52). A1c 7.9 on metformin + linagliptin. PCP recommended SGLT2i for renal benefit; insurer initially denied citing 'inadequate trial of metformin' (clearly satisfied). Appeal succeeded — patient now on dapagliflozin x 4 months with stable renal function.",
    hospitalId: "hosp-ucla",
  },
  {
    id: "pat-david",
    role: "patient",
    email: "david.park@example.com",
    passwordPlaintext: PASS,
    name: "David Park",
    avatarUrl: "https://i.pravatar.cc/150?img=33",
    createdAt: "2024-02-11T10:00:00Z",
    dob: "1978-05-22",
    phone: "(310) 555-0173",
    insurance: "BCBS",
    memberId: "BCBS-X94-1188-77",
    primaryDiagnosis: "Stage IV NSCLC, EGFR exon 19 deletion (C34.90)",
    history:
      "47M never-smoker, dx Feb 2024 with metastatic NSCLC, EGFR exon 19 del. First-line osimertinib x 9 months with response, then progression. Per NCCN, request for off-label combination of osimertinib + bevacizumab denied citing 'experimental.' Strong NCCN-guideline + phase III data support. First-level appeal in progress.",
    hospitalId: "hosp-cedars",
  },
  {
    id: "pat-amelia",
    role: "patient",
    email: "amelia.kowalski@example.com",
    passwordPlaintext: PASS,
    name: "Amelia Kowalski",
    avatarUrl: "https://i.pravatar.cc/150?img=47",
    createdAt: "2024-06-19T10:00:00Z",
    dob: "1987-03-09",
    phone: "(310) 555-0188",
    insurance: "Cigna",
    memberId: "CIG-2247718-04",
    primaryDiagnosis: "Chronic cluster headache (G44.029)",
    history:
      "38F with episodic cluster headache, transitioned to chronic over past 18 months. Failed verapamil (intolerable bradycardia), lithium (renal flag), and topiramate (cognitive effects). Galcanezumab requested for prevention; denied citing 'lack of step therapy' despite documented intolerance.",
    hospitalId: "hosp-ucla",
  },
  {
    id: "pat-robert",
    role: "patient",
    email: "robert.lee@example.com",
    passwordPlaintext: PASS,
    name: "Robert Lee",
    avatarUrl: "https://i.pravatar.cc/150?img=51",
    createdAt: "2023-12-02T10:00:00Z",
    dob: "1953-09-17",
    phone: "(310) 555-0107",
    insurance: "UnitedHealthcare",
    memberId: "UHC-552119008",
    primaryDiagnosis: "Atrial fibrillation, CHA₂DS₂-VASc 4 (I48.91)",
    history:
      "71M with paroxysmal AFib, CHA₂DS₂-VASc 4. On warfarin x 6 years with multiple sub-therapeutic INRs and one minor GI bleed. Prescriber requested apixaban; insurer initially required step therapy. Appeal cited 2024 ACC/AHA AFib guideline preference for DOACs and warfarin lability documentation. Approved on first-level appeal.",
    hospitalId: "hosp-kaiser",
  },
  {
    id: "pat-sarah",
    role: "patient",
    email: "sarah.chen@example.com",
    passwordPlaintext: PASS,
    name: "Sarah Chen",
    avatarUrl: "https://i.pravatar.cc/150?img=5",
    createdAt: "2025-01-28T10:00:00Z",
    dob: "1979-02-14",
    phone: "(310) 555-0166",
    insurance: "Cigna",
    memberId: "CIG-9988127-22",
    primaryDiagnosis: "Type 2 diabetes mellitus, obesity (E11.9 + E66.9)",
    history:
      "47F with T2DM x 4 years, BMI 36. A1c 8.1 on metformin + sitagliptin. Fatty liver disease on imaging. PCP requested semaglutide; awaiting initial PA decision.",
    hospitalId: "hosp-cedars",
  },
  {
    id: "pat-hassan",
    role: "patient",
    email: "hassan.mahmood@example.com",
    passwordPlaintext: PASS,
    name: "Hassan Mahmood",
    avatarUrl: "https://i.pravatar.cc/150?img=60",
    createdAt: "2024-11-08T10:00:00Z",
    dob: "1967-07-25",
    phone: "(310) 555-0181",
    insurance: "Aetna",
    memberId: "AET-44712908",
    primaryDiagnosis: "Rheumatoid arthritis, seropositive (M05.79)",
    history:
      "58M with seropositive RA x 5 years. Failed methotrexate (transaminitis), sulfasalazine (rash), and adalimumab (secondary loss of response). DAS28 4.9. Rheum requesting infliximab; awaiting PA. ESR 48, CRP 22.",
    hospitalId: "hosp-kaiser",
  },
  {
    id: "pat-naomi",
    role: "patient",
    email: "naomi.levy@example.com",
    passwordPlaintext: PASS,
    name: "Naomi Levy",
    avatarUrl: "https://i.pravatar.cc/150?img=44",
    createdAt: "2024-04-20T10:00:00Z",
    dob: "1992-10-30",
    phone: "(310) 555-0192",
    insurance: "Humana",
    memberId: "HUM-77182233",
    primaryDiagnosis: "HER2-positive metastatic breast cancer (C50.911)",
    history:
      "33F with HER2+ metastatic breast cancer, progression on trastuzumab + pertuzumab + taxane. Trastuzumab deruxtecan requested per DESTINY-Breast03; denied initially as 'experimental.' Appealed with NCCN category 1 evidence; approved.",
    hospitalId: "hosp-cedars",
  },
];

const ALL_USERS: User[] = [...DOCTORS, ...ASSISTANTS, ...PATIENTS];

// ──────────────────────────────────────────────────────────────────
// Flagship case — the polished demo case
// ──────────────────────────────────────────────────────────────────

const FLAGSHIP_CITATIONS: Citation[] = [
  {
    id: "cit-1",
    label: "Chart · A1c 8.7% on 2026-04-10",
    sourceType: "chart",
    sourceRef: "lab-003",
    text: "Hemoglobin A1c: 8.7% (ref <7.0). Most recent of three documented values; trajectory 9.2 → 8.9 → 8.7 over 9 months on dual oral therapy.",
    verified: true,
  },
  {
    id: "cit-2",
    label: "Chart · Metformin 1000 mg BID since 2025-07-15",
    sourceType: "chart",
    sourceRef: "med-001",
    text: "Metformin 1000 mg PO BID, active, started 2025-07-15. Maximally tolerated dose per provider note.",
    verified: true,
  },
  {
    id: "cit-3",
    label: "Chart · Glipizide 10 mg daily since 2025-07-15",
    sourceType: "chart",
    sourceRef: "med-002",
    text: "Glipizide 10 mg PO daily, active, titrated from 5 mg over 4 weeks based on FBG response.",
    verified: true,
  },
  {
    id: "cit-4",
    label: "Chart · BMI 34.0 on 2026-04-10",
    sourceType: "chart",
    sourceRef: "vital-001",
    text: "BMI 34.0 kg/m² (height 70 in, weight 237 lb).",
    verified: true,
  },
  {
    id: "cit-5",
    label: "Chart · T2DM diagnosis 2022-03-15",
    sourceType: "chart",
    sourceRef: "prob-001",
    text: "Type 2 diabetes mellitus without complications (E11.9), active, onset 2022-03-15.",
    verified: true,
  },
  {
    id: "cit-6",
    label: "Chart · Provider note 2026-04-10",
    sourceType: "chart",
    sourceRef: "note-003",
    text: "T2DM uncontrolled on dual oral therapy x 9 mo. Patient has demonstrated inadequate response despite adherence to maximally tolerated metformin 1000 BID + glipizide 10 mg daily for 9 months. A1c trajectory 9.2 → 8.9 → 8.7 confirms inadequate response.",
    verified: true,
  },
  {
    id: "cit-7",
    label: "Policy · Aetna Better Health Coverage Policy — Liraglutide & Ozempic, eff. 4/2/2025",
    sourceType: "policy",
    sourceRef: "aetna-glp1-crit-04",
    text: "T2DM diagnosis must be evidenced by an HbA1c ≥ 6.5% with documentation provided.",
    verified: true,
  },
  {
    id: "cit-8",
    label: "Policy · Aetna criterion crit_08 (metformin failure)",
    sourceType: "policy",
    sourceRef: "aetna-glp1-crit-08",
    text: "Patient must meet at least ONE clinical condition: inadequate response, intolerance, or contraindication to metformin.",
    verified: true,
  },
  {
    id: "cit-9",
    label: "Literature · SUSTAIN-6 (Marso 2016, NEJM, PMID 27633186)",
    sourceType: "literature",
    sourceRef: "sustain-6",
    text: "Semaglutide reduced major adverse cardiovascular events vs placebo in T2D patients at high CV risk (HR 0.74; 95% CI 0.58–0.95).",
    verified: true,
  },
  {
    id: "cit-10",
    label: "Literature · Sattar 2021 meta-analysis (Lancet D&E, PMID 34425083)",
    sourceType: "literature",
    sourceRef: "sattar-2021-meta",
    text: "GLP-1 receptor agonists reduced MACE by 14% (HR 0.86) and all-cause mortality by 12% across randomized trials.",
    verified: true,
  },
  {
    id: "cit-11",
    label: "Literature · ADA Standards of Care 2024 §9 (PMID 38078590)",
    sourceType: "literature",
    sourceRef: "ada-soc-2024",
    text: "GLP-1 RAs are recommended in patients with T2DM and obesity, established ASCVD, or chronic kidney disease.",
    verified: true,
  },
  {
    id: "cit-12",
    label: "Literature · AACE Diabetes CCP 2022 (Endocr Pract, PMID 35963508)",
    sourceType: "literature",
    sourceRef: "aace-ccp-2022",
    text: "GLP-1 RAs are preferred second-line agents in T2DM patients with inadequate response to metformin, especially with cardiovascular or renal indications.",
    verified: true,
  },
];

const FLAGSHIP_LETTER_BODY = `Dr. Rachel Chen, MD · Endocrinology
UCLA Health · NPI 1234567890
2026-04-23

Aetna Better Health Appeals and Grievances
P.O. Box 81040, 5801 Postal Road, Cleveland, OH 44181

Re: First-level appeal of denied prior authorization
Member: John Sample, ID ABH-M-00472913
Treatment: semaglutide (Ozempic) 1.0 mg subcutaneous, weekly
Denial reference: ABH-DEN-2026-041892

To the Aetna Better Health Medical Director:

I am writing to formally appeal the denial dated April 22, 2026 of the prior
authorization for semaglutide (Ozempic) 1.0 mg subcutaneous weekly for my
patient, John Sample. The denial cited two unmet criteria — crit_04
(documented HbA1c ≥ 6.5%) [7] and crit_08 (inadequate response to metformin) [8]
— under the Aetna Better Health Coverage Policy/Guideline for Liraglutide &
Ozempic (effective April 2, 2025). Both criteria are, in fact, fully
documented in the submitted record.

Criterion crit_04 — Diagnosis of Type 2 Diabetes Mellitus with documented
HbA1c ≥ 6.5%. The patient was diagnosed with Type 2 diabetes mellitus on
2022-03-15 [5]. The chart contains three sequential, lab-dated HbA1c values,
all well above the 6.5% threshold: 9.2% on 2025-07-10 (LOINC 4548-4), 8.9%
on 2025-12-15, and 8.7% on 2026-04-10 [1]. Each value is documented in the
structured laboratory section of the chart with LOINC code and timestamp.

Criterion crit_08 — Inadequate response, intolerance, or contraindication
to metformin. The patient has been adherent to metformin 1000 mg BID, the
maximally tolerated dose, since 2022-04-01 [2]. Glipizide 10 mg daily was
added in July 2025 [3]. Despite nine months of dual oral therapy, the HbA1c
trajectory (9.2 → 8.9 → 8.7) demonstrates an inadequate therapeutic
response — defined in the policy itself as failure to achieve glycemic
targets despite adequate trial. Provider chart notes (2026-04-10) explicitly
document this finding [6].

The clinical case for semaglutide is supported by current evidence. The
patient's BMI of 34.0 [4] places him in the obesity category — a population
in which the American Diabetes Association Standards of Care (2024, §9)
recommend GLP-1 receptor agonists for adjunctive glycemic and weight
management [11]. The SUSTAIN-6 trial (Marso et al., NEJM 2016) demonstrated
a 26% reduction in major adverse cardiovascular events with semaglutide in
patients at high CV risk [9]. A 2021 meta-analysis (Sattar et al., Lancet
D&E) confirmed a 14% MACE reduction across the GLP-1 RA class [10]. The
AACE Diabetes Comprehensive Care Plan (2022), which is itself referenced
in your formulary policy, identifies GLP-1 RAs as preferred second-line
agents for patients with inadequate response to metformin [12].

Mr. Sample meets every criterion required for coverage. I respectfully
request reversal of this denial and authorization of semaglutide (Ozempic)
1.0 mg weekly.

Sincerely,
Dr. Rachel Chen, MD
Endocrinology, UCLA Health`;

const FLAGSHIP_TRACE: AgentTraceStep[] = [
  {
    id: "trace-pr",
    agent: "Policy Reader",
    summary: "Extracted 7 coverage criteria from Aetna Better Health Liraglutide & Ozempic policy",
    durationMs: 4_182,
    status: "done",
  },
  {
    id: "trace-ce",
    agent: "Clinical Extractor",
    summary: "Mapped chart evidence to 6 of 7 criteria; flagged crit_10 (no documented ASCVD)",
    durationMs: 6_904,
    status: "done",
  },
  {
    id: "trace-lr",
    agent: "Literature Retriever",
    summary: "Retrieved 4 grounding citations: SUSTAIN-6, Sattar 2021, ADA SOC 2024, AACE CCP 2022",
    durationMs: 3_117,
    status: "done",
  },
  {
    id: "trace-ld",
    agent: "Letter Drafter",
    summary: "Drafted appeal letter, 12 factual claims with source pointers",
    durationMs: 18_446,
    status: "done",
  },
  {
    id: "trace-ver",
    agent: "Verifier",
    summary: "12 / 12 claims grounded · 0 ungrounded · letter cleared to ship",
    durationMs: 5_502,
    status: "done",
  },
];

const FLAGSHIP_EVIDENCE: ChartEvidenceItem[] = [
  {
    id: "ev-1",
    title: "HbA1c trend (3 values, 9 months)",
    detail: "9.2% (2025-07-10) → 8.9% (2025-12-15) → 8.7% (2026-04-10). All above 6.5% policy threshold.",
    citationId: "cit-1",
    date: "2026-04-10",
  },
  {
    id: "ev-2",
    title: "Active metformin 1000 mg BID, 12 months",
    detail: "Maximally tolerated dose. Patient adherent per provider note.",
    citationId: "cit-2",
    date: "2025-07-15",
  },
  {
    id: "ev-3",
    title: "Active glipizide 10 mg daily, 9 months",
    detail: "Titrated from 5 mg. Combination oral regimen.",
    citationId: "cit-3",
    date: "2025-07-15",
  },
  {
    id: "ev-4",
    title: "BMI 34.0",
    detail: "Height 70 in, weight 237 lb. Obesity (E66.9) on problem list.",
    citationId: "cit-4",
    date: "2026-04-10",
  },
  {
    id: "ev-5",
    title: "T2DM dx 2022-03-15",
    detail: "ICD-10 E11.9 active on problem list. Onset > 2 years prior.",
    citationId: "cit-5",
    date: "2022-03-15",
  },
  {
    id: "ev-6",
    title: "Provider note: inadequate dual-therapy response",
    detail: "Endocrinology progress note 2026-04-10 explicitly documents inadequate response.",
    citationId: "cit-6",
    date: "2026-04-10",
  },
];

// ──────────────────────────────────────────────────────────────────
// All cases (11 total)
// ──────────────────────────────────────────────────────────────────

function defaultTrace(verifierFlagged = false): AgentTraceStep[] {
  return [
    { id: "tr-pr", agent: "Policy Reader", summary: "Coverage criteria extracted", durationMs: 3500, status: "done" },
    { id: "tr-ce", agent: "Clinical Extractor", summary: "Chart evidence mapped", durationMs: 6200, status: "done" },
    { id: "tr-lr", agent: "Literature Retriever", summary: "Supporting citations retrieved", durationMs: 2900, status: "done" },
    { id: "tr-ld", agent: "Letter Drafter", summary: "Appeal letter drafted", durationMs: 14_300, status: "done" },
    {
      id: "tr-ver",
      agent: "Verifier",
      summary: verifierFlagged
        ? "Flagged 1 ungrounded claim — letter held for review"
        : "All claims grounded — cleared to ship",
      durationMs: 4_800,
      status: verifierFlagged ? "flagged" : "done",
    },
  ];
}

function shortEvidence(items: { title: string; detail: string }[]): ChartEvidenceItem[] {
  return items.map((it, i) => ({
    id: `ev-${i}`,
    title: it.title,
    detail: it.detail,
    citationId: `cit-${i}`,
    date: nowIso(),
  }));
}

const CASES: Case[] = [
  // 1. FLAGSHIP — drafting
  {
    id: "case-flagship",
    patientId: "pat-john",
    doctorId: "doc-chen",
    assistantId: "asst-rivera",
    hospitalId: "hosp-ucla",
    treatment: "Semaglutide (Ozempic) 1.0 mg weekly",
    diagnosis: "Type 2 diabetes mellitus (E11.9)",
    payer: "Aetna Better Health",
    denialReason:
      "Insufficient documentation of HbA1c (crit_04) and inadequate response to metformin (crit_08) per Aetna Better Health Coverage Policy/Guideline for Liraglutide & Ozempic.",
    status: "drafting",
    openedAt: "2026-04-10T15:22:00Z",
    updatedAt: "2026-04-23T09:14:00Z",
    currentDraftId: "letter-flagship",
    chartEvidence: FLAGSHIP_EVIDENCE,
    agentTrace: FLAGSHIP_TRACE,
  },
  // 2. Maria — approved (T2DM + CKD, dapagliflozin)
  {
    id: "case-maria1",
    patientId: "pat-maria",
    doctorId: "doc-chen",
    assistantId: "asst-rivera",
    hospitalId: "hosp-ucla",
    treatment: "Dapagliflozin (Farxiga) 10 mg daily",
    diagnosis: "T2DM with stage 3a CKD",
    payer: "Medicare Advantage",
    denialReason: "Inadequate trial of metformin (clearly satisfied — patient on metformin 4 years).",
    status: "approved",
    openedAt: "2025-12-04T11:00:00Z",
    updatedAt: "2026-01-19T08:30:00Z",
    chartEvidence: shortEvidence([
      { title: "eGFR 52 mL/min/1.73m²", detail: "Stage 3a CKD documented." },
      { title: "Metformin 1000 BID x 4 yr", detail: "Maximally tolerated dose, adherent." },
      { title: "A1c 7.9 on dual therapy", detail: "Above target 7.0." },
    ]),
    agentTrace: defaultTrace(),
  },
  // 3. David — denied (NSCLC, osimertinib + bev)
  {
    id: "case-david1",
    patientId: "pat-david",
    doctorId: "doc-patel",
    assistantId: "asst-shah",
    hospitalId: "hosp-cedars",
    treatment: "Osimertinib + bevacizumab (off-label combination)",
    diagnosis: "Stage IV NSCLC, EGFR exon 19 deletion",
    payer: "BCBS",
    denialReason: "Cited as 'experimental / unproven combination.'",
    status: "denied",
    openedAt: "2026-03-28T14:00:00Z",
    updatedAt: "2026-04-15T10:00:00Z",
    chartEvidence: shortEvidence([
      { title: "EGFR exon 19 del", detail: "Confirmed on tissue + plasma NGS." },
      { title: "Progression on osimertinib monotherapy", detail: "RECIST 1.1 progression at 9 mo." },
      { title: "ECOG 1", detail: "Performance status preserved." },
    ]),
    agentTrace: defaultTrace(),
  },
  // 4. Amelia — ready_to_send (cluster headache, galcanezumab)
  {
    id: "case-amelia1",
    patientId: "pat-amelia",
    doctorId: "doc-chen",
    assistantId: "asst-rivera",
    hospitalId: "hosp-ucla",
    treatment: "Galcanezumab (Emgality) 300 mg subcutaneous monthly",
    diagnosis: "Chronic cluster headache",
    payer: "Cigna",
    denialReason: "Step therapy not satisfied (verapamil, lithium, topiramate all documented as intolerable).",
    status: "ready_to_send",
    openedAt: "2026-04-12T09:00:00Z",
    updatedAt: "2026-04-22T17:30:00Z",
    currentDraftId: "letter-amelia1",
    chartEvidence: shortEvidence([
      { title: "Verapamil intolerance", detail: "Symptomatic bradycardia, HR 42." },
      { title: "Lithium contraindication", detail: "Cr rise 1.0 → 1.4 on therapy." },
      { title: "Topiramate cognitive AE", detail: "Documented memory impairment." },
    ]),
    agentTrace: defaultTrace(),
  },
  // 5. Robert — sent (AFib, apixaban)
  {
    id: "case-robert1",
    patientId: "pat-robert",
    doctorId: "doc-okafor",
    assistantId: "asst-kim",
    hospitalId: "hosp-kaiser",
    treatment: "Apixaban (Eliquis) 5 mg BID",
    diagnosis: "AFib, CHA₂DS₂-VASc 4",
    payer: "UnitedHealthcare",
    denialReason: "Step therapy with warfarin required (already failed — TTR < 60%).",
    status: "sent",
    openedAt: "2026-03-19T10:00:00Z",
    updatedAt: "2026-04-09T13:42:00Z",
    chartEvidence: shortEvidence([
      { title: "INR variability", detail: "TTR 47% over 6 mo. Multiple sub-therapeutic episodes." },
      { title: "Minor GI bleed", detail: "While on warfarin, 2024-11." },
      { title: "ACC/AHA AFib guideline 2024", detail: "DOAC preferred over warfarin." },
    ]),
    agentTrace: defaultTrace(),
  },
  // 6. Sarah — submitted (T2DM + obesity, semaglutide)
  {
    id: "case-sarah1",
    patientId: "pat-sarah",
    doctorId: "doc-patel",
    assistantId: "asst-shah",
    hospitalId: "hosp-cedars",
    treatment: "Semaglutide (Ozempic) 1.0 mg weekly",
    diagnosis: "T2DM with obesity",
    payer: "Cigna",
    status: "submitted",
    openedAt: "2026-04-21T11:00:00Z",
    updatedAt: "2026-04-21T11:00:00Z",
    chartEvidence: shortEvidence([
      { title: "A1c 8.1", detail: "On metformin + sitagliptin x 2 yr." },
      { title: "BMI 36", detail: "Obesity diagnosis." },
      { title: "Hepatic steatosis", detail: "On recent abdominal US." },
    ]),
    agentTrace: defaultTrace(),
  },
  // 7. Hassan — drafting (RA, infliximab)
  {
    id: "case-hassan1",
    patientId: "pat-hassan",
    doctorId: "doc-okafor",
    assistantId: "asst-kim",
    hospitalId: "hosp-kaiser",
    treatment: "Infliximab (Remicade) 5 mg/kg IV q8wk",
    diagnosis: "Seropositive rheumatoid arthritis",
    payer: "Aetna",
    denialReason: "Insufficient documentation of step-therapy with biologics.",
    status: "drafting",
    openedAt: "2026-04-15T09:30:00Z",
    updatedAt: "2026-04-22T16:18:00Z",
    chartEvidence: shortEvidence([
      { title: "MTX transaminitis", detail: "AST/ALT 3× ULN, discontinued." },
      { title: "SSZ rash", detail: "Maculopapular eruption, discontinued week 4." },
      { title: "Adalimumab loss of response", detail: "DAS28 returned to 4.9 after initial response." },
    ]),
    agentTrace: defaultTrace(true),
  },
  // 8. Naomi — approved (HER2+ breast, T-DXd)
  {
    id: "case-naomi1",
    patientId: "pat-naomi",
    doctorId: "doc-patel",
    assistantId: "asst-shah",
    hospitalId: "hosp-cedars",
    treatment: "Trastuzumab deruxtecan (Enhertu) 5.4 mg/kg q3wk",
    diagnosis: "HER2+ metastatic breast cancer",
    payer: "Humana",
    denialReason: "Initially flagged as 'experimental.'",
    status: "approved",
    openedAt: "2026-02-11T10:00:00Z",
    updatedAt: "2026-03-04T14:50:00Z",
    chartEvidence: shortEvidence([
      { title: "HER2 IHC 3+", detail: "Confirmed on biopsy." },
      { title: "Progression on T-DM1", detail: "After 4 cycles." },
      { title: "DESTINY-Breast03 evidence", detail: "NCCN category 1." },
    ]),
    agentTrace: defaultTrace(),
  },
  // 9. Maria — sent (second case)
  {
    id: "case-maria2",
    patientId: "pat-maria",
    doctorId: "doc-chen",
    assistantId: "asst-rivera",
    hospitalId: "hosp-ucla",
    treatment: "Continuous glucose monitor (Dexcom G7)",
    diagnosis: "T2DM with CKD",
    payer: "Medicare Advantage",
    status: "sent",
    openedAt: "2026-04-08T10:00:00Z",
    updatedAt: "2026-04-19T11:00:00Z",
    chartEvidence: shortEvidence([
      { title: "Hypoglycemia events", detail: "3 documented in past 90 days." },
      { title: "Insulin therapy", detail: "On basal insulin." },
    ]),
    agentTrace: defaultTrace(),
  },
  // 10. Amelia — approved (second case, migraine prophylaxis)
  {
    id: "case-amelia2",
    patientId: "pat-amelia",
    doctorId: "doc-chen",
    hospitalId: "hosp-ucla",
    treatment: "Erenumab (Aimovig) 70 mg monthly",
    diagnosis: "Chronic migraine",
    payer: "Cigna",
    status: "approved",
    openedAt: "2025-11-14T10:00:00Z",
    updatedAt: "2025-12-02T09:00:00Z",
    chartEvidence: shortEvidence([
      { title: "≥15 headache days/mo", detail: "Documented x 6 mo." },
      { title: "Failed propranolol + amitriptyline", detail: "Trials adequate, ineffective." },
    ]),
    agentTrace: defaultTrace(),
  },
  // 11. David — submitted (second case, follow-up imaging)
  {
    id: "case-david2",
    patientId: "pat-david",
    doctorId: "doc-patel",
    assistantId: "asst-shah",
    hospitalId: "hosp-cedars",
    treatment: "PET-CT for restaging (NSCLC)",
    diagnosis: "Stage IV NSCLC",
    payer: "BCBS",
    status: "submitted",
    openedAt: "2026-04-23T08:30:00Z",
    updatedAt: "2026-04-23T08:30:00Z",
    chartEvidence: shortEvidence([
      { title: "Last imaging > 90 days", detail: "Standard of care for restaging." },
    ]),
    agentTrace: defaultTrace(),
  },
];

// ──────────────────────────────────────────────────────────────────
// Letters (only for cases that have one)
// ──────────────────────────────────────────────────────────────────

const LETTERS: AppealLetter[] = [
  {
    id: "letter-flagship",
    caseId: "case-flagship",
    draftedBy: "asst-rivera",
    content: FLAGSHIP_LETTER_BODY,
    citations: FLAGSHIP_CITATIONS,
    verifierResult: { groundedCount: 12, ungroundedCount: 0 },
    status: "drafting",
    updatedAt: "2026-04-23T09:14:00Z",
  },
  {
    id: "letter-amelia1",
    caseId: "case-amelia1",
    draftedBy: "asst-rivera",
    content: `Dr. Rachel Chen, MD · Endocrinology — UCLA Health\n\nRe: First-level appeal — Galcanezumab denial for Amelia Kowalski (CIG-2247718-04)\n\nThe denial cited unmet step-therapy. Patient has documented intolerance to verapamil (symptomatic bradycardia HR 42), lithium (rising creatinine 1.0 → 1.4), and topiramate (cognitive impairment). Per AHS 2024 guideline, documented intolerance constitutes step-therapy completion.\n\nRequesting reversal and approval of galcanezumab 300 mg monthly.`,
    citations: [
      { id: "c-1", label: "Chart · verapamil bradycardia", sourceType: "chart", sourceRef: "med-verap", text: "Verapamil discontinued 2025-08 for HR 42 bpm.", verified: true },
      { id: "c-2", label: "Chart · lithium creatinine rise", sourceType: "chart", sourceRef: "lab-cr", text: "Cr rose 1.0 → 1.4 over 3 months on lithium.", verified: true },
      { id: "c-3", label: "Literature · AHS 2024 guideline", sourceType: "literature", sourceRef: "ahs-2024", text: "Intolerance to first-line preventives counts as step-therapy completion.", verified: true },
    ],
    verifierResult: { groundedCount: 8, ungroundedCount: 0 },
    status: "ready_to_send",
    updatedAt: "2026-04-22T17:30:00Z",
  },
  {
    id: "letter-robert1",
    caseId: "case-robert1",
    draftedBy: "asst-kim",
    content: `Dr. Linda Okafor, MD · Cardiology — Kaiser West LA\n\nRe: Apixaban appeal — Robert Lee (UHC-552119008)\n\nWarfarin step therapy is satisfied: TTR 47% over 6 months and one minor GI bleed documented. ACC/AHA 2024 AFib guideline preferences DOACs over warfarin in patients with labile INR.\n\nApproved by reviewing medical director on 2026-04-09.`,
    citations: [],
    verifierResult: { groundedCount: 6, ungroundedCount: 0 },
    status: "sent",
    sentAt: "2026-04-09T13:42:00Z",
    updatedAt: "2026-04-09T13:42:00Z",
  },
];

// ──────────────────────────────────────────────────────────────────
// Audit events — flagship gets a full timeline
// ──────────────────────────────────────────────────────────────────

const AUDIT: AuditEvent[] = [
  { id: "ae-1", caseId: "case-flagship", actorId: "doc-chen", actorName: "Dr. Rachel Chen", action: "Submitted prior authorization", timestamp: "2026-04-10T15:22:00Z" },
  { id: "ae-2", caseId: "case-flagship", actorId: "system", actorName: "Aetna Better Health", action: "Denied — cited crit_04 + crit_08 unmet", timestamp: "2026-04-22T11:18:00Z" },
  { id: "ae-3", caseId: "case-flagship", actorId: "asst-rivera", actorName: "Daniel Rivera", action: "Started appeal draft", timestamp: "2026-04-23T08:01:00Z" },
  { id: "ae-4", caseId: "case-flagship", actorId: "system", actorName: "Greenlight orchestrator", action: "Verifier passed — 12/12 claims grounded", timestamp: "2026-04-23T09:14:00Z" },

  { id: "ae-5", caseId: "case-robert1", actorId: "doc-okafor", actorName: "Dr. Linda Okafor", action: "Submitted prior authorization", timestamp: "2026-03-19T10:00:00Z" },
  { id: "ae-6", caseId: "case-robert1", actorId: "system", actorName: "UnitedHealthcare", action: "Denied — step therapy required", timestamp: "2026-03-30T14:00:00Z" },
  { id: "ae-7", caseId: "case-robert1", actorId: "asst-kim", actorName: "Jordan Kim", action: "Drafted appeal", timestamp: "2026-04-04T09:00:00Z" },
  { id: "ae-8", caseId: "case-robert1", actorId: "doc-okafor", actorName: "Dr. Linda Okafor", action: "Sent appeal to insurer", timestamp: "2026-04-09T13:42:00Z" },

  { id: "ae-9", caseId: "case-amelia1", actorId: "doc-chen", actorName: "Dr. Rachel Chen", action: "Submitted prior authorization", timestamp: "2026-04-12T09:00:00Z" },
  { id: "ae-10", caseId: "case-amelia1", actorId: "system", actorName: "Cigna", action: "Denied — step therapy", timestamp: "2026-04-18T13:00:00Z" },
  { id: "ae-11", caseId: "case-amelia1", actorId: "asst-rivera", actorName: "Daniel Rivera", action: "Marked ready for doctor review", timestamp: "2026-04-22T17:30:00Z" },
];

const NOTES: Note[] = [
  {
    id: "note-1",
    patientId: "pat-john",
    authorId: "doc-chen",
    authorName: "Dr. Rachel Chen",
    text: "Reassessed for GLP-1 RA candidacy. No personal/FHx of MTC. Discussed GI side effects, agreed to 0.25 → 0.5 → 1.0 mg titration. PA submitted 4/10.",
    createdAt: "2026-04-10T15:22:00Z",
  },
  {
    id: "note-2",
    patientId: "pat-amelia",
    authorId: "asst-rivera",
    authorName: "Daniel Rivera",
    text: "Confirmed all three step-therapy intolerances are documented in the chart with dates and labs. Letter ready for Dr. Chen review.",
    createdAt: "2026-04-22T17:30:00Z",
  },
];

// ──────────────────────────────────────────────────────────────────
// Public API
// ──────────────────────────────────────────────────────────────────

// Bump this string whenever the seed payload changes meaningfully so the
// localStorage gets re-seeded on the next page load. Note: this wipes
// any user-created accounts and notes — fine for the hackathon demo,
// not what you'd want in production.
const SEED_VERSION = "2026-04-26-citations";

export function seedIfEmpty(): void {
  if (store.seeded.is(SEED_VERSION)) return;

  store.hospitals.replaceAll(HOSPITALS);
  store.users.replaceAll(ALL_USERS as User[]);
  store.cases.replaceAll(CASES);
  store.letters.replaceAll(LETTERS);
  store.audit.replaceAll(AUDIT);
  store.notes.replaceAll(NOTES);

  store.seeded.mark(SEED_VERSION);
}

// Convenience selectors used by demo footers / login hints.
export const SEED_DEMO_PASSWORD = PASS;
export const SEED_DOCTOR_EMAIL = DOCTORS[0].email;
export const SEED_ASSISTANT_EMAIL = ASSISTANTS[0].email;
export const SEED_PATIENT_EMAIL = PATIENTS[0].email;
