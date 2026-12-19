"use client";

import { useMemo, useState } from "react";
import type { AiActionMode, AiResponsePayload, DocumentDTO } from "@/lib/types";

interface WorkspaceClientProps {
  initialDocuments: DocumentDTO[];
  initialWarning?: string | null;
}

function formatCreatedLabel(isoDate: string): string {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) {
    return "Created: Unknown";
  }
  const formatted = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(parsed);
  return `Created: ${formatted}`;
}

function countWords(text: string): number {
  const trimmed = text.trim();
  if (trimmed.length === 0) {
    return 0;
  }
  return trimmed.split(/\s+/).length;
}

export default function WorkspaceClient({
  initialDocuments,
  initialWarning = null,
}: WorkspaceClientProps) {
  const [documents, setDocuments] = useState<DocumentDTO[]>(initialDocuments);
  const [activeDocId, setActiveDocId] = useState<string | null>(null);
  const [title, setTitle] = useState<string>("");
  const [content, setContent] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");

  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string>("");
  const [formError, setFormError] = useState<string | null>(initialWarning);

  const [question, setQuestion] = useState<string>("");
  const [aiLoadingMode, setAiLoadingMode] = useState<AiActionMode | null>(null);
  const [aiAnswer, setAiAnswer] = useState<string>("");
  const [aiModelUsed, setAiModelUsed] = useState<string>("");
  const [aiLastMode, setAiLastMode] = useState<AiActionMode | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  const activeDocument = useMemo(
    () => documents.find((doc) => doc.id === activeDocId) ?? null,
    [documents, activeDocId]
  );

  const filteredDocuments = useMemo(() => {
    const normalized = searchQuery.trim().toLowerCase();
    if (normalized.length === 0) {
      return documents;
    }
    return documents.filter(
      (doc) =>
        doc.title.toLowerCase().includes(normalized) ||
        doc.content.toLowerCase().includes(normalized)
    );
  }, [documents, searchQuery]);

  const wordCount = useMemo(() => countWords(content), [content]);
  const charCount = content.length;

  function flashStatus(message: string): void {
    setStatusMessage(message);
    window.setTimeout(() => {
      setStatusMessage((current) => (current === message ? "" : current));
    }, 2600);
  }

  function resetEditor(): void {
    setActiveDocId(null);
    setTitle("");
    setContent("");
    setFormError(null);
    setAiAnswer("");
    setAiError(null);
    setAiModelUsed("");
    setAiLastMode(null);
  }

  function handleSelectDocument(doc: DocumentDTO): void {
    setActiveDocId(doc.id);
    setTitle(doc.title);
    setContent(doc.content);
    setFormError(null);
    setAiAnswer("");
    setAiError(null);
    setAiModelUsed("");
    setAiLastMode(null);
  }

  async function handleSaveDocument(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    if (title.trim().length === 0 && content.trim().length === 0) {
      setFormError("Please enter a document title or content before saving.");
      return;
    }

    setIsSaving(true);
    try {
      const isEditing = activeDocId !== null;
      const endpoint = isEditing
        ? `/api/documents/${encodeURIComponent(activeDocId)}`
        : "/api/documents";
      const method = isEditing ? "PATCH" : "POST";

      const response = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, content }),
      });

      const payload = (await response.json()) as {
        document?: DocumentDTO;
        error?: string;
      };

      if (!response.ok || !payload.document) {
        setFormError(payload.error ?? "Failed to save document.");
        return;
      }

      const savedDoc = payload.document;

      if (isEditing) {
        setDocuments((prev) =>
          prev.map((doc) => (doc.id === savedDoc.id ? savedDoc : doc))
        );
        flashStatus("Document updated");
      } else {
        setDocuments((prev) => [savedDoc, ...prev]);
        setActiveDocId(savedDoc.id);
        setTitle(savedDoc.title);
        setContent(savedDoc.content);

        const normalized = searchQuery.trim().toLowerCase();
        if (
          normalized.length > 0 &&
          !savedDoc.title.toLowerCase().includes(normalized) &&
          !savedDoc.content.toLowerCase().includes(normalized)
        ) {
          setSearchQuery("");
        }
        flashStatus("Document saved to PostgreSQL");
      }
    } catch {
      setFormError("Network error while saving document.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDeleteDocument(
    event: React.MouseEvent<HTMLButtonElement>,
    docId: string
  ) {
    event.stopPropagation();
    setFormError(null);
    setDeletingId(docId);

    try {
      const response = await fetch(
        `/api/documents/${encodeURIComponent(docId)}`,
        {
          method: "DELETE",
        }
      );

      const payload = (await response.json()) as {
        deletedId?: string;
        error?: string;
      };

      if (!response.ok) {
        setFormError(payload.error ?? "Failed to delete document.");
        return;
      }

      setDocuments((prev) => prev.filter((doc) => doc.id !== docId));
      if (activeDocId === docId) {
        resetEditor();
      }
      flashStatus("Document deleted");
    } catch {
      setFormError("Network error while deleting document.");
    } finally {
      setDeletingId(null);
    }
  }

  async function runAiAction(mode: AiActionMode) {
    setAiError(null);

    if (content.trim().length === 0) {
      setAiError(
        "Write or select a document with content first so Gemini AI has context."
      );
      return;
    }

    if (mode === "ask" && question.trim().length === 0) {
      setAiError("Enter a question about your document before asking AI.");
      return;
    }

    setAiLoadingMode(mode);
    try {
      const response = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          title,
          content,
          question: mode === "ask" ? question : undefined,
        }),
      });

      const payload = (await response.json()) as Partial<AiResponsePayload> & {
        error?: string;
      };

      if (!response.ok || !payload.answer) {
        setAiError(payload.error ?? "Unable to get a response from Gemini AI.");
        return;
      }

      setAiAnswer(payload.answer);
      setAiModelUsed(payload.model ?? "gemini-3.8-flash");
      setAiLastMode(mode);
    } catch {
      setAiError("Network error while contacting DocuMind AI.");
    } finally {
      setAiLoadingMode(null);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900 md:flex-row">
      {/* Fixed 260px Left Sidebar on desktop, stacked full-width on mobile (< 768px) */}
      <aside
        aria-label="Saved documents sidebar"
        className="flex w-full shrink-0 flex-col border-b border-slate-200 bg-slate-100 md:min-h-screen md:w-[260px] md:border-r md:border-b-0"
      >
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-white px-3.5 py-3.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              aria-hidden="true"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-xs"
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
                <line x1="8" y1="13" x2="16" y2="13" />
                <line x1="8" y1="17" x2="13" y2="17" />
              </svg>
            </span>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-bold tracking-tight text-slate-900">
                DocuMind AI
              </h1>
              <p className="text-[11px] font-medium text-slate-500">
                Cloud Workspace
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={resetEditor}
            className="shrink-0 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 transition hover:border-indigo-500 hover:text-indigo-600"
          >
            + New
          </button>
        </div>

        {/* Live Search Filter */}
        <div className="px-3.5 pt-3 pb-2">
          <label htmlFor="search-input" className="sr-only">
            Search documents
          </label>
          <div className="relative flex items-center">
            <svg
              aria-hidden="true"
              className="pointer-events-none absolute left-2.5 text-slate-400"
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              id="search-input"
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search notes..."
              autoComplete="off"
              className="w-full rounded-md border border-slate-300 bg-white py-1.5 pr-7 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 focus:outline-none"
            />
            {searchQuery.length > 0 && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchQuery("")}
                className="absolute right-1.5 inline-flex h-5 w-5 items-center justify-center rounded-full text-sm text-slate-400 hover:bg-slate-200 hover:text-slate-700"
              >
                &times;
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between px-3.5 pt-1 pb-2">
          <span className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
            Documents
          </span>
          <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
            {searchQuery.trim().length > 0
              ? `${filteredDocuments.length}/${documents.length}`
              : documents.length}
          </span>
        </div>

        <nav
          aria-label="Document list"
          className="max-h-64 flex-1 overflow-y-auto px-2.5 pb-4 md:max-h-none"
        >
          {filteredDocuments.length === 0 ? (
            <div
              role="status"
              aria-live="polite"
              className="mt-1 rounded-lg border border-dashed border-slate-300 bg-white/70 px-3 py-7 text-center"
            >
              <p className="text-xs leading-relaxed text-slate-600">
                No documents found. Create your first note.
              </p>
            </div>
          ) : (
            <ul className="flex flex-col gap-1.5">
              {filteredDocuments.map((doc) => {
                const isActive = doc.id === activeDocId;
                return (
                  <li
                    key={doc.id}
                    onClick={() => handleSelectDocument(doc)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        handleSelectDocument(doc);
                      }
                    }}
                    tabIndex={0}
                    className={`group flex cursor-pointer items-start justify-between gap-2 rounded-lg border p-2.5 shadow-2xs transition ${
                      isActive
                        ? "border-indigo-500 bg-indigo-50"
                        : "border-transparent bg-white hover:border-slate-300"
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <h2 className="truncate text-sm font-semibold text-slate-900">
                        {doc.title}
                      </h2>
                      <p className="mt-0.5 line-clamp-2 text-xs break-words text-slate-600">
                        {doc.content.trim().length > 0
                          ? doc.content
                          : "No content yet"}
                      </p>
                      <span className="mt-1.5 block text-[11px] text-slate-400">
                        {formatCreatedLabel(doc.createdAt)}
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={deletingId === doc.id}
                      aria-label={`Delete ${doc.title}`}
                      title="Delete document"
                      onClick={(event) => handleDeleteDocument(event, doc.id)}
                      className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-sm text-slate-400 transition hover:bg-red-100 hover:text-red-600 focus-visible:bg-red-100 focus-visible:text-red-600 focus-visible:outline-none disabled:opacity-40"
                    >
                      &times;
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </nav>
      </aside>

      {/* Flexible Right Editor + Gemini AI Workspace */}
      <main className="flex min-w-0 flex-1 flex-col bg-white">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3.5 md:px-7">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="rounded-full bg-indigo-100 px-2.5 py-1 text-xs font-semibold text-indigo-700">
              {activeDocument ? "Editing Document" : "New Document"}
            </span>
            <span className="text-xs text-slate-500">
              {activeDocument
                ? formatCreatedLabel(activeDocument.createdAt)
                : "Draft not saved yet"}
            </span>
          </div>
          <span
            role="status"
            aria-live="polite"
            className="text-xs font-semibold text-emerald-700"
          >
            {statusMessage}
          </span>
        </header>

        <div className="flex flex-1 flex-col gap-6 px-4 py-5 md:px-7 md:py-6">
          <form
            onSubmit={handleSaveDocument}
            noValidate
            className="flex w-full max-w-4xl flex-col gap-4"
          >
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="note-title"
                className="text-xs font-semibold tracking-wider text-slate-600 uppercase"
              >
                Title
              </label>
              <input
                id="note-title"
                type="text"
                value={title}
                onChange={(event) => {
                  setTitle(event.target.value);
                  setFormError(null);
                }}
                placeholder="Enter document title..."
                maxLength={140}
                autoComplete="off"
                className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-lg font-semibold text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100 focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="note-content"
                className="text-xs font-semibold tracking-wider text-slate-600 uppercase"
              >
                Content
              </label>
              <textarea
                id="note-content"
                value={content}
                onChange={(event) => {
                  setContent(event.target.value);
                  setFormError(null);
                }}
                placeholder="Write or paste your document content here..."
                rows={9}
                className="min-h-[220px] w-full resize-y rounded-lg border border-slate-300 bg-slate-50 p-3.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100 focus:outline-none"
              />
            </div>

            {formError && (
              <p
                role="alert"
                className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700"
              >
                {formError}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3">
              <span className="text-xs text-slate-500">
                {wordCount} {wordCount === 1 ? "word" : "words"} &middot;{" "}
                {charCount} {charCount === 1 ? "char" : "chars"}
              </span>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={resetEditor}
                  className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
                >
                  Clear
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isSaving ? "Saving..." : "Save Document"}
                </button>
              </div>
            </div>
          </form>

          {/* DocuMind AI Assistant Panel */}
          <section
            aria-label="DocuMind AI Assistant"
            className="w-full max-w-4xl rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 md:p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-indigo-600 text-[11px] font-bold text-white">
                    AI
                  </span>
                  Ask AI / Summarize Document
                </h2>
                <p className="mt-0.5 text-xs text-slate-600">
                  Powered by Google Gemini API using your current document text.
                </p>
              </div>
              <button
                type="button"
                disabled={aiLoadingMode !== null}
                onClick={() => runAiAction("summarize")}
                className="rounded-md bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {aiLoadingMode === "summarize"
                  ? "Summarizing..."
                  : "Summarize Document"}
              </button>
            </div>

            <div className="mt-3.5 flex flex-col gap-2 sm:flex-row">
              <label htmlFor="ai-question-input" className="sr-only">
                Ask a question about your document
              </label>
              <input
                id="ai-question-input"
                type="text"
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    void runAiAction("ask");
                  }
                }}
                placeholder="Ask a question about this document (e.g., What are the key action items?)..."
                className="flex-1 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 focus:outline-none"
              />
              <button
                type="button"
                disabled={aiLoadingMode !== null}
                onClick={() => runAiAction("ask")}
                className="shrink-0 rounded-md border border-indigo-600 bg-white px-4 py-2 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {aiLoadingMode === "ask" ? "Thinking..." : "Ask AI"}
              </button>
            </div>

            {aiError && (
              <p
                role="alert"
                className="mt-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700"
              >
                {aiError}
              </p>
            )}

            {aiAnswer && (
              <div className="mt-3.5 rounded-lg border border-indigo-200 bg-white p-4 shadow-2xs">
                <div className="mb-2 flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
                  <span className="text-xs font-semibold text-indigo-700">
                    {aiLastMode === "summarize"
                      ? "Document Summary"
                      : "AI Answer"}
                  </span>
                  {aiModelUsed && (
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-600">
                      {aiModelUsed}
                    </span>
                  )}
                </div>
                <div className="text-sm leading-relaxed whitespace-pre-wrap text-slate-800">
                  {aiAnswer}
                </div>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
