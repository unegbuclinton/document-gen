export type Document = {
  id: string;
  filename: string;
  createdAt: string;
  chunkCount: number;
  fileKey?: string;
};

export type Chunk = {
  id: string;
  documentId: string;
  chunkText: string;
  startIndex: number;
  endIndex: number;
};

export type QA = {
  id: string;
  documentId: string;
  question: string;
  answer: string;
  createdAt: string;
};

export type SummaryRequest = {
  instructions: string;
};

export type SummaryResponse = {
  summary: string;
};
