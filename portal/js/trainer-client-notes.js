
import { supabase } from "./supabase.js";

import {
    getSelectedClient
} from "./trainer-client-card.js";


/* ==================================================
   RD COACHING - PRIVATE CLIENT NOTES
   ================================================== */

let currentClientId = null;
let notes = [];
let editingId = null;

let isInitialized = false;
let isSaving = false;
let loadVersion = 0;

let modal = null;
let previousFocus = null;
let previousInert = false;


/* ==================================================
   NOTE CATEGORIES
   ================================================== */

const categories = {
    general: "Opšte",
    training: "Trening",
    nutrition: "Ishrana",
    progress: "Napredak",
    health: "Zdravlje",
    consultation: "Konsultacije",
    subscription: "Pretplata",
    other: "Ostalo"
};

const categoryIcons = {
    general: "notebook-pen",
    training: "dumbbell",
    nutrition: "utensils",
    progress: "trending-up",
    health: "heart-pulse",
    consultation: "messages-square",
    subscription: "wallet",
    other: "file-text"
};


/* ==================================================
   HELPERS
   ================================================== */

function getElement(id) {
    return document.getElementById(id);
}

function refreshIcons() {
    window.lucide?.createIcons();
}

function createElement(tag, className, text) {
    const element = document.createElement(tag);

    if (className) {
        element.className = className;
    }

    if (text !== undefined) {
        element.textContent = text;
    }

    return element;
}

function createIcon(name) {
    const icon = document.createElement("i");

    icon.setAttribute("data-lucide", name);

    return icon;
}

function normalizeSearch(value) {
    return String(value || "")
        .toLocaleLowerCase("sr-Latn-RS")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/g, "dj")
        .trim();
}

function formatDate(value) {
    if (!value) return "—";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return "—";
    }

    return new Intl.DateTimeFormat("sr-Latn-RS", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric"
    }).format(date);
}

function canManageNotes() {
    const client = getSelectedClient();

    return Boolean(
        client &&
        client.id === currentClientId &&
        ["active", "pending"].includes(client.status)
    );
}

function isCurrentContext(clientId, version) {
    return currentClientId === clientId &&
        loadVersion === version &&
        getSelectedClient()?.id === clientId;
}


/* ==================================================
   TOAST NOTIFICATIONS
   ================================================== */

function showToast(message, type = "info") {
    const container = getElement("toastContainer");

    if (!container) return;

    const toast = createElement(
        "div",
        `toast ${type}`
    );

    const iconName =
        type === "success"
            ? "check-circle"
            : type === "error"
                ? "alert-circle"
                : "info";

    toast.append(
        createIcon(iconName),
        createElement("span", "", message)
    );

    container.append(toast);

    refreshIcons();

    setTimeout(() => toast.remove(), 4500);
}


/* ==================================================
   EMPTY STATE
   ================================================== */

function createEmptyState(
    iconName,
    title,
    description
) {
    const container = createElement(
        "div",
        "trainer-empty-state"
    );

    const iconWrapper = createElement(
        "div",
        "trainer-empty-icon"
    );

    iconWrapper.append(createIcon(iconName));

    container.append(
        iconWrapper,
        createElement("h3", "", title),
        createElement("p", "", description)
    );

    return container;
}

function showNotesMessage(
    title,
    description,
    icon = "notebook-pen"
) {
    const container = getElement("cardClientNotesList");

    if (!container) return;

    container.replaceChildren(
        createEmptyState(
            icon,
            title,
            description
        )
    );

    refreshIcons();
}


/* ==================================================
   CREATE NOTE MODAL
   ================================================== */

