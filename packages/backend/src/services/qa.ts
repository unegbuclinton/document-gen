import OpenAI from "openai";

function tokenize(text: string) {
  return text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 2);
}

export function rankChunks(question: string, chunks: { id: string; chunkText: string }[]) {
  const terms = new Set(tokenize(question));
  const scored = chunks.map((chunk) => {
    const chunkTokens = tokenize(chunk.chunkText);
    let score = 0;
    for (const token of chunkTokens) {
      if (terms.has(token)) score += 1;
    }
    return { ...chunk, score };
  });

  return scored.sort((a, b) => b.score - a.score);
}

export async function answerQuestion(options: {
  question: string;
  chunks: { id: string; chunkText: string }[];
  model: string;
  apiKey: string;
}) {
  const { question, chunks, model, apiKey } = options;
  const client = new OpenAI({ apiKey });

  const context = chunks
    .map((chunk) => `Chunk ${chunk.id}:\n${chunk.chunkText}`)
    .join("\n\n");

  const systemPrompt =
    "You are a helpful assistant. Answer the user's question using only the provided document chunks.";

  const userPrompt = `Question:\n${question}\n\nDocument Chunks:\n${context}`;

  const response = await client.chat.completions.create({
    model,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt }
    ],
    temperature: 0.2
  });

  return response.choices[0]?.message?.content?.trim() || "";
}
