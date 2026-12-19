interface DocumentNote {
  readonly id: string;
  title: string;
  content: string;
  readonly createdAt: string;
  readonly createdLabel: string;
}

interface WorkspaceState {
  notes: DocumentNote[];
  activeNoteId: string | null;
  searchQuery: string;
}

interface WorkspaceElements {
  noteForm: HTMLFormElement;
  noteTitleInput: HTMLInputElement;
  noteContentInput: HTMLTextAreaElement;
  notesList: HTMLUListElement;
  emptyState: HTMLElement;
  searchInput: HTMLInputElement;
  clearSearchBtn: HTMLButtonElement;
  docCount: HTMLElement;
  newNoteBtn: HTMLButtonElement;
  resetBtn: HTMLButtonElement;
  editorModeBadge: HTMLElement;
  editorMeta: HTMLElement;
  editorStats: HTMLElement;
  saveStatus: HTMLElement;
  formFeedback: HTMLElement;
}

const STORAGE_KEY = "documind.workspace.notes.v1";

function getRequiredElement<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!(element instanceof HTMLElement)) {
    throw new Error(`Required DOM element #${id} was not found.`);
  }
  return element as T;
}

function formatCreatedLabel(date: Date): string {
  const formatted = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric"
  }).format(date);
  return `Created: ${formatted}`;
}

