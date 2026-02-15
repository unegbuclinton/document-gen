import { useMemo, useState, useEffect, useRef } from "react";
import ReactMarkdown from "react-markdown";
import type { Document, SummaryResponse } from "@doc-gen/shared";

const apiBase = import.meta.env.VITE_API_URL || "http://localhost:4000";

export default function App() {
  const [documentId, setDocumentId] = useState<string | null>(null);
  const [documentMeta, setDocumentMeta] = useState<Document | null>(null);
  const [summaryInstructions, setSummaryInstructions] = useState(
    "Provide a concise, non-executive summary of the document in 4-6 sentences.",
  );
  const [question, setQuestion] = useState("");
  const [chatMessages, setChatMessages] = useState<
    { role: "user" | "assistant"; content: string }[]
  >([]);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadingFileName, setUploadingFileName] = useState<string | null>(
    null,
  );
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [isAnswering, setIsAnswering] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const chatWindowRef = useRef<HTMLDivElement>(null);

  const canSummarize = useMemo(() => !!documentId, [documentId]);
  const fileUrl = documentId
    ? `${apiBase}/api/documents/${documentId}/file`
    : null;

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    if (chatWindowRef.current) {
      chatWindowRef.current.scrollTop = chatWindowRef.current.scrollHeight;
    }
  }, [chatMessages, isSummarizing, isAnswering]);

  async function uploadFile(selectedFile: File) {
    setStatus("Uploading and processing...");
    setIsUploading(true);
    setUploadingFileName(selectedFile.name);
    setChatMessages([]);

    const formData = new FormData();
    formData.append("file", selectedFile);

    try {
      const response = await fetch(`${apiBase}/api/documents`, {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        setStatus("Upload failed.");
        return;
      }

      const data = await response.json();
      setDocumentId(data.document_id);
      setStatus("Upload complete.");

      const metaResponse = await fetch(
        `${apiBase}/api/documents/${data.document_id}`,
      );
      if (metaResponse.ok) {
        const meta = await metaResponse.json();
        setDocumentMeta(meta);
      }

      await handleSummary(data.document_id, true);
    } catch (error) {
      console.error("Upload error:", error);
      setStatus("Upload failed. Please try again.");
    } finally {
      setIsUploading(false);
      setUploadingFileName(null);
    }
  }

  async function handleSummary(targetDocumentId?: string, silent = false) {
    const id = targetDocumentId || documentId;
    if (!id) return;

    if (!silent) {
      setStatus("Generating summary...");
    }
    setIsSummarizing(true);

    try {
      const response = await fetch(`${apiBase}/api/documents/${id}/summary`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ instructions: summaryInstructions }),
      });

      if (!response.ok) {
        setStatus("Summary failed.");
        return;
      }

      const data = (await response.json()) as SummaryResponse;
      setChatMessages((prev) => [
        ...prev,
        { role: "assistant", content: data.summary },
      ]);
      setStatus("Summary ready.");
    } catch (error) {
      console.error("Summary error:", error);
      setStatus("Summary failed. Please try again.");
    } finally {
      setIsSummarizing(false);
    }
  }

  async function handleQuestion() {
    if (!documentId || !question) return;

    setStatus("Answering question...");
    setIsAnswering(true);
    const userQuestion = question;
    setChatMessages((prev) => [
      ...prev,
      { role: "user", content: userQuestion },
    ]);
    setQuestion("");

    try {
      const response = await fetch(
        `${apiBase}/api/documents/${documentId}/qa`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ question: userQuestion }),
        },
      );

      if (!response.ok) {
        setStatus("Q&A failed.");
        return;
      }

      const data = await response.json();
      setChatMessages((prev) => [
        ...prev,
        { role: "assistant", content: data.answer },
      ]);
      setStatus("Answer ready.");
    } catch (error) {
      console.error("Q&A error:", error);
      setStatus("Failed to answer question. Please try again.");
    } finally {
      setIsAnswering(false);
    }
  }

  return (
    <div className="app">
      <header>
        <h1>Doc-Gen</h1>
        <p>Upload a PDF to generate a summary and ask questions</p>
      </header>

      <main className="layout">
        <section className="chat-panel">
          <div className="chat-header">
            <h2>Conversation</h2>
            {/* {status && <span className="status">{status}</span>} */}
          </div>
          <div className="chat-window" ref={chatWindowRef}>
            {chatMessages.length === 0 ? (
              <div className="empty-state">
                <svg
                  width="64"
                  height="64"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                >
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                </svg>
                <p>
                  <strong>No document uploaded yet</strong>
                </p>
                <p>
                  Upload a PDF to automatically generate a summary and start
                  asking questions
                </p>
              </div>
            ) : (
              chatMessages.map((message, index) => (
                <div
                  key={`${message.role}-${index}`}
                  className={`chat-bubble ${message.role}`}
                >
                  {message.role === "assistant" && index === 0 && (
                    <div className="message-label">📄 Document Summary</div>
                  )}
                  <ReactMarkdown>{message.content}</ReactMarkdown>
                </div>
              ))
            )}
            {(isSummarizing || isAnswering) && (
              <div className="chat-bubble assistant loading">
                <span className="loader-dot" />
                <span className="loader-dot" />
                <span className="loader-dot" />
              </div>
            )}
          </div>
          <div className="chat-input">
            <input
              type="text"
              placeholder={
                documentMeta
                  ? "Ask a question about the document..."
                  : "Upload a document first"
              }
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  void handleQuestion();
                }
              }}
              disabled={!canSummarize}
            />
            <button
              onClick={handleQuestion}
              disabled={!canSummarize || !question || isAnswering}
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <line x1="22" y1="2" x2="11" y2="13" />
                <polygon points="22 2 15 22 11 13 2 9 22 2" />
              </svg>
            </button>
          </div>
        </section>

        <aside className="sidebar">
          {fileUrl && (
            <section className="panel preview-panel">
              <h2>Document Preview</h2>
              <div className="preview-frame">
                <object data={fileUrl} type="application/pdf">
                  <p>
                    Preview not available.{" "}
                    <a href={fileUrl} target="_blank" rel="noreferrer">
                      Open PDF
                    </a>
                  </p>
                </object>
              </div>
            </section>
          )}

          <section className="panel upload-panel">
            <h2>Upload Document</h2>
            <div
              className={`dropzone ${isUploading ? "is-loading" : ""}`}
              onDragOver={(event) => {
                if (isUploading) return;
                event.preventDefault();
                event.currentTarget.classList.add("dragover");
              }}
              onDragLeave={(event) => {
                if (isUploading) return;
                event.currentTarget.classList.remove("dragover");
              }}
              onDrop={(event) => {
                if (isUploading) return;
                event.preventDefault();
                event.currentTarget.classList.remove("dragover");
                const droppedFile = event.dataTransfer.files?.[0];
                if (droppedFile && droppedFile.type === "application/pdf") {
                  void uploadFile(droppedFile);
                }
              }}
            >
              <input
                type="file"
                accept="application/pdf"
                disabled={isUploading}
                onChange={(event) => {
                  const selected = event.target.files?.[0];
                  if (selected) {
                    void uploadFile(selected);
                  }
                }}
              />
              <div className="dropzone-content">
                <svg
                  width="48"
                  height="48"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="17 8 12 3 7 8" />
                  <line x1="12" y1="3" x2="12" y2="15" />
                </svg>
                <strong>
                  {isUploading
                    ? "Processing document..."
                    : "Drag & drop PDF here"}
                </strong>
                <p>
                  {isUploading
                    ? "Uploading and extracting text."
                    : "or click to browse"}
                </p>
              </div>
            </div>

            {isUploading && uploadingFileName && (
              <div className="upload-progress">
                <div className="upload-progress-header">
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                    <polyline points="14 2 14 8 20 8" />
                  </svg>
                  <span className="upload-progress-filename">
                    {uploadingFileName}
                  </span>
                </div>
                <div className="upload-progress-bar">
                  <div className="upload-progress-fill" />
                </div>
                <div className="upload-progress-status">
                  Processing document...
                </div>
              </div>
            )}

            {documentMeta && (
              <div className="meta">
                <div className="meta-item">
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                    <polyline points="14 2 14 8 20 8" />
                  </svg>
                  <span>{documentMeta.filename}</span>
                </div>
              </div>
            )}

            {documentMeta && (
              <details className="summary-options">
                <summary>Summary Settings</summary>
                <div className="summary-options-content">
                  <label htmlFor="instructions">Custom Instructions</label>
                  <textarea
                    id="instructions"
                    rows={3}
                    value={summaryInstructions}
                    onChange={(event) =>
                      setSummaryInstructions(event.target.value)
                    }
                    placeholder="Enter custom instructions for summary generation..."
                  />
                  <button
                    onClick={() => handleSummary()}
                    disabled={!canSummarize}
                    className="secondary"
                  >
                    Regenerate Summary
                  </button>
                </div>
              </details>
            )}
          </section>
        </aside>
      </main>
    </div>
  );
}
