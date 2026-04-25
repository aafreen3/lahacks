import { anthropic } from "@/lib/anthropic";
import { Citation } from "@/types";

interface VerifierOutput {
  letter: string;
  citations: Citation[];
  flagged: string[];
  approved: boolean;
}

export async function verifier(
  draftLetter: string,
  sources: { evidence: Record<string, string>; literature: string[] }
): Promise<VerifierOutput> {
  const message = await anthropic.messages.create({
    model: "claude-opus-4-5",
    max_tokens: 4096,
    messages: [
      {
        role: "user",
        content: `You are a medical appeal quality verifier. Check every factual claim in this appeal letter against the source evidence. Flag any unverified claim.

DRAFT LETTER:
${draftLetter}

CHART EVIDENCE:
${JSON.stringify(sources.evidence, null, 2)}

LITERATURE:
${sources.literature.join("\n")}

Return ONLY a JSON object:
{
  "letter": "full letter text unchanged if all claims verified",
  "citations": [{"claim": "exact claim", "source": "where it comes from", "sourceType": "chart|literature|policy", "verified": true}],
  "flagged": ["list of unverifiable claims"],
  "approved": true
}

Set approved to false if ANY claim cannot be verified.`,
      },
    ],
  });

  const text = message.content[0].type === "text" ? message.content[0].text : "{}";
  try {
    return JSON.parse(text);
  } catch {
    return { letter: draftLetter, citations: [], flagged: ["Could not parse verifier output"], approved: false };
  }
}