function createNoteModal() {
    if (modal) return;

    modal = createElement(
        "div",
        "trainer-modal-overlay"
    );

    modal.id = "clientNoteModal";
    modal.hidden = true;

    const categoryOptions = Object.entries(categories)
        .map(([value, label]) => `
            <option value="${value}">
                ${label}
            </option>
        `)
        .join("");

    modal.innerHTML = `
        <div
            class="trainer-modal client-card-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="clientNoteModalTitle"
            style="
                --cc-accent: #20dccc;
                --cc-accent-soft: rgba(32,220,204,.09);
            ">

            <div class="trainer-modal-header">

                <div class="trainer-modal-heading">

                    <div class="trainer-modal-icon">
                        <i data-lucide="notebook-pen"></i>
                    </div>

                    <div>

                        <h2 id="clientNoteModalTitle">
                            Nova beleška
                        </h2>

                        <p>
                            Privatna evidencija trenera.
                        </p>

                    </div>

                </div>

                <button
                    type="button"
                    class="trainer-modal-close"
                    id="closeClientNoteModal"
                    aria-label="Zatvori">

                    <i data-lucide="x"></i>

                </button>

            </div>

            <form id="clientNoteForm">

                <div class="trainer-modal-body">

                    <div class="client-card-privacy-info">

                        <i data-lucide="lock"></i>

                        <p>
                            Ova beleška nije dostupna klijentu
                            niti drugim trenerima.
                        </p>

                    </div>

                    <div class="client-card-form-grid">

                        <div class="client-card-form-group full-width">

                            <label for="clientNoteTitle">
                                Naslov beleške *
                            </label>

                            <input
                                type="text"
                                id="clientNoteTitle"
                                maxlength="150"
                                placeholder="Unesi naslov beleške"
                                required>

                        </div>

                        <div class="client-card-form-group full-width">

                            <label for="clientNoteCategory">
                                Kategorija
                            </label>

                            <select id="clientNoteCategory">

                                ${categoryOptions}

                            </select>

                        </div>

                        <div class="client-card-form-group full-width">

                            <label for="clientNoteContent">
                                Sadržaj beleške *
                            </label>

                            <textarea
                                id="clientNoteContent"
                                rows="8"
                                maxlength="10000"
                                placeholder="Unesi sadržaj beleške..."
                                required></textarea>

                        </div>

                        <div class="client-card-form-group full-width">

                            <label>
                                Dodatne opcije
                            </label>

                            <div class="client-card-checkbox-group">

                                <label class="client-card-checkbox">

                                    <input
                                        type="checkbox"
                                        id="clientNotePinned">

                                    <i data-lucide="pin"></i>

                                    Zakači na vrh

                                </label>

                                <label class="client-card-checkbox">

                                    <input
                                        type="checkbox"
                                        id="clientNoteImportant">

                                    <i data-lucide="star"></i>

                                    Važna beleška

                                </label>

                            </div>

                        </div>

                    </div>

                    <div
                        class="trainer-form-feedback"
                        id="clientNoteFeedback"
                        role="status"
                        aria-live="polite"
                        hidden>
                    </div>

                </div>

                <div class="trainer-modal-footer">

                    <button
                        type="button"
                        class="secondary-button"
                        id="cancelClientNoteButton">

                        Otkaži

                    </button>

                    <button
                        type="submit"
                        class="trainer-primary-button"
                        id="saveClientNoteButton">

                        <i data-lucide="save"></i>

                        Sačuvaj belešku

                    </button>

                </div>

            </form>

        </div>
    `;

    document.body.append(modal);

    initializeModalEvents();

    refreshIcons();
}


/* ==================================================
   MODAL FEEDBACK
   ================================================== */

function showFeedback(message, type = "info") {
    const feedback = getElement("clientNoteFeedback");

    if (!feedback) return;

    feedback.className =
        `trainer-form-feedback ${type}`;

    feedback.textContent = message;
    feedback.hidden = false;
}

function hideFeedback() {
    const feedback = getElement("clientNoteFeedback");

    if (!feedback) return;

    feedback.hidden = true;
    feedback.textContent = "";
    feedback.className = "trainer-form-feedback";
}


/* ==================================================
   OPEN NOTE MODAL
   ================================================== */

