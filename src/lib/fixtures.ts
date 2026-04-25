import { PatientChart } from "@/types";

export const testChart: PatientChart = {
  patient: { age: 61, sex: "F" },
  diagnoses: ["C34.11 - Non-small cell carcinoma of right upper lobe, stage IIIA"],
  labs: [
    { name: "PD-L1 TPS", value: "68%", date: "2024-11-01" },
    { name: "EGFR mutation", value: "Negative", date: "2024-11-01" },
    { name: "ALK rearrangement", value: "Negative", date: "2024-11-01" },
  ],
  medications: [
    "Carboplatin AUC 6 - completed 6 cycles (2024-06 to 2024-10)",
    "Paclitaxel 200mg/m² - completed 6 cycles (2024-06 to 2024-10)",
  ],
  notes: [
    "Oncologist note 2024-11-15: Patient completed platinum doublet chemotherapy. Restaging CT shows disease progression with new mediastinal lymphadenopathy. PD-L1 expression 68%. Recommending pembrolizumab monotherapy.",
    "Radiology 2024-11-10: CT chest shows interval increase in right hilar mass and new 1.2cm paratracheal lymph node.",
  ],
};

export const testDenial = {
  treatment: "Pembrolizumab (Keytruda) 200mg IV every 3 weeks",
  denialLetter: `Date: 2024-11-20
Patient: Jane Doe
Claim #: 2024-BCB-998812

NOTICE OF ADVERSE BENEFIT DETERMINATION

We have reviewed your request for Pembrolizumab (Keytruda) and determined this 
does not meet medical necessity criteria under plan policy MP-4.2.1.

Reason for denial: Per our oncology coverage guidelines, pembrolizumab monotherapy 
requires documented failure of at least one prior line of platinum-based chemotherapy 
AND PD-L1 TPS >= 50% for first-line use, OR PD-L1 TPS >= 1% for second-line use.
The submitted documentation does not clearly establish prior treatment failure.

You have the right to appeal this decision within 180 days.`,
  payerPolicy: `BlueCross BlueShield Oncology Policy MP-4.2.1 - Pembrolizumab (Keytruda)

Coverage criteria for Non-Small Cell Lung Cancer:
1. Histologically confirmed NSCLC
2. ECOG performance status 0-2
3. No actionable EGFR or ALK genomic tumor aberrations
4. PD-L1 TPS >= 1% (second line) or >= 50% (first line monotherapy)
5. Documented progression on or after platinum-containing chemotherapy
6. No prior anti-PD-1 or anti-PD-L1 therapy

Documentation required: pathology report, biomarker testing, prior treatment records 
with dates and cycles completed, most recent imaging showing progression.`,
  payerName: "BlueCross BlueShield",
};
