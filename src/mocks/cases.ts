// Case fixtures for the sidebar.
//
// MVP 1: hardcoded list. MVP 2: replace with `db.list_cases()` reads from
// MongoDB. The shape is deliberately the same so the swap is mechanical.

import type { CaseSummary } from "@/types/pipeline";

export const MOCK_CASES: CaseSummary[] = [
  {
    id: "flagship",
    slug: "Flagship",
    patient: { name: "John Sample", age: 54, sex: "M" },
    treatment: "Semaglutide (Ozempic) 1.0 mg weekly",
    payer: "Acme Medicare Advantage",
    status: "drafting",
  },
  {
    id: "case2",
    slug: "Case 2",
    patient: { name: "Sarah Chen", age: 47, sex: "F" },
    treatment: "Semaglutide (Ozempic) 1.0 mg weekly",
    payer: "Cigna",
    status: "ready",
  },
];