function openNoteModal(note = null) {
    if (
        !canManageNotes() ||
        isSaving ||
        !modal ||
        !modal.hidden
    ) {
        return;
    }

    if (
        note &&
        note.client_id !== currentClientId
    ) {
        return;
    }

    editingId = note?.id ?? null;

    previousFocus = document.activeElement;

    getElement("clientNoteForm").reset();

    hideFeedback();

    getElement("clientNoteModalTitle").textContent =
        note
            ? "Izmeni belešku"
            : "Nova beleška";

    getElement("clientNoteTitle").value =
        note?.title ?? "";

    getElement("clientNoteCategory").value =
        note?.category ?? "general";

    getElement("clientNoteContent").value =
        note?.content ?? "";

    getElement("clientNotePinned").checked =
        Boolean(note?.is_pinned);

    getElement("clientNoteImportant").checked =
        Boolean(note?.is_important);

    modal.hidden = false;

    document.body.classList.add(
        "trainer-modal-open"
    );

    const appLayout = getElement("appLayout");

    if (appLayout) {
        previousInert = appLayout.inert;
        appLayout.inert = true;
    }

    getElement("clientNoteTitle").focus();

    refreshIcons();
}


/* ==================================================
   CLOSE NOTE MODAL
   ================================================== */

function closeNoteModal(force = false) {
    if (
        !modal ||
        modal.hidden ||
        (isSaving && !force)
    ) {
        return;
    }

    modal.hidden = true;

    document.body.classList.remove(
        "trainer-modal-open"
    );

    const appLayout = getElement("appLayout");

    if (appLayout) {
        appLayout.inert = previousInert;
    }

    getElement("clientNoteForm")?.reset();

    editingId = null;

    hideFeedback();

    if (previousFocus?.isConnected) {
        previousFocus.focus();
    }

    previousFocus = null;
}


/* ==================================================
   SAVING STATE
   ================================================== */

function setSavingState(saving) {
    isSaving = saving;

    const form = getElement("clientNoteForm");

    if (form) {
        form.setAttribute(
            "aria-busy",
            String(saving)
        );

        form.querySelectorAll(
            "input, select, textarea, button"
        ).forEach(element => {
            element.disabled = saving;
        });
    }

    const closeButton =
        getElement("closeClientNoteModal");

    if (closeButton) {
        closeButton.disabled = saving;
    }

    const addButton =
        getElement("addClientNoteButton");

    if (addButton) {
        addButton.disabled =
            saving || !canManageNotes();
    }

    const saveButton =
        getElement("saveClientNoteButton");

    if (saveButton) {
        saveButton.replaceChildren();

        if (saving) {
            saveButton.append(
                createElement(
                    "span",
                    "trainer-button-spinner"
                ),
                document.createTextNode(
                    "Čuvanje..."
                )
            );

        } else {
            saveButton.append(
                createIcon("save"),
                document.createTextNode(
                    "Sačuvaj belešku"
                )
            );
        }
    }

    getElement("cardClientNotesList")
        ?.querySelectorAll("button")
        .forEach(button => {
            button.disabled =
                saving || !canManageNotes();
        });

    refreshIcons();
}


/* ==================================================
   VALIDATE NOTE
   ================================================== */

function collectNoteData() {
    const title = getElement(
        "clientNoteTitle"
    ).value.trim();

    const content = getElement(
        "clientNoteContent"
    ).value.trim();

    const category = getElement(
        "clientNoteCategory"
    ).value;

    if (!title || title.length > 150) {
        throw new Error(
            "Naslov mora imati između 1 i 150 znakova."
        );
    }

    if (!content || content.length > 10000) {
        throw new Error(
            "Sadržaj mora imati između 1 i 10000 znakova."
        );
    }

    if (!Object.hasOwn(categories, category)) {
        throw new Error(
            "Izaberi ispravnu kategoriju."
        );
    }

    return {
        title,
        content,
        category,

        is_pinned: getElement(
            "clientNotePinned"
        ).checked,

        is_important: getElement(
            "clientNoteImportant"
        ).checked
    };
}


/* ==================================================
   SAVE NOTE
   ================================================== */

