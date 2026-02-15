import OpenAI from "openai";
import { embeded_instructions } from "../utils/summary.js";

export async function generateSummary(options: {
  instructions: string;
  chunks: { chunkText: string }[];
  model: string;
  apiKey: string;
}) {
  const { instructions, chunks, model, apiKey } = options;
  const client = new OpenAI({ apiKey });

  const user_instructions = instructions ? instructions : embeded_instructions;
  const context = chunks
    .map((chunk, index) => `Chunk ${index + 1}:\n${chunk.chunkText}`)
    .join("\n\n");

  const systemPrompt =
    "You are a helpful assistant. Produce a non-executive summary based on the provided document content.";

  const userPrompt = `Instructions:\n${user_instructions}\n\nDocument Content:\n${context}`;

  const response = await client.chat.completions.create({
    model,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ],
    temperature: 0.2,
  });
  return response.choices[0]?.message?.content?.trim() || "";
}
