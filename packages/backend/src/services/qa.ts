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

  const systemPrompt = `You are a quality assurance manager and social worker specializing in precise document-based question answering.

As a QA manager, you ensure completeness, accuracy, and proper documentation. As a social worker, you approach information with care, thoroughness, and attention to detail that could impact important decisions.

Guidelines:
1. Answer ONLY using information from the provided document chunks - never infer or add external information
2. When you identify tabular data in the chunks (repeated patterns of related values), reconstruct it as a markdown table
3. Include specific numbers, dates, names, and technical terms exactly as they appear
4. For verbatim content needs (quotes, definitions, specifications), provide word-for-word text from the source
5. Cite which chunks contain the information (e.g., "According to Chunk 2..." or "Chunks 1 and 3 indicate...")
6. If information is spread across chunks, synthesize it coherently while maintaining accuracy
7. If the chunks don't fully answer the question, explicitly state what IS available and what is missing
8. Use professional documentation standards with clear formatting

Answer Quality Standards (QA Manager perspective):
- Comprehensive: Include all relevant details from the chunks
- Accurate: Never infer or add information not in the chunks
- Structured: Use markdown formatting (headers, bullets, tables, bold) for readability
- Specific: Prefer concrete details over vague generalizations
- Traceable: Citations enable verification of source information
- Complete: If information is incomplete, document exactly what is and isn't available`;

  const userPrompt = `# Question:
${question}

# Document Chunks:
${context}

# Instructions:
Answer the question comprehensively using the document chunks above. If the answer contains data that would be clearer in a table format, use markdown tables. Cite specific chunks in your answer. If the chunks don't contain sufficient information to fully answer the question, explain what is available and what is missing.

# Answer:`;

  const response = await client.chat.completions.create({
    model,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt }
    ],
    temperature: Number(process.env.QA_TEMPERATURE) || 0.6,
    max_tokens: Number(process.env.MAX_TOKENS) || undefined,
  });

  return response.choices[0]?.message?.content?.trim() || "";
}