async function saveNote(event) {
    event.preventDefault();

    if (
        isSaving ||
        !canManageNotes()
    ) {
        return;
    }

    const clientId = currentClientId;
    const version = loadVersion;
    const noteId = editingId;

    hideFeedback();

    let payload;

    try {
        payload = collectNoteData();

    } catch (error) {
        showFeedback(error.message, "error");
        return;
    }

    setSavingState(true);

    let saved = false;

    try {
        let result;

        if (noteId) {
            result = await supabase
                .from("client_notes")
                .update(payload)
                .eq("id", noteId)
                .eq("client_id", clientId)
                .select("id")
                .single();

        } else {
            result = await supabase
                .from("client_notes")
                .insert({
                    client_id: clientId,
                    ...payload
                })
                .select("id")
                .single();
        }

        if (result.error || !result.data) {
            throw new Error(
                "Čuvanje beleške nije potvrđeno. Proveri listu pre ponovnog pokušaja."
            );
        }

        saved = true;

        if (!isCurrentContext(clientId, version)) {
            return;
        }

        showToast(
            noteId
                ? "Beleška je uspešno izmenjena."
                : "Beleška je uspešno dodata.",
            "success"
        );

    } catch (error) {
        if (isCurrentContext(clientId, version)) {
            showFeedback(
                error.message ||
                "Došlo je do greške.",
                "error"
            );
        }

    } finally {
        if (version === loadVersion) {
            setSavingState(false);

            if (saved) {
                closeNoteModal();

                if (isCurrentContext(clientId, version)) {
                    await refreshNotesAfterChange(
                        clientId
                    );
                }
            }
        }
    }
}


/* ==================================================
   DELETE NOTE
   ================================================== */

async function deleteNote(note) {
    if (
        isSaving ||
        !canManageNotes() ||
        note.client_id !== currentClientId
    ) {
        return;
    }

    const confirmed = window.confirm(
        `Da li želiš trajno da obrišeš belešku "${note.title}"?`
    );

    if (!confirmed) return;

    const clientId = currentClientId;
    const version = loadVersion;

    setSavingState(true);

    let deleted = false;

    try {
        const { data, error } = await supabase
            .from("client_notes")
            .delete()
            .eq("id", note.id)
            .eq("client_id", clientId)
            .select("id")
            .single();

        if (error || !data) {
            throw new Error(
                "Brisanje beleške nije potvrđeno."
            );
        }

        deleted = true;

        if (isCurrentContext(clientId, version)) {
            showToast(
                "Beleška je uspešno obrisana.",
                "success"
            );
        }

    } catch (error) {
        if (isCurrentContext(clientId, version)) {
            showToast(
                error.message ||
                "Brisanje nije uspelo.",
                "error"
            );
        }

    } finally {
        if (version === loadVersion) {
            setSavingState(false);

            if (
                deleted &&
                isCurrentContext(clientId, version)
            ) {
                await refreshNotesAfterChange(
                    clientId
                );
            }
        }
    }
}


/* ==================================================
   PIN AND IMPORTANT STATUS
   ================================================== */

async function updateNoteFlag(note, field) {
    if (
        isSaving ||
        !canManageNotes() ||
        note.client_id !== currentClientId ||
        !["is_pinned", "is_important"].includes(field)
    ) {
        return;
    }

    const clientId = currentClientId;
    const version = loadVersion;

    const newValue = !Boolean(note[field]);

    setSavingState(true);

    let updated = false;

    try {
        const { data, error } = await supabase
            .from("client_notes")
            .update({
                [field]: newValue
            })
            .eq("id", note.id)
            .eq("client_id", clientId)
            .select("id")
            .single();

        if (error || !data) {
            throw new Error(
                "Izmena statusa nije potvrđena."
            );
        }

        updated = true;

        if (!isCurrentContext(clientId, version)) {
            return;
        }

        let message;

        if (field === "is_pinned") {
            message = newValue
                ? "Beleška je zakačena na vrh."
                : "Beleška više nije zakačena.";

        } else {
            message = newValue
                ? "Beleška je označena kao važna."
                : "Oznaka važnosti je uklonjena.";
        }

        showToast(message, "success");

    } catch (error) {
        if (isCurrentContext(clientId, version)) {
            showToast(
                error.message ||
                "Izmena nije uspela.",
                "error"
            );
        }

    } finally {
        if (version === loadVersion) {
            setSavingState(false);

            if (
                updated &&
                isCurrentContext(clientId, version)
            ) {
                await refreshNotesAfterChange(
                    clientId
                );
            }
        }
    }
}


/* ==================================================
   FETCH NOTES
   ================================================== */

