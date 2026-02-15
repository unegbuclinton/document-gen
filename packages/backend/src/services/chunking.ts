export type ChunkResult = {
  chunkText: string;
  startIndex: number;
  endIndex: number;
};

export function chunkText(input: string, chunkSize = 3000, overlap = 0.3): ChunkResult[] {
  const overlapSize = Math.floor(chunkSize * overlap);
  const results: ChunkResult[] = [];

  let start = 0;
  while (start < input.length) {
    const end = Math.min(start + chunkSize, input.length);
    const chunkText = input.slice(start, end);
    results.push({ chunkText, startIndex: start, endIndex: end });
    if (end === input.length) break;
    start = end - overlapSize;
  }

  return results;
}
