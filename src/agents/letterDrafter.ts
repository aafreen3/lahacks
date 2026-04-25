import { anthropic } from "@/lib/anthropic";

interface DrafterInput {
  criteria: string[];
  evidence: Record<string, string>;
  literature: string[];
  denialLetter: string;
  treatment: string;
  payerName: string;
}

export async function letterDrafter(input: DrafterInput): Promise<string> {
  const message = await anthropic.messages.create({
    model: "claude-opus-4-5",
    max_tokens: 4096,
    messages: [
      {
        role: "user",
        content: `You are an expert medical appeal writer. Draft a formal prior authorization appeal letter addressing each denial criterion with chart evidence and literature support.

DENIAL LETTER:
${input.denialLetter}

TREATMENT REQUESTED: ${input.treatment}
PAYER: ${input.payerName}

COVERAGE CRITERIA AND CHART EVIDENCE:
${input.criteria.map((c, i) => `Criterion ${i + 1}: ${c}\nEvidence: ${input.evidence[String(i + 1)] || "See medical records"}`).join("\n\n")}

SUPPORTING LITERATURE:
${input.literature.map((l, i) => `[${i + 1}] ${l}`).join("\n")}

Write a complete professional appeal letter. For every factual claim add an inline citation like [CHART: labs/notes/meds] or [LIT: 1] or [POLICY: criterion #].`,
      },
    ],
  });

  return message.content[0].type === "text" ? message.content[0].text : "";
}