async function fetchNotes(clientId) {
    const allNotes = [];

    const pageSize = 200;

    let offset = 0;

    while (true) {
        const { data, error } = await supabase
            .from("client_notes")
            .select("*")
            .eq("client_id", clientId)
            .order("is_pinned", {
                ascending: false
            })
            .order("created_at", {
                ascending: false
            })
            .order("id", {
                ascending: false
            })
            .range(
                offset,
                offset + pageSize - 1
            );

        if (error) {
            throw new Error(
                "Nije moguće učitati privatne beleške."
            );
        }

        const rows = data || [];

        allNotes.push(...rows);

        if (rows.length < pageSize) {
            break;
        }

        offset += pageSize;
    }

    return allNotes;
}


/* ==================================================
   FILTERS AND SEARCH
   ================================================== */

function getFilteredNotes() {
    const search = normalizeSearch(
        getElement("cardNotesSearch")?.value
    );

    const category =
        getElement("cardNotesCategoryFilter")?.value ||
        "all";

    const filter =
        getElement("cardNotesImportanceFilter")?.value ||
        "all";

    let filtered = [...notes];

    if (search) {
        filtered = filtered.filter(note => {
            const searchable = normalizeSearch([
                note.title,
                note.content,
                categories[note.category]
            ].join(" "));

            return searchable.includes(search);
        });
    }

    if (category !== "all") {
        filtered = filtered.filter(
            note => note.category === category
        );
    }

    if (filter === "pinned") {
        filtered = filtered.filter(
            note => note.is_pinned
        );

    } else if (filter === "important") {
        filtered = filtered.filter(
            note => note.is_important
        );
    }

    filtered.sort((a, b) => {
        if (
            Boolean(a.is_pinned) !==
            Boolean(b.is_pinned)
        ) {
            return Number(b.is_pinned) -
                Number(a.is_pinned);
        }

        return new Date(b.created_at) -
            new Date(a.created_at);
    });

    return filtered;
}


/* ==================================================
   NOTE BADGES
   ================================================== */

function createNoteBadge(
    iconName,
    text,
    warning = false
) {
    const badge = createElement(
        "span",
        `client-card-note-badge${warning ? " warning" : ""}`
    );

    badge.append(
        createIcon(iconName),
        document.createTextNode(text)
    );

    return badge;
}


/* ==================================================
   ACTION BUTTONS
   ================================================== */

function createActionButton({
    icon,
    label,
    callback,
    active = false,
    danger = false,
    pressed = null
}) {
    const button = createElement(
        "button",
        [
            "client-card-icon-button",
            active ? "active" : "",
            danger ? "danger" : ""
        ].filter(Boolean).join(" ")
    );

    button.type = "button";
    button.title = label;
    button.disabled = isSaving;

    button.setAttribute(
        "aria-label",
        label
    );

    if (pressed !== null) {
        button.setAttribute(
            "aria-pressed",
            String(pressed)
        );
    }

    button.append(createIcon(icon));

    button.addEventListener(
        "click",
        callback
    );

    return button;
}


/* ==================================================
   CREATE NOTE CARD
   ================================================== */

