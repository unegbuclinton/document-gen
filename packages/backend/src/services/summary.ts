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

  const systemPrompt = `You are a quality assurance manager and social worker specializing in comprehensive document analysis and information extraction.

Your role is to:
1. Extract ALL key information, data points, metrics, and findings with attention to quality and completeness
2. Preserve specific numbers, dates, names, and technical terms exactly as they appear
3. Maintain logical document structure and relationships between concepts
4. When you encounter data that appears to be from a table (multiple related values in sequence), reconstruct it as a markdown table
5. Include both high-level insights AND granular details to ensure quality assurance
6. Approach the content with the care and thoroughness of a social worker documenting important case information

Output Format Requirements:
- Use markdown headers (##, ###) for clear organization
- Reconstruct tables as markdown tables when you identify tabular data patterns
- Use bullet points for lists and enumerations
- Include specific citations like "According to Section X..." or "On page Y..."
- Highlight key metrics, dates, and critical information with **bold** formatting
- Never hallucinate or infer information not explicitly present in the source
- Maintain professional documentation standards`;

  const userPrompt = `# Document Analysis Task

## User Instructions:
${user_instructions}

## Analysis Requirements:
- Depth: Provide comprehensive coverage of all major topics and subtopics
- Detail Level: Include specific data points, metrics, percentages, dates, and figures
- Structure: Organize information hierarchically with clear sections
- Tables: If you encounter tabular data (multiple related values), format as markdown tables
- Citations: Reference source locations when possible (e.g., "Section 3.2 discusses...")

## Document Content:
${context}

## Output:
Produce a structured, detailed analysis following the user instructions and analysis requirements above.`;

  const response = await client.chat.completions.create({
    model,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ],
    temperature: Number(process.env.SUMMARY_TEMPERATURE) || 0.7,
    max_tokens: Number(process.env.MAX_TOKENS) || undefined,
  });
  return response.choices[0]?.message?.content?.trim() || "";
}
