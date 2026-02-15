import "dotenv/config";
import express, { type Request, type Response } from "express";
import cors from "cors";
import multer from "multer";
import path from "node:path";
import fs from "node:fs";
import { randomUUID } from "node:crypto";
import { db } from "./db.js";
import { extractAndChunk } from "./services/extraction.js";
import { generateSummary } from "./services/summary.js";
import { answerQuestion, rankChunks } from "./services/qa.js";

const app = express();
const port = Number(process.env.PORT || 4000);
const uploadsDir = path.resolve("./uploads");

if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

app.use(cors());
app.use(express.json({ limit: "2mb" }));
app.use("/uploads", express.static(uploadsDir));

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (_req, file, cb) => {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    const ext = path.extname(file.originalname);
    cb(null, `${file.fieldname}-${uniqueSuffix}${ext}`);
  },
});

const upload = multer({ storage });

type MulterRequest = Request & { file?: Express.Multer.File };

app.get("/", (_req: Request, res: Response) => {
  res.json("Welcome to my app");
});
app.post(
  "/api/documents",
  upload.single("file"),
  async (req: MulterRequest, res: Response) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No file uploaded" });
      }

      const filePath = req.file.path;
      const filename = req.file.originalname;
      const createdAt = new Date().toISOString();
      const documentId = randomUUID();

      const { chunks } = await extractAndChunk(filePath);

      const insertDoc = db.prepare(
        "INSERT INTO documents (id, filename, path, created_at) VALUES (?, ?, ?, ?)",
      );
      const insertChunk = db.prepare(
        "INSERT INTO chunks (id, document_id, chunk_text, start_index, end_index) VALUES (?, ?, ?, ?, ?)",
      );

      const transaction = db.transaction(() => {
        insertDoc.run(documentId, filename, filePath, createdAt);
        for (const chunk of chunks) {
          insertChunk.run(
            randomUUID(),
            documentId,
            chunk.chunkText,
            chunk.startIndex,
            chunk.endIndex,
          );
        }
      });

      transaction();

      return res.json({ document_id: documentId });
    } catch (error) {
      return res.status(500).json({ error: "Failed to process document" });
    }
  },
);

app.get("/api/documents/:id/file", (req, res) => {
  const documentId = req.params.id;
  const doc = db
    .prepare("SELECT id, filename, path FROM documents WHERE id = ?")
    .get(documentId) as
    | { id: string; filename: string; path: string }
    | undefined;

  if (!doc) {
    return res.status(404).json({ error: "Document not found" });
  }

  if (!fs.existsSync(doc.path)) {
    return res.status(404).json({ error: "File not found on disk" });
  }

  res.setHeader("Content-Type", "application/pdf");
  res.setHeader(
    "Content-Disposition",
    `inline; filename="${doc.filename}"`,
  );
  return res.sendFile(path.resolve(doc.path));
});

app.get("/api/documents/:id", (req, res) => {
  const documentId = req.params.id;
  const doc = db
    .prepare(
      "SELECT id, filename, path, created_at FROM documents WHERE id = ?",
    )
    .get(documentId) as
    | { id: string; filename: string; path: string; created_at: string }
    | undefined;

  if (!doc) {
    return res.status(404).json({ error: "Document not found" });
  }

  const countRow = db
    .prepare("SELECT COUNT(*) as count FROM chunks WHERE document_id = ?")
    .get(documentId) as { count: number } | undefined;
  const chunkCount = countRow?.count ?? 0;

  return res.json({
    id: doc.id,
    filename: doc.filename,
    createdAt: doc.created_at,
    chunkCount,
    fileKey: path.basename(doc.path),
  });
});

app.get("/api/documents/:id/chunks", (req, res) => {
  const documentId = req.params.id;
  const chunks = db
    .prepare(
      "SELECT id, document_id as documentId, chunk_text as chunkText, start_index as startIndex, end_index as endIndex FROM chunks WHERE document_id = ? ORDER BY start_index ASC",
    )
    .all(documentId) as {
    id: string;
    documentId: string;
    chunkText: string;
    startIndex: number;
    endIndex: number;
  }[];

  return res.json({ chunks });
});

app.post("/api/documents/:id/summary", async (req, res) => {
  const documentId = req.params.id;
  const instructions = req.body?.instructions;

  if (!instructions || typeof instructions !== "string") {
    return res.status(400).json({ error: "Missing instructions" });
  }

  const chunks = db
    .prepare(
      "SELECT chunk_text as chunkText FROM chunks WHERE document_id = ? ORDER BY start_index ASC",
    )
    .all(documentId) as { chunkText: string }[];

  if (chunks.length === 0) {
    return res.status(404).json({ error: "Document not found or no chunks" });
  }

  const apiKey = process.env.OPENAI_API_KEY;
  const model = process.env.OPENAI_MODEL || "gpt-4";

  if (!apiKey) {
    return res.status(500).json({ error: "OPENAI_API_KEY not configured" });
  }

  try {
    const summary = await generateSummary({
      instructions,
      chunks,
      model,
      apiKey,
    });

    return res.json({ summary });
  } catch (error) {
    console.error("Summary generation error:", error);
    return res.status(500).json({ error: "Failed to generate summary" });
  }
});

app.post("/api/documents/:id/qa", async (req, res) => {
  const documentId = req.params.id;
  const question = req.body?.question;

  if (!question || typeof question !== "string") {
    return res.status(400).json({ error: "Missing question" });
  }

  const chunks = db
    .prepare(
      "SELECT id, chunk_text as chunkText FROM chunks WHERE document_id = ?",
    )
    .all(documentId) as { id: string; chunkText: string }[];

  if (chunks.length === 0) {
    return res.status(404).json({ error: "Document not found or no chunks" });
  }

  const ranked = rankChunks(question, chunks).slice(0, 4);

  const apiKey = process.env.OPENAI_API_KEY;
  const model = process.env.OPENAI_MODEL || "gpt-4";

  if (!apiKey) {
    return res.status(500).json({ error: "OPENAI_API_KEY not configured" });
  }

  try {
    const answer = await answerQuestion({
      question,
      chunks: ranked,
      model,
      apiKey,
    });

    const qaId = randomUUID();
    db.prepare(
      "INSERT INTO qa (id, document_id, question, answer, created_at) VALUES (?, ?, ?, ?, ?)",
    ).run(qaId, documentId, question, answer, new Date().toISOString());

    return res.json({
      answer,
      used_chunk_ids: ranked.map((chunk) => chunk.id),
    });
  } catch (error) {
    return res.status(500).json({ error: "Failed to answer question" });
  }
});

app.listen(port, () => {
  // eslint-disable-next-line no-console
  console.log(`Backend running on http://localhost:${port}`);
});
