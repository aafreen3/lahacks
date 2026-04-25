import { anthropic } from "@/lib/anthropic";
import { PatientChart } from "@/types";

export async function clinicalExtractor(
  chart: PatientChart,
  criteria: string[]
): Promise<Record<string, string>> {
  const message = await anthropic.messages.create({
    model: "claude-opus-4-5",
    max_tokens: 2048,
    messages: [
      {
        role: "user",
        content: `You are a clinical documentation specialist. For each coverage criterion, find the exact evidence in the patient chart that satisfies it.

COVERAGE CRITERIA:
${criteria.map((c, i) => `${i + 1}. ${c}`).join("\n")}

PATIENT CHART:
${JSON.stringify(chart, null, 2)}

Return ONLY a JSON object where keys are criterion numbers and values are the supporting chart evidence. Example:
{"1": "Evidence from chart: ...", "2": "No direct evidence found"}`,
      },
    ],
  });

  const text = message.content[0].type === "text" ? message.content[0].text : "{}";
  try {
    return JSON.parse(text);
  } catch {
    return {};
  }
}
