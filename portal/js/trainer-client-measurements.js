
import { supabase } from "./supabase.js";

import {
    getSelectedClient,
    refreshClientCardStatistics
} from "./trainer-client-card.js";


/* ==================================================
   RD COACHING - CLIENT MEASUREMENTS
   ================================================== */

let currentClientId = null;
let measurements = [];
let editingId = null;

let isInitialized = false;
let isSaving = false;
let loadVersion = 0;

let modal = null;
let previousFocus = null;
let previousInert = false;


/* ==================================================
   MEASUREMENT CONFIGURATION
   ================================================== */

const measurementFields = [
    {
        key: "weight_kg",
        label: "Telesna težina",
        unit: "kg",
        min: 0.01,
        max: 700
    },
    {
        key: "body_fat_percentage",
        label: "Telesne masti",
        unit: "%",
        min: 0,
        max: 100
    },
    {
        key: "muscle_mass_kg",
        label: "Mišićna masa",
        unit: "kg",
        min: 0.01,
        max: 700
    },
    {
        key: "neck_cm",
        label: "Vrat",
        unit: "cm"
    },
    {
        key: "shoulders_cm",
        label: "Ramena",
        unit: "cm"
    },
    {
        key: "chest_cm",
        label: "Grudi",
        unit: "cm"
    },
    {
        key: "waist_cm",
        label: "Struk",
        unit: "cm"
    },
    {
        key: "abdomen_cm",
        label: "Stomak",
        unit: "cm"
    },
    {
        key: "hips_cm",
        label: "Kukovi",
        unit: "cm"
    },
    {
        key: "left_arm_cm",
        label: "Leva ruka",
        unit: "cm"
    },
    {
        key: "right_arm_cm",
        label: "Desna ruka",
        unit: "cm"
    },
    {
        key: "left_thigh_cm",
        label: "Leva butina",
        unit: "cm"
    },
    {
        key: "right_thigh_cm",
        label: "Desna butina",
        unit: "cm"
    },
    {
        key: "left_calf_cm",
        label: "Levi list",
        unit: "cm"
    },
    {
        key: "right_calf_cm",
        label: "Desni list",
        unit: "cm"
    }
];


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

function getLocalDate() {
    const date = new Date();

    return [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, "0"),
        String(date.getDate()).padStart(2, "0")
    ].join("-");
}

function formatDate(value) {
    if (!value) return "—";

    const date = new Date(`${value}T12:00:00`);

    if (Number.isNaN(date.getTime())) {
        return "—";
    }

    return new Intl.DateTimeFormat("sr-Latn-RS", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric"
    }).format(date);
}

function formatNumber(value) {
    return Number(value).toLocaleString("sr-Latn-RS", {
        maximumFractionDigits: 2
    });
}

function hasValue(value) {
    return value !== null &&
        value !== undefined &&
        value !== "";
}

