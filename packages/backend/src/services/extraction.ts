import fs from "node:fs/promises";
import pdf from "pdf-parse";
import { chunkText } from "./chunking.js";

export async function extractAndChunk(filePath: string) {
  const buffer = await fs.readFile(filePath);
  const parsed = await pdf(buffer);
  const text = parsed.text || "";
  const chunks = chunkText(text);

  return {
    text,
    chunks,
  };
}
