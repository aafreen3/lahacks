import { anthropic } from "@/lib/anthropic";

export async function literatureRetriever(
  treatment: string,
  criteria: string[]
): Promise<string[]> {
  const message = await anthropic.messages.create({
    model: "claude-opus-4-5",
    max_tokens: 2048,
    messages: [
      {
        role: "user",
        content: `You are a medical literature specialist. Cite the most relevant clinical evidence and guidelines supporting medical necessity for this treatment.

TREATMENT: ${treatment}
CRITERIA TO SUPPORT: ${criteria.join("; ")}

Return ONLY a JSON array of citation strings, each including study name, authors, journal, year, and key finding. Cite only real well-known studies.
Example: ["KEYNOTE-024 (Reck et al., NEJM 2016): pembrolizumab showed superior PFS vs chemo in PD-L1 >= 50% NSCLC..."]`,
      },
    ],
  });

  const text = message.content[0].type === "text" ? message.content[0].text : "[]";
  try {
    return JSON.parse(text);
  } catch {
    return [];
  }
}