function canManageMeasurements() {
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
   EMPTY STATE
   ================================================== */

function createEmptyState(iconName, title, description) {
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

function showListMessage(message, isError = false) {
    const container = getElement("cardMeasurementsList");

    if (!container) return;

    container.replaceChildren(
        createEmptyState(
            isError ? "alert-circle" : "ruler",
            isError ? "Greška pri učitavanju" : "Telesna merenja",
            message
        )
    );

    refreshIcons();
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
   MODAL CREATION
   ================================================== */

function createMeasurementModal() {
    if (modal) return;

    modal = createElement(
        "div",
        "trainer-modal-overlay"
    );

    modal.id = "measurementModal";
    modal.hidden = true;

    const createField = field => `
        <div class="client-card-form-group">
            <label for="measurement_${field.key}">
                ${field.label} (${field.unit})
            </label>

            <input
                type="number"
                id="measurement_${field.key}"
                name="${field.key}"
                min="${field.min ?? 0.01}"
                max="${field.max ?? 300}"
                step="0.01"
                inputmode="decimal"
                placeholder="Nije uneto">
        </div>
    `;

    modal.innerHTML = `
        <div
            class="trainer-modal client-card-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="measurementModalTitle"
            style="--cc-accent: #20dccc; --cc-accent-soft: rgba(32,220,204,.09);">

            <div class="trainer-modal-header">

                <div class="trainer-modal-heading">

                    <div class="trainer-modal-icon">
                        <i data-lucide="ruler"></i>
                    </div>

                    <div>
                        <h2 id="measurementModalTitle">
                            Novo merenje
                        </h2>

                        <p>
                            Evidencija fizičkog napretka klijenta.
                        </p>
                    </div>

                </div>

                <button
                    type="button"
                    class="trainer-modal-close"
                    id="closeMeasurementModal"
                    aria-label="Zatvori">

                    <i data-lucide="x"></i>

                </button>

            </div>

            <form id="measurementForm">

                <div class="trainer-modal-body">

                    <div class="client-card-modal-section">

                        <h4>
                            <i data-lucide="calendar-days"></i>
                            Datum merenja
                        </h4>

                        <div class="client-card-form-group">

                            <label for="measurementDate">
                                Datum
                            </label>

                            <input
                                type="date"
                                id="measurementDate"
                                name="measurement_date"
                                required>

                        </div>

                    </div>

                    <div class="client-card-modal-section">

                        <h4>
                            <i data-lucide="scale"></i>
                            Telesna kompozicija
                        </h4>

                        <div class="client-card-form-grid">

                            ${measurementFields
                                .slice(0, 3)
                                .map(createField)
                                .join("")}

                        </div>

                    </div>

                    <div class="client-card-modal-section">

                        <h4>
                            <i data-lucide="ruler"></i>
                            Telesne mere
                        </h4>

                        <div class="client-card-form-grid">

                            ${measurementFields
                                .slice(3)
                                .map(createField)
                                .join("")}

                        </div>

                    </div>

                    <div class="client-card-modal-section">

                        <h4>
                            <i data-lucide="notebook-pen"></i>
                            Dodatna napomena
                        </h4>

                        <div class="client-card-form-group">

                            <label for="measurementNotes">
                                Napomena
                            </label>

                            <textarea
                                id="measurementNotes"
                                name="notes"
                                rows="4"
                                maxlength="5000"
                                placeholder="Dodatne informacije o merenju..."></textarea>

                        </div>

                    </div>

                    <div class="trainer-invitation-info">

                        <i data-lucide="info"></i>

                        <p>
                            Nije potrebno popuniti sva polja.
                            Unesi najmanje jednu izmerenu vrednost.
                        </p>

                    </div>

                    <div
                        class="trainer-form-feedback"
                        id="measurementFeedback"
                        role="status"
                        aria-live="polite"
                        hidden>
                    </div>

                </div>

                <div class="trainer-modal-footer">

                    <button
                        type="button"
                        class="secondary-button"
                        id="cancelMeasurementButton">

                        Otkaži

                    </button>

                    <button
                        type="submit"
                        class="trainer-primary-button"
                        id="saveMeasurementButton">

                        <i data-lucide="save"></i>
                        Sačuvaj merenje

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
    const feedback = getElement("measurementFeedback");

    if (!feedback) return;

    feedback.className =
        `trainer-form-feedback ${type}`;

    feedback.textContent = message;
    feedback.hidden = false;
}

function hideFeedback() {
    const feedback = getElement("measurementFeedback");

    if (!feedback) return;

    feedback.hidden = true;
    feedback.textContent = "";
    feedback.className = "trainer-form-feedback";
}


/* ==================================================
   OPEN AND CLOSE MODAL
   ================================================== */

function openMeasurementModal(measurement = null) {
    if (
        !canManageMeasurements() ||
        isSaving ||
        !modal ||
        !modal.hidden
    ) {
        return;
    }

    if (
        measurement &&
        measurement.client_id !== currentClientId
    ) {
        return;
    }

    editingId = measurement?.id ?? null;

    previousFocus = document.activeElement;

    getElement("measurementForm").reset();

    hideFeedback();

    getElement("measurementModalTitle").textContent =
        measurement
            ? "Izmeni merenje"
            : "Novo merenje";

    const dateInput = getElement("measurementDate");

    dateInput.max = getLocalDate();

    dateInput.value =
        measurement?.measurement_date ||
        getLocalDate();

    for (const field of measurementFields) {
        const input = getElement(
            `measurement_${field.key}`
        );

        input.value =
            measurement?.[field.key] ?? "";
    }

    getElement("measurementNotes").value =
        measurement?.notes ?? "";

    modal.hidden = false;

    document.body.classList.add("trainer-modal-open");

    const appLayout = getElement("appLayout");

    if (appLayout) {
        previousInert = appLayout.inert;
        appLayout.inert = true;
    }

    dateInput.focus();

    refreshIcons();
}

function closeMeasurementModal(force = false) {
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

    getElement("measurementForm")?.reset();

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

    const form = getElement("measurementForm");

    if (form) {
        form.setAttribute(
            "aria-busy",
            String(saving)
        );

        form.querySelectorAll(
            "input, textarea, button"
        ).forEach(element => {
            element.disabled = saving;
        });
    }

    const closeButton = getElement(
        "closeMeasurementModal"
    );

    if (closeButton) {
        closeButton.disabled = saving;
    }

    const saveButton = getElement(
        "saveMeasurementButton"
    );

    if (saveButton) {
        saveButton.replaceChildren();

        if (saving) {
            saveButton.append(
                createElement(
                    "span",
                    "trainer-button-spinner"
                ),
                document.createTextNode("Čuvanje...")
            );

        } else {
            saveButton.append(
                createIcon("save"),
                document.createTextNode(
                    "Sačuvaj merenje"
                )
            );
        }
    }

    refreshIcons();
}


/* ==================================================
   VALIDATION
   ================================================== */

function collectMeasurementData() {
    const date = getElement(
        "measurementDate"
    ).value;

    if (!date || date > getLocalDate()) {
        throw new Error(
            "Unesi ispravan datum merenja."
        );
    }

    const payload = {
        measurement_date: date
    };

    let enteredValues = 0;

    for (const field of measurementFields) {
        const input = getElement(
            `measurement_${field.key}`
        );

        if (input.validity.badInput) {
            throw new Error(
                `Proveri vrednost: ${field.label}.`
            );
        }

        const value = input.value.trim();

        if (value === "") {
            payload[field.key] = null;
            continue;
        }

        const number = Number(value);

        const min = field.min ?? 0.01;
        const max = field.max ?? 300;

        if (
            !Number.isFinite(number) ||
            number < min ||
            number > max
        ) {
            throw new Error(
                `${field.label}: dozvoljena vrednost je od ${min} do ${max} ${field.unit}.`
            );
        }

        payload[field.key] = number;

        enteredValues++;
    }

    if (enteredValues === 0) {
        throw new Error(
            "Unesi najmanje jednu izmerenu vrednost."
        );
    }

    const notes = getElement(
        "measurementNotes"
    ).value.trim();

    if (notes.length > 5000) {
        throw new Error(
            "Napomena može imati najviše 5000 znakova."
        );
    }

    payload.notes = notes || null;

    return payload;
}


/* ==================================================
   SAVE MEASUREMENT
   ================================================== */

async function saveMeasurement(event) {
    event.preventDefault();

    if (
        isSaving ||
        !canManageMeasurements()
    ) {
        return;
    }

    const clientId = currentClientId;
    const version = loadVersion;
    const measurementId = editingId;

    hideFeedback();

    let payload;

    try {
        payload = collectMeasurementData();

    } catch (error) {
        showFeedback(error.message, "error");
        return;
    }

    setSavingState(true);

    let saved = false;

    try {
        let result;

        if (measurementId) {
            result = await supabase
                .from("client_measurements")
                .update(payload)
                .eq("id", measurementId)
                .eq("client_id", clientId)
                .select("id")
                .single();

        } else {
            result = await supabase
                .from("client_measurements")
                .insert({
                    client_id: clientId,
                    ...payload
                })
                .select("id")
                .single();
        }

        if (result.error || !result.data) {
            throw new Error(
                "Čuvanje merenja nije potvrđeno. Proveri listu pre ponovnog pokušaja."
            );
        }

        saved = true;

        if (!isCurrentContext(clientId, version)) {
            return;
        }

        showToast(
            measurementId
                ? "Merenje je uspešno izmenjeno."
                : "Merenje je uspešno dodato.",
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
                closeMeasurementModal();

                if (isCurrentContext(clientId, version)) {
                    await refreshMeasurementsAfterChange(
                        clientId
                    );
                }
            }
        }
    }
}


/* ==================================================
   DELETE MEASUREMENT
   ================================================== */

async function deleteMeasurement(measurement) {
    if (
        isSaving ||
        !canManageMeasurements() ||
        measurement.client_id !== currentClientId
    ) {
        return;
    }

    const confirmed = window.confirm(
        `Da li želiš trajno da obrišeš merenje od ${formatDate(
            measurement.measurement_date
        )}?`
    );

    if (!confirmed) return;

    const clientId = currentClientId;
    const version = loadVersion;

    setSavingState(true);

    let deleted = false;

    try {
        const { data, error } = await supabase
            .from("client_measurements")
            .delete()
            .eq("id", measurement.id)
            .eq("client_id", clientId)
            .select("id")
            .single();

        if (error || !data) {
            throw new Error(
                "Brisanje merenja nije potvrđeno."
            );
        }

        deleted = true;

        if (isCurrentContext(clientId, version)) {
            showToast(
                "Merenje je uspešno obrisano.",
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
                await refreshMeasurementsAfterChange(
                    clientId
                );
            }
        }
    }
}


/* ==================================================
   LOAD MEASUREMENTS
   ================================================== */

async function fetchMeasurements(clientId) {
    const allMeasurements = [];

    const pageSize = 200;

    let offset = 0;

    while (true) {
        const { data, error } = await supabase
            .from("client_measurements")
            .select("*")
            .eq("client_id", clientId)
            .order("measurement_date", {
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
                "Nije moguće učitati telesna merenja."
            );
        }

        const rows = data || [];

        allMeasurements.push(...rows);

        if (rows.length < pageSize) {
            break;
        }

        offset += pageSize;
    }

    return allMeasurements;
}


/* ==================================================
   MEASUREMENT ACTION BUTTONS
   ================================================== */

function createActionButton(
    iconName,
    label,
    callback,
    danger = false
) {
    const button = createElement(
        "button",
        `client-card-icon-button${danger ? " danger" : ""}`
    );

    button.type = "button";
    button.title = label;

    button.setAttribute("aria-label", label);

    button.append(createIcon(iconName));

    button.addEventListener("click", callback);

    return button;
}


/* ==================================================
   RENDER MEASUREMENT CARD
   ================================================== */

function createMeasurementCard(measurement) {
    const card = createElement(
        "article",
        "client-card-measurement"
    );

    const header = createElement(
        "div",
        "client-card-measurement-header"
    );

    const date = createElement(
        "div",
        "client-card-measurement-date"
    );

    date.append(
        createIcon("calendar-days"),
        createElement(
            "span",
            "",
            formatDate(measurement.measurement_date)
        )
    );

    header.append(date);

    if (canManageMeasurements()) {
        const actions = createElement(
            "div",
            "client-card-item-actions"
        );

        actions.append(
            createActionButton(
                "pencil",
                "Izmeni merenje",
                () => openMeasurementModal(measurement)
            ),

            createActionButton(
                "trash-2",
                "Obriši merenje",
                () => deleteMeasurement(measurement),
                true
            )
        );

        header.append(actions);
    }

    const grid = createElement(
        "div",
        "client-card-measurement-grid"
    );

    for (const field of measurementFields) {
        const value = measurement[field.key];

        if (!hasValue(value)) continue;

        const item = createElement(
            "div",
            "client-card-measurement-value"
        );

        item.append(
            createElement(
                "span",
                "",
                field.label
            ),

            createElement(
                "strong",
                "",
                `${formatNumber(value)} ${field.unit}`
            )
        );

        grid.append(item);
    }

    card.append(header, grid);

    if (measurement.notes) {
        card.append(
            createElement(
                "p",
                "client-card-measurement-notes",
                measurement.notes
            )
        );
    }

    return card;
}


/* ==================================================
   RENDER MEASUREMENTS
   ================================================== */

function renderMeasurements() {
    const container = getElement(
        "cardMeasurementsList"
    );

    if (!container) return;

    container.replaceChildren();

    if (measurements.length === 0) {
        container.append(
            createEmptyState(
                "ruler",
                "Još nema merenja",
                "Dodaj prvo merenje za praćenje napretka klijenta."
            )
        );

        refreshIcons();
        return;
    }

    const list = createElement(
        "div",
        "client-card-measurements-list"
    );

    for (const measurement of measurements) {
        list.append(
            createMeasurementCard(measurement)
        );
    }

    container.append(list);

    refreshIcons();
}


/* ==================================================
   CHART FILTER
   ================================================== */

function getChartMeasurements() {
    const period = getElement(
        "cardProgressPeriod"
    )?.value || "30";

    let rows = measurements.filter(
        item =>
            hasValue(item.weight_kg) &&
            Number.isFinite(Number(item.weight_kg))
    );

    if (period !== "all") {
        const days = Number(period);

        if (Number.isFinite(days) && days > 0) {
            const cutoff = new Date();

            cutoff.setDate(
                cutoff.getDate() - days + 1
            );

            const cutoffDate = [
                cutoff.getFullYear(),
                String(
                    cutoff.getMonth() + 1
                ).padStart(2, "0"),
                String(
                    cutoff.getDate()
                ).padStart(2, "0")
            ].join("-");

            rows = rows.filter(
                item =>
                    item.measurement_date >= cutoffDate
            );
        }
    }

    // Za grafikon koristimo poslednje merenje
    // težine u okviru svakog dana.

    const dailyMeasurements = new Map();

    for (const row of rows) {
        if (
            !dailyMeasurements.has(
                row.measurement_date
            )
        ) {
            dailyMeasurements.set(
                row.measurement_date,
                row
            );
        }
    }

    return Array.from(
        dailyMeasurements.values()
    ).sort(
        (a, b) =>
            a.measurement_date.localeCompare(
                b.measurement_date
            )
    );
}


/* ==================================================
   SVG CHART HELPERS
   ================================================== */

function createSvgElement(tag, attributes = {}) {
    const element = document.createElementNS(
        "http://www.w3.org/2000/svg",
        tag
    );

    for (const [key, value] of Object.entries(
        attributes
    )) {
        element.setAttribute(key, String(value));
    }

    return element;
}

function createSvgText(
    x,
    y,
    text,
    attributes = {}
) {
    const element = createSvgElement("text", {
        x,
        y,
        ...attributes
    });

    element.textContent = text;

    return element;
}


/* ==================================================
   WEIGHT CHART
   ================================================== */

function renderWeightChart() {
    const container = getElement(
        "cardWeightChart"
    );

    if (!container) return;

    container.replaceChildren();

    const rows = getChartMeasurements();

    if (rows.length === 0) {
        container.append(
            createEmptyState(
                "chart-no-axes-combined",
                "Nema podataka za grafikon",
                "Unesi telesnu težinu ili izaberi drugi vremenski period."
            )
        );

        refreshIcons();
        return;
    }

    const width = 720;
    const height = 300;

    const padding = {
        top: 30,
        right: 28,
        bottom: 48,
        left: 65
    };

    const plotWidth =
        width - padding.left - padding.right;

    const plotHeight =
        height - padding.top - padding.bottom;

    const values = rows.map(
        row => Number(row.weight_kg)
    );

    const minValue = Math.min(...values);
    const maxValue = Math.max(...values);

    const extra = Math.max(
        (maxValue - minValue) * 0.15,
        0.5
    );

    const min = Math.max(
        0,
        minValue - extra
    );

    const max = maxValue + extra;

    const timestamps = rows.map(
        row => Date.parse(
            `${row.measurement_date}T00:00:00Z`
        )
    );

    const firstTime = timestamps[0];

    const lastTime =
        timestamps[timestamps.length - 1];

    const getX = index => {
        if (firstTime === lastTime) {
            return padding.left + plotWidth / 2;
        }

        return padding.left +
            (
                (timestamps[index] - firstTime) /
                (lastTime - firstTime)
            ) * plotWidth;
    };

    const getY = value =>
        padding.top +
        (
            (max - value) /
            (max - min)
        ) * plotHeight;

    const svg = createSvgElement("svg", {
        viewBox: `0 0 ${width} ${height}`,
        role: "img",
        "aria-label": "Grafikon kretanja telesne težine u kilogramima",
        preserveAspectRatio: "xMidYMid meet"
    });

    const defs = createSvgElement("defs");

    const gradient = createSvgElement(
        "linearGradient",
        {
            id: "rdWeightChartGradient",
            x1: "0%",
            y1: "0%",
            x2: "0%",
            y2: "100%"
        }
    );

    gradient.append(
        createSvgElement("stop", {
            offset: "0%",
            "stop-color": "#20dccc",
            "stop-opacity": "0.22"
        }),

        createSvgElement("stop", {
            offset: "100%",
            "stop-color": "#20dccc",
            "stop-opacity": "0"
        })
    );

    defs.append(gradient);
    svg.append(defs);

    // Horizontalne linije i oznake težine.

    for (let index = 0; index <= 4; index++) {
        const value =
            min + ((max - min) / 4) * index;

        const y = getY(value);

        svg.append(
            createSvgElement("line", {
                x1: padding.left,
                y1: y,
                x2: width - padding.right,
                y2: y,
                stroke: "#263b45",
                "stroke-width": 1,
                "stroke-dasharray": "5 5"
            }),

            createSvgText(
                padding.left - 12,
                y + 4,
                formatNumber(value),
                {
                    fill: "#8da5af",
                    "font-size": 12,
                    "text-anchor": "end"
                }
            )
        );
    }

    svg.append(
        createSvgText(
            padding.left,
            15,
            "kg",
            {
                fill: "#8da5af",
                "font-size": 12
            }
        )
    );

    const points = rows.map(
        (row, index) => ({
            x: getX(index),
            y: getY(Number(row.weight_kg))
        })
    );

    const linePoints = points.map(
        point => `${point.x},${point.y}`
    ).join(" ");

    if (points.length > 1) {
        const baseline = height - padding.bottom;

        const first = points[0];

        const last = points[points.length - 1];

        const areaPoints = [
            `${first.x},${baseline}`,
            linePoints,
            `${last.x},${baseline}`
        ].join(" ");

        svg.append(
            createSvgElement("polygon", {
                points: areaPoints,
                fill: "url(#rdWeightChartGradient)"
            }),

            createSvgElement("polyline", {
                points: linePoints,
                fill: "none",
                stroke: "#20dccc",
                "stroke-width": 3,
                "stroke-linecap": "round",
                "stroke-linejoin": "round"
            })
        );
    }

    // Tačke merenja i njihove vrednosti.

    points.forEach((point, index) => {
        const circle = createSvgElement(
            "circle",
            {
                cx: point.x,
                cy: point.y,
                r: points.length > 60 ? 2.5 : 4.5,
                fill: "#20dccc",
                stroke: "#0c1920",
                "stroke-width": 2
            }
        );

        const title = createSvgElement("title");

        title.textContent =
            `${formatDate(rows[index].measurement_date)}: ` +
            `${formatNumber(rows[index].weight_kg)} kg`;

        circle.append(title);

        svg.append(circle);
    });

    // Najviše pet oznaka datuma.

    const labelCount = Math.min(
        rows.length,
        5
    );

    const labelIndices = new Set();

    for (let index = 0; index < labelCount; index++) {
        const rowIndex =
            labelCount === 1
                ? 0
                : Math.round(
                    index *
                    (rows.length - 1) /
                    (labelCount - 1)
                );

        labelIndices.add(rowIndex);
    }

    for (const index of labelIndices) {
        const date = rows[index].measurement_date;

        const parts = date.split("-");

        const label = `${parts[2]}.${parts[1]}.${parts[0].slice(2)}.`;

        svg.append(
            createSvgText(
                getX(index),
                height - 17,
                label,
                {
                    fill: "#8da5af",
                    "font-size": 11,
                    "text-anchor":
                        rows.length === 1
                            ? "middle"
                            : index === 0
                                ? "start"
                                : index === rows.length - 1
                                    ? "end"
                                    : "middle"
                }
            )
        );
    }

    container.append(svg);

    const summary = createElement(
        "p",
        "client-card-measurement-notes"
    );

    summary.textContent =
        `Poslednje merenje u periodu: ${
            formatNumber(values[values.length - 1])
        } kg · Broj dana sa merenjem: ${rows.length}`;

    container.append(summary);
}


/* ==================================================
   LOAD AND RENDER
   ================================================== */

export async function loadClientMeasurements(clientId) {
    if (
        !isInitialized ||
        getSelectedClient()?.id !== clientId
    ) {
        return false;
    }

    if (isSaving) return false;

    const version = ++loadVersion;

    currentClientId = clientId;

    measurements = [];

    const addButton = getElement(
        "addMeasurementButton"
    );

    if (addButton) {
        addButton.disabled = true;
    }

    showListMessage(
        "Učitavanje telesnih merenja..."
    );

    getElement("cardWeightChart")?.replaceChildren(
        createEmptyState(
            "chart-no-axes-combined",
            "Učitavanje grafikona",
            "Sačekaj trenutak."
        )
    );

    refreshIcons();

    try {
        const rows = await fetchMeasurements(
            clientId
        );

        if (!isCurrentContext(clientId, version)) {
            return false;
        }

        measurements = rows;

        renderMeasurements();
        renderWeightChart();

        if (addButton) {
            addButton.disabled =
                !canManageMeasurements();
        }

        return true;

    } catch (error) {
        if (!isCurrentContext(clientId, version)) {
            return false;
        }

        measurements = [];

        showListMessage(
            error.message ||
            "Merenja trenutno nisu dostupna.",
            true
        );

        getElement("cardWeightChart")?.replaceChildren(
            createEmptyState(
                "alert-circle",
                "Grafikon nije dostupan",
                "Nije moguće učitati podatke."
            )
        );

        refreshIcons();

        return false;
    }
}


/* ==================================================
   REFRESH AFTER CHANGE
   ================================================== */

async function refreshMeasurementsAfterChange(clientId) {
    const refreshed = await loadClientMeasurements(
        clientId
    );

    if (getSelectedClient()?.id !== clientId) {
        return;
    }

    const statisticsRefreshed =
        await refreshClientCardStatistics();

    if (!refreshed || !statisticsRefreshed) {
        showToast(
            "Promena je sačuvana, ali prikaz nije potpuno osvežen. Ponovo otvori karton.",
            "info"
        );
    }
}


/* ==================================================
   KEYBOARD ACCESSIBILITY
   ================================================== */

function handleModalKeyboard(event) {
    if (!modal || modal.hidden) return;

    if (event.key === "Escape") {
        event.preventDefault();

        closeMeasurementModal();

        return;
    }

    if (event.key !== "Tab") return;

    const focusable = Array.from(
        modal.querySelectorAll(
            "button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled])"
        )
    ).filter(
        element => element.getClientRects().length > 0
    );

    if (focusable.length === 0) {
        event.preventDefault();
        return;
    }

    const first = focusable[0];

    const last = focusable[focusable.length - 1];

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
    getElement("measurementForm")
        ?.addEventListener(
            "submit",
            saveMeasurement
        );

    getElement("closeMeasurementModal")
        ?.addEventListener(
            "click",
            () => closeMeasurementModal()
        );

    getElement("cancelMeasurementButton")
        ?.addEventListener(
            "click",
            () => closeMeasurementModal()
        );

    modal.addEventListener("click", event => {
        if (event.target === modal) {
            closeMeasurementModal();
        }
    });

    modal.addEventListener(
        "keydown",
        handleModalKeyboard
    );
}


/* ==================================================
   RESET MODULE
   ================================================== */

export function resetClientMeasurements() {
    loadVersion++;

    currentClientId = null;

    measurements = [];

    setSavingState(false);

    closeMeasurementModal(true);

    editingId = null;

    const addButton = getElement(
        "addMeasurementButton"
    );

    if (addButton) {
        addButton.disabled = true;
    }

    getElement(
        "cardMeasurementsList"
    )?.replaceChildren();

    getElement(
        "cardWeightChart"
    )?.replaceChildren();
}

export function isMeasurementSaving() {
    return isSaving;
}


/* ==================================================
   INITIALIZE MODULE
   ================================================== */

export function initializeTrainerClientMeasurements() {
    if (isInitialized) {
        return true;
    }

    const requiredElements = [
        "page-client-card",
        "addMeasurementButton",
        "cardMeasurementsList",
        "cardWeightChart",
        "cardProgressPeriod"
    ];

    const missing = requiredElements.filter(
        id => !getElement(id)
    );

    if (missing.length > 0) {
        console.error(
            "Measurements initialization failed:",
            missing
        );

        return false;
    }

    createMeasurementModal();

    getElement("addMeasurementButton")
        .addEventListener("click", () => {
            openMeasurementModal();
        });

    getElement("cardProgressPeriod")
        .addEventListener("change", () => {
            if (
                currentClientId &&
                getSelectedClient()?.id === currentClientId
            ) {
                renderWeightChart();
            }
        });

    isInitialized = true;

    return true;
}

