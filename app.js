"use strict";
const STORAGE_KEY = "documind.workspace.notes.v1";
function getRequiredElement(id) {
    const element = document.getElementById(id);
    if (!(element instanceof HTMLElement)) {
        throw new Error(`Required DOM element #${id} was not found.`);
    }
    return element;
}
function formatCreatedLabel(date) {
    const formatted = new Intl.DateTimeFormat("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric"
    }).format(date);
    return `Created: ${formatted}`;
}
function generateNoteId() {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
        return crypto.randomUUID();
    }
    return `doc-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}
function isValidNote(value) {
    if (typeof value !== "object" || value === null) {
        return false;
    }
    const candidate = value;
    return (typeof candidate.id === "string" &&
        typeof candidate.title === "string" &&
        typeof candidate.content === "string" &&
        typeof candidate.createdAt === "string" &&
        typeof candidate.createdLabel === "string");
}
function loadNotes() {
    try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (!raw) {
            return [];
        }
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) {
            return [];
        }
        return parsed.filter(isValidNote);
    }
    catch {
        return [];
    }
}
function persistNotes(notes) {
    try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
    }
    catch {
        // Storage may be unavailable in restricted browser contexts; continue in memory.
    }
}
function countWords(text) {
    const trimmed = text.trim();
    if (trimmed.length === 0) {
        return 0;
    }
    return trimmed.split(/\s+/).length;
}
function initDocuMindWorkspace() {
    const elements = {
        noteForm: getRequiredElement("note-form"),
        noteTitleInput: getRequiredElement("note-title"),
        noteContentInput: getRequiredElement("note-content"),
        notesList: getRequiredElement("notes-list"),
        docCount: getRequiredElement("doc-count"),
        newNoteBtn: getRequiredElement("new-note-btn"),
        resetBtn: getRequiredElement("reset-btn"),
        editorModeBadge: getRequiredElement("editor-mode-badge"),
        editorMeta: getRequiredElement("editor-meta"),
        editorStats: getRequiredElement("editor-stats"),
        saveStatus: getRequiredElement("save-status"),
        formFeedback: getRequiredElement("form-feedback")
    };
    const state = {
        notes: loadNotes(),
        activeNoteId: null
    };
    let statusTimerId = null;
    function showSaveStatus(message) {
        elements.saveStatus.textContent = message;
        if (statusTimerId !== null) {
            window.clearTimeout(statusTimerId);
        }
        statusTimerId = window.setTimeout(() => {
            elements.saveStatus.textContent = "";
            statusTimerId = null;
        }, 2400);
    }
    function setFormFeedback(message) {
        if (message === null) {
            elements.formFeedback.textContent = "";
            elements.formFeedback.hidden = true;
            return;
        }
        elements.formFeedback.textContent = message;
        elements.formFeedback.hidden = false;
    }
    function updateEditorStats() {
        const content = elements.noteContentInput.value;
        const words = countWords(content);
        const chars = content.length;
        elements.editorStats.textContent = `${words} ${words === 1 ? "word" : "words"} · ${chars} ${chars === 1 ? "char" : "chars"}`;
    }
    function updateEditorHeader() {
        const activeNote = state.notes.find((note) => note.id === state.activeNoteId);
        if (activeNote) {
            elements.editorModeBadge.textContent = "Editing Document";
            elements.editorMeta.textContent = activeNote.createdLabel;
        }
        else {
            elements.editorModeBadge.textContent = "New Document";
            elements.editorMeta.textContent = "Draft not saved yet";
        }
    }
    function startNewNote() {
        state.activeNoteId = null;
        elements.noteTitleInput.value = "";
        elements.noteContentInput.value = "";
        setFormFeedback(null);
        updateEditorHeader();
        updateEditorStats();
        renderNotesList();
        elements.noteTitleInput.focus();
    }
    function selectNote(noteId) {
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
    function createNoteElement(note) {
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
        listItem.append(body);
        listItem.addEventListener("click", () => {
            selectNote(note.id);
        });
        listItem.addEventListener("keydown", (event) => {
            if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                selectNote(note.id);
            }
        });
        return listItem;
    }
    function renderNotesList() {
        elements.notesList.replaceChildren();
        elements.docCount.textContent = String(state.notes.length);
        const fragment = document.createDocumentFragment();
        for (const note of state.notes) {
            fragment.appendChild(createNoteElement(note));
        }
        elements.notesList.appendChild(fragment);
    }
    function handleSaveSubmit(event) {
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
        const newNote = {
            id: generateNoteId(),
            title: resolvedTitle,
            content: resolvedContent,
            createdAt: now.toISOString(),
            createdLabel: formatCreatedLabel(now)
        };
        state.notes.unshift(newNote);
        state.activeNoteId = newNote.id;
        persistNotes(state.notes);
        updateEditorHeader();
        renderNotesList();
        showSaveStatus("Document saved");
    }
    elements.noteForm.addEventListener("submit", handleSaveSubmit);
    elements.newNoteBtn.addEventListener("click", startNewNote);
    elements.resetBtn.addEventListener("click", startNewNote);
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
