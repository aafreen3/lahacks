import { anthropic } from "@/lib/anthropic";

export async function policyReader(payerPolicy: string): Promise<string[]> {
  const message = await anthropic.messages.create({
    model: "claude-opus-4-5",
    max_tokens: 1024,
    messages: [
      {
        role: "user",
        content: `You are a payer policy analyst. Extract all coverage criteria from this insurance policy as a numbered list. Be specific and literal.

POLICY:
${payerPolicy}

Return ONLY a JSON array of strings, each string being one criterion. Example:
["Criterion 1: ...", "Criterion 2: ..."]`,
      },
    ],
  });

  const text = message.content[0].type === "text" ? message.content[0].text : "";
  try {
    return JSON.parse(text);
  } catch {
    return [text];
  }
}