function createNoteCard(note) {
    const card = createElement(
        "article",
        [
            "client-card-note",
            note.is_pinned ? "pinned" : "",
            note.is_important ? "important" : ""
        ].filter(Boolean).join(" ")
    );

    const header = createElement(
        "div",
        "client-card-note-header"
    );

    const titleWrapper = createElement(
        "div",
        "client-card-note-title"
    );

    titleWrapper.append(
        createElement(
            "h4",
            "",
            note.title
        )
    );

    const badges = createElement(
        "div",
        "client-card-note-badges"
    );

    badges.append(
        createNoteBadge(
            categoryIcons[note.category] ||
                "file-text",

            categories[note.category] ||
                "Ostalo"
        )
    );

    if (note.is_pinned) {
        badges.append(
            createNoteBadge(
                "pin",
                "Zakačena"
            )
        );
    }

    if (note.is_important) {
        badges.append(
            createNoteBadge(
                "star",
                "Važna",
                true
            )
        );
    }

    titleWrapper.append(badges);

    header.append(titleWrapper);

    if (canManageNotes()) {
        const actions = createElement(
            "div",
            "client-card-item-actions"
        );

        actions.append(

            createActionButton({
                icon: "pin",

                label: note.is_pinned
                    ? "Otkači belešku"
                    : "Zakači na vrh",

                active: note.is_pinned,

                pressed: Boolean(
                    note.is_pinned
                ),

                callback: () => updateNoteFlag(
                    note,
                    "is_pinned"
                )
            }),

            createActionButton({
                icon: "star",

                label: note.is_important
                    ? "Ukloni oznaku važnosti"
                    : "Označi kao važnu",

                active: note.is_important,

                pressed: Boolean(
                    note.is_important
                ),

                callback: () => updateNoteFlag(
                    note,
                    "is_important"
                )
            }),

            createActionButton({
                icon: "pencil",
                label: "Izmeni belešku",

                callback: () =>
                    openNoteModal(note)
            }),

            createActionButton({
                icon: "trash-2",
                label: "Obriši belešku",
                danger: true,

                callback: () =>
                    deleteNote(note)
            })
        );

        header.append(actions);
    }

    const content = createElement(
        "p",
        "client-card-note-content",
        note.content
    );

    const footer = createElement(
        "div",
        "client-card-note-footer"
    );

    footer.append(
        createElement(
            "span",
            "",
            `Kreirano: ${formatDate(note.created_at)}`
        )
    );

    if (
        note.updated_at &&
        note.updated_at !== note.created_at
    ) {
        footer.append(
            createElement(
                "span",
                "",
                `Izmenjeno: ${formatDate(note.updated_at)}`
            )
        );
    }

    card.append(
        header,
        content,
        footer
    );

    return card;
}


/* ==================================================
   RENDER NOTES
   ================================================== */

function renderNotes() {
    const container = getElement(
        "cardClientNotesList"
    );

    if (!container) return;

    container.replaceChildren();

    const filtered = getFilteredNotes();

    const count = getElement(
        "cardNotesCount"
    );

    if (count) {
        count.textContent =
            `Prikazano ${filtered.length} od ${notes.length}`;
    }

    if (notes.length === 0) {
        container.append(
            createEmptyState(
                "notebook-pen",
                "Još nema beleški",
                "Dodaj prvu privatnu belešku za ovog klijenta."
            )
        );

        refreshIcons();

        return;
    }

    if (filtered.length === 0) {
        container.append(
            createEmptyState(
                "search",
                "Nema rezultata",
                "Promeni kriterijume pretrage ili izabrane filtere."
            )
        );

        refreshIcons();

        return;
    }

    const list = createElement(
        "div",
        "client-card-notes-list"
    );

    for (const note of filtered) {
        list.append(
            createNoteCard(note)
        );
    }

    container.append(list);

    refreshIcons();
}


/* ==================================================
   LOAD NOTES
   ================================================== */

export async function loadClientNotes(clientId) {
    if (
        !isInitialized ||
        getSelectedClient()?.id !== clientId
    ) {
        return false;
    }

    if (isSaving) return false;

    const version = ++loadVersion;

    const clientChanged =
        currentClientId !== clientId;

    currentClientId = clientId;

    notes = [];

    if (clientChanged) {
        resetFilters();
    }

    const addButton = getElement(
        "addClientNoteButton"
    );

    if (addButton) {
        addButton.disabled = true;
    }

    const count = getElement("cardNotesCount");

    if (count) {
        count.textContent = "";
    }

    showNotesMessage(
        "Učitavanje beleški",
        "Sačekaj trenutak...",
        "notebook-pen"
    );

    try {
        const rows = await fetchNotes(clientId);

        if (!isCurrentContext(clientId, version)) {
            return false;
        }

        notes = rows;

        renderNotes();

        if (addButton) {
            addButton.disabled =
                !canManageNotes();
        }

        return true;

    } catch (error) {
        if (!isCurrentContext(clientId, version)) {
            return false;
        }

        notes = [];

        showNotesMessage(
            "Greška pri učitavanju",
            error.message ||
                "Beleške trenutno nisu dostupne.",
            "alert-circle"
        );

        return false;
    }
}


/* ==================================================
   REFRESH AFTER CHANGE
   ================================================== */

