import { GoogleGenerativeAI } from "@google/generative-ai";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);

export const anthropic = {
  messages: {
    create: async ({ messages, max_tokens }: any) => {
      const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
      const prompt = messages.map((m: any) => m.content).join("\n");
      const result = await model.generateContent(prompt);
      const text = result.response.text();
      return { content: [{ type: "text", text }] };
    },
  },
};