function generateNoteId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `doc-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function isValidNote(value: unknown): value is DocumentNote {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.id === "string" &&
    typeof candidate.title === "string" &&
    typeof candidate.content === "string" &&
    typeof candidate.createdAt === "string" &&
    typeof candidate.createdLabel === "string"
  );
}

function loadNotes(): DocumentNote[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter(isValidNote);
  } catch {
    return [];
  }
}

function persistNotes(notes: readonly DocumentNote[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
  } catch {
    // Storage may be unavailable in restricted browser contexts; continue in memory.
  }
}

function countWords(text: string): number {
  const trimmed = text.trim();
  if (trimmed.length === 0) {
    return 0;
  }
  return trimmed.split(/\s+/).length;
}

function matchesSearch(note: DocumentNote, normalizedQuery: string): boolean {
  if (normalizedQuery.length === 0) {
    return true;
  }
  return (
    note.title.toLowerCase().includes(normalizedQuery) ||
    note.content.toLowerCase().includes(normalizedQuery)
  );
}

function initDocuMindWorkspace(): void {
  const elements: WorkspaceElements = {
    noteForm: getRequiredElement<HTMLFormElement>("note-form"),
    noteTitleInput: getRequiredElement<HTMLInputElement>("note-title"),
    noteContentInput: getRequiredElement<HTMLTextAreaElement>("note-content"),
    notesList: getRequiredElement<HTMLUListElement>("notes-list"),
    emptyState: getRequiredElement<HTMLElement>("empty-state"),
    searchInput: getRequiredElement<HTMLInputElement>("search-input"),
    clearSearchBtn: getRequiredElement<HTMLButtonElement>("clear-search-btn"),
    docCount: getRequiredElement<HTMLElement>("doc-count"),
    newNoteBtn: getRequiredElement<HTMLButtonElement>("new-note-btn"),
    resetBtn: getRequiredElement<HTMLButtonElement>("reset-btn"),
    editorModeBadge: getRequiredElement<HTMLElement>("editor-mode-badge"),
    editorMeta: getRequiredElement<HTMLElement>("editor-meta"),
    editorStats: getRequiredElement<HTMLElement>("editor-stats"),
    saveStatus: getRequiredElement<HTMLElement>("save-status"),
    formFeedback: getRequiredElement<HTMLElement>("form-feedback")
  };

  const state: WorkspaceState = {
    notes: loadNotes(),
    activeNoteId: null,
    searchQuery: ""
  };

  let statusTimerId: number | null = null;

  function showSaveStatus(message: string): void {
    elements.saveStatus.textContent = message;
    if (statusTimerId !== null) {
      window.clearTimeout(statusTimerId);
    }
    statusTimerId = window.setTimeout(() => {
      elements.saveStatus.textContent = "";
      statusTimerId = null;
    }, 2400);
  }

  function setFormFeedback(message: string | null): void {
    if (message === null) {
      elements.formFeedback.textContent = "";
      elements.formFeedback.hidden = true;
      return;
    }
    elements.formFeedback.textContent = message;
    elements.formFeedback.hidden = false;
  }

  function updateEditorStats(): void {
    const content = elements.noteContentInput.value;
    const words = countWords(content);
    const chars = content.length;
    elements.editorStats.textContent = `${words} ${words === 1 ? "word" : "words"} · ${chars} ${chars === 1 ? "char" : "chars"}`;
  }

  function updateEditorHeader(): void {
    const activeNote = state.notes.find((note) => note.id === state.activeNoteId);
    if (activeNote) {
      elements.editorModeBadge.textContent = "Editing Document";
      elements.editorMeta.textContent = activeNote.createdLabel;
    } else {
      elements.editorModeBadge.textContent = "New Document";
      elements.editorMeta.textContent = "Draft not saved yet";
    }
  }

  function resetEditorFields(): void {
    state.activeNoteId = null;
    elements.noteTitleInput.value = "";
    elements.noteContentInput.value = "";
    setFormFeedback(null);
    updateEditorHeader();
    updateEditorStats();
  }

  function startNewNote(): void {
    resetEditorFields();
    renderNotesList();
    elements.noteTitleInput.focus();
  }

  function selectNote(noteId: string): void {
    const targetNote = state.notes.find((note) => note.id === noteId);
    if (!targetNote) {
      return;
    }
    state.activeNoteId = targetNote.id;
    elements.noteTitleInput.value = targetNote.title;
    elements.noteContentInput.value = targetNote.content;
    setFormFeedback(null);
    updateEditorHeader();
    updateEditorStats();
    renderNotesList();
  }

  function deleteNote(noteId: string): void {
    const nextNotes = state.notes.filter((note) => note.id !== noteId);
    if (nextNotes.length === state.notes.length) {
      return;
    }
    state.notes = nextNotes;
    persistNotes(state.notes);

    if (state.activeNoteId === noteId) {
      resetEditorFields();
    }
    renderNotesList();
    showSaveStatus("Document deleted");
  }

  function createDeleteButton(note: DocumentNote): HTMLButtonElement {
    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = "note-delete-btn";
    deleteBtn.setAttribute("aria-label", `Delete ${note.title}`);
    deleteBtn.title = "Delete document";
    deleteBtn.textContent = "×";

    deleteBtn.addEventListener("click", (event: MouseEvent) => {
      event.stopPropagation();
      deleteNote(note.id);
    });

    return deleteBtn;
  }

  function createNoteElement(note: DocumentNote): HTMLLIElement {
    const listItem = document.createElement("li");
    listItem.className = "note-item";
    if (note.id === state.activeNoteId) {
      listItem.classList.add("is-active");
    }
    listItem.dataset.noteId = note.id;
    listItem.tabIndex = 0;

    const body = document.createElement("div");
    body.className = "note-item-body";

    const titleEl = document.createElement("h2");
    titleEl.className = "note-item-title";
    titleEl.textContent = note.title;

    const previewEl = document.createElement("p");
    previewEl.className = "note-item-preview";
    previewEl.textContent = note.content.trim().length > 0 ? note.content : "No content yet";

    const dateEl = document.createElement("span");
    dateEl.className = "note-item-date";
    dateEl.textContent = note.createdLabel;

    body.append(titleEl, previewEl, dateEl);
    listItem.append(body, createDeleteButton(note));

    listItem.addEventListener("click", () => {
      selectNote(note.id);
    });

    listItem.addEventListener("keydown", (event: KeyboardEvent) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        selectNote(note.id);
      }
    });

    return listItem;
  }

  function renderNotesList(): void {
    const normalizedQuery = state.searchQuery.trim().toLowerCase();
    const filteredNotes = state.notes.filter((note) => matchesSearch(note, normalizedQuery));

    elements.clearSearchBtn.hidden = state.searchQuery.length === 0;
    elements.docCount.textContent =
      normalizedQuery.length > 0
        ? `${filteredNotes.length}/${state.notes.length}`
        : String(state.notes.length);

    elements.notesList.replaceChildren();

    if (filteredNotes.length === 0) {
      elements.emptyState.hidden = false;
      return;
    }

    elements.emptyState.hidden = true;
    const fragment = document.createDocumentFragment();
    for (const note of filteredNotes) {
      fragment.appendChild(createNoteElement(note));
    }
    elements.notesList.appendChild(fragment);
  }

  function handleSaveSubmit(event: SubmitEvent): void {
    event.preventDefault();

    const rawTitle = elements.noteTitleInput.value.trim();
    const rawContent = elements.noteContentInput.value.trim();

    if (rawTitle.length === 0 && rawContent.length === 0) {
      setFormFeedback("Please enter a document title or content before saving.");
      elements.noteTitleInput.focus();
      return;
    }

    const resolvedTitle = rawTitle.length > 0 ? rawTitle : "Untitled Document";
    const resolvedContent = elements.noteContentInput.value;

    setFormFeedback(null);

    if (state.activeNoteId !== null) {
      const existing = state.notes.find((note) => note.id === state.activeNoteId);
      if (existing) {
        existing.title = resolvedTitle;
        existing.content = resolvedContent;
        persistNotes(state.notes);
        updateEditorHeader();
        renderNotesList();
        showSaveStatus("Document updated");
        return;
      }
    }

    const now = new Date();
    const newNote: DocumentNote = {
      id: generateNoteId(),
      title: resolvedTitle,
      content: resolvedContent,
      createdAt: now.toISOString(),
      createdLabel: formatCreatedLabel(now)
    };

    state.notes.unshift(newNote);
    state.activeNoteId = newNote.id;

    const normalizedQuery = state.searchQuery.trim().toLowerCase();
    if (normalizedQuery.length > 0 && !matchesSearch(newNote, normalizedQuery)) {
      state.searchQuery = "";
      elements.searchInput.value = "";
    }

    persistNotes(state.notes);
    updateEditorHeader();
    renderNotesList();
    showSaveStatus("Document saved");
  }

  elements.noteForm.addEventListener("submit", handleSaveSubmit);
  elements.newNoteBtn.addEventListener("click", startNewNote);
  elements.resetBtn.addEventListener("click", startNewNote);

  elements.searchInput.addEventListener("input", () => {
    state.searchQuery = elements.searchInput.value;
    renderNotesList();
  });

  elements.clearSearchBtn.addEventListener("click", () => {
    state.searchQuery = "";
    elements.searchInput.value = "";
    renderNotesList();
    elements.searchInput.focus();
  });

  elements.noteTitleInput.addEventListener("input", () => {
    setFormFeedback(null);
  });

  elements.noteContentInput.addEventListener("input", () => {
    setFormFeedback(null);
    updateEditorStats();
  });

  updateEditorHeader();
  updateEditorStats();
  renderNotesList();
}

document.addEventListener("DOMContentLoaded", initDocuMindWorkspace);