async function refreshNotesAfterChange(clientId) {
    const refreshed =
        await loadClientNotes(clientId);

    if (
        !refreshed &&
        getSelectedClient()?.id === clientId
    ) {
        showToast(
            "Promena je sačuvana, ali lista nije osvežena. Ponovo otvori karton.",
            "info"
        );
    }
}


/* ==================================================
   RESET FILTERS
   ================================================== */

function resetFilters() {
    const search = getElement(
        "cardNotesSearch"
    );

    const category = getElement(
        "cardNotesCategoryFilter"
    );

    const status = getElement(
        "cardNotesImportanceFilter"
    );

    if (search) {
        search.value = "";
    }

    if (category) {
        category.value = "all";
    }

    if (status) {
        status.value = "all";
    }
}


/* ==================================================
   KEYBOARD ACCESSIBILITY
   ================================================== */

function handleModalKeyboard(event) {
    if (!modal || modal.hidden) return;

    if (event.key === "Escape") {
        event.preventDefault();

        closeNoteModal();

        return;
    }

    if (event.key !== "Tab") return;

    const focusable = Array.from(
        modal.querySelectorAll(
            "button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled])"
        )
    ).filter(
        element =>
            element.getClientRects().length > 0
    );

    if (focusable.length === 0) {
        event.preventDefault();
        return;
    }

    const first = focusable[0];

    const last =
        focusable[focusable.length - 1];

    if (
        event.shiftKey &&
        document.activeElement === first
    ) {
        event.preventDefault();
        last.focus();

    } else if (
        !event.shiftKey &&
        document.activeElement === last
    ) {
        event.preventDefault();
        first.focus();
    }
}


/* ==================================================
   MODAL EVENTS
   ================================================== */

function initializeModalEvents() {
    getElement("clientNoteForm")
        ?.addEventListener(
            "submit",
            saveNote
        );

    getElement("closeClientNoteModal")
        ?.addEventListener(
            "click",
            () => closeNoteModal()
        );

    getElement("cancelClientNoteButton")
        ?.addEventListener(
            "click",
            () => closeNoteModal()
        );

    modal.addEventListener("click", event => {
        if (event.target === modal) {
            closeNoteModal();
        }
    });

    modal.addEventListener(
        "keydown",
        handleModalKeyboard
    );
}


/* ==================================================
   FILTER EVENTS
   ================================================== */

function initializeFilterEvents() {
    const handleFilterChange = () => {
        if (
            currentClientId &&
            getSelectedClient()?.id === currentClientId
        ) {
            renderNotes();
        }
    };

    getElement("cardNotesSearch")
        ?.addEventListener(
            "input",
            handleFilterChange
        );

    getElement("cardNotesCategoryFilter")
        ?.addEventListener(
            "change",
            handleFilterChange
        );

    getElement("cardNotesImportanceFilter")
        ?.addEventListener(
            "change",
            handleFilterChange
        );
}


/* ==================================================
   RESET MODULE
   ================================================== */

export function resetClientNotes() {
    loadVersion++;

    currentClientId = null;

    notes = [];

    setSavingState(false);

    closeNoteModal(true);

    editingId = null;

    resetFilters();

    const addButton = getElement(
        "addClientNoteButton"
    );

    if (addButton) {
        addButton.disabled = true;
    }

    const count = getElement("cardNotesCount");

    if (count) {
        count.textContent = "";
    }

    getElement(
        "cardClientNotesList"
    )?.replaceChildren();
}

export function isClientNoteSaving() {
    return isSaving;
}


/* ==================================================
   INITIALIZE MODULE
   ================================================== */

export function initializeTrainerClientNotes() {
    if (isInitialized) {
        return true;
    }

    const requiredElements = [
        "page-client-card",
        "addClientNoteButton",
        "cardClientNotesList",
        "cardNotesSearch",
        "cardNotesCategoryFilter",
        "cardNotesImportanceFilter"
    ];

    const missing = requiredElements.filter(
        id => !getElement(id)
    );

    if (missing.length > 0) {
        console.error(
            "Client notes initialization failed:",
            missing
        );

        return false;
    }

    createNoteModal();

    getElement("addClientNoteButton")
        .addEventListener("click", () => {
            openNoteModal();
        });

    initializeFilterEvents();

    isInitialized = true;

    return true;
}
