# Doc-Gen MVP

Minimal monorepo for PDF upload, chunking, on-demand summary, and RAG-style Q&A.

## Setup

1. Install deps:

```bash
pnpm install
```

2. Create backend env:

```bash
cp packages/backend/.env.example packages/backend/.env
```

3. Run dev servers:

```bash
pnpm dev
```

Frontend runs at `http://localhost:5173`, backend at `http://localhost:4000`.

## API

- `POST /api/documents` (multipart `file`)
- `GET /api/documents/:id`
- `GET /api/documents/:id/chunks`
- `POST /api/documents/:id/summary` `{ instructions }`
- `POST /api/documents/:id/qa` `{ question }`
