
import { supabase } from "./supabase.js";

/* ==================================================
   RD COACHING - TRAINER CLIENT CARD
   ================================================== */

let currentTrainer = null;
let currentClient = null;
let clientDetails = null;
let currentClientId = null;

let isInitialized = false;
let isEditing = false;
let isSaving = false;
let loadVersion = 0;

let avatarObjectUrl = null;
let activeTab = "overview";

let onTabChanged = null;
let onDetailsUpdated = null;


/* ==================================================
   CONFIGURATION
   ================================================== */

const statusLabels = {
    active: "Aktivan",
    pending: "Čeka aktivaciju",
    inactive: "Neaktivan",
    archived: "Arhiviran"
};

const availableTabs = [
    "overview",
    "training",
    "nutrition",
    "progress",
    "subscription",
    "notes"
];

const detailFields = {
    birth_date: "cardBirthDate",
    gender: "cardGender",
    height_cm: "cardHeight",
    initial_weight_kg: "cardInitialWeight",
    target_weight_kg: "cardTargetWeightInput",
    primary_goal: "cardPrimaryGoal",
    additional_goals: "cardAdditionalGoals",
    experience_level: "cardExperience",
    activity_level: "cardActivity",
    workouts_per_week: "cardWorkoutsPerWeek",
    training_location: "cardTrainingLocation",
    health_limitations: "cardHealthLimitations",
    allergies: "cardAllergies",
    dietary_preferences: "cardDietaryPreferences"
};

const numericFields = [
    "height_cm",
    "initial_weight_kg",
    "target_weight_kg",
    "workouts_per_week"
];


/* ==================================================
   DOM HELPERS
   ================================================== */

function getElement(id) {
    return document.getElementById(id);
}

function setText(id, value) {
    const element = getElement(id);

    if (element) {
        element.textContent = value ?? "—";
    }
}

function setHidden(id, hidden) {
    const element = getElement(id);

    if (element) {
        element.hidden = hidden;
    }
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


/* ==================================================
   FORMATTING
   ================================================== */

function getFullName(profile) {
    return [
        profile?.first_name,
        profile?.last_name
    ]
        .filter(Boolean)
        .join(" ")
        .trim() || "Klijent";
}

function getInitials(profile) {
    const first = profile?.first_name?.trim()?.[0] || "";
    const last = profile?.last_name?.trim()?.[0] || "";

    return (first + last).toUpperCase() || "K";
}

function formatDate(value) {
    if (!value) return "—";

    const date = new Date(
        /^\d{4}-\d{2}-\d{2}$/.test(value)
            ? `${value}T12:00:00`
            : value
    );

    if (Number.isNaN(date.getTime())) {
        return "—";
    }

    return new Intl.DateTimeFormat("sr-Latn-RS", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric"
    }).format(date);
}

function formatWeight(value) {
    if (
        value === null ||
        value === undefined ||
        value === ""
    ) {
        return "—";
    }

    const number = Number(value);

    if (!Number.isFinite(number)) {
        return "—";
    }

    return `${number.toLocaleString("sr-Latn-RS", {
        maximumFractionDigits: 2
    })} kg`;
}

function getLocalDate() {
    const date = new Date();

    const year = date.getFullYear();

    const month = String(
        date.getMonth() + 1
    ).padStart(2, "0");

    const day = String(
        date.getDate()
    ).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function isValidUuid(value) {
    return typeof value === "string" &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}


/* ==================================================
   LOADING AND ERROR STATES
   ================================================== */

function showLoading() {
    setHidden("clientCardLoading", false);
    setHidden("clientCardError", true);
    setHidden("clientCardContent", true);
}

function showContent() {
    setHidden("clientCardLoading", true);
    setHidden("clientCardError", true);
    setHidden("clientCardContent", false);
}

function showError(message) {
    setHidden("clientCardLoading", true);
    setHidden("clientCardContent", true);
    setHidden("clientCardError", false);

    setText(
        "clientCardErrorMessage",
        message || "Nije moguće učitati karton klijenta."
    );

    refreshIcons();
}


/* ==================================================
   FORM FEEDBACK
   ================================================== */

function showFeedback(message, type = "info") {
    const feedback = getElement("clientDetailsFeedback");

    if (!feedback) return;

    feedback.className = `trainer-form-feedback ${type}`;
    feedback.textContent = message;
    feedback.hidden = false;
}

function hideFeedback() {
    const feedback = getElement("clientDetailsFeedback");

    if (!feedback) return;

    feedback.hidden = true;
    feedback.textContent = "";
    feedback.className = "trainer-form-feedback";
}


/* ==================================================
   ACCESS CONTROL
   ================================================== */

async function verifyTrainerAccess(clientId) {
    if (!isValidUuid(clientId)) {
        throw new Error("Neispravan identifikator klijenta.");
    }

    const {
        data: authData,
        error: authError
    } = await supabase.auth.getUser();

    if (authError || !authData?.user) {
        throw new Error("Potrebno je ponovo da se prijaviš.");
    }

    const trainerId = authData.user.id;

    const {
        data: trainerProfile,
        error: trainerError
    } = await supabase
        .from("profiles")
        .select("id, role, status")
        .eq("id", trainerId)
        .single();

    if (
        trainerError ||
        !trainerProfile ||
        trainerProfile.role !== "trainer" ||
        trainerProfile.status !== "active"
    ) {
        throw new Error("Nemaš dozvolu za pristup kartonu.");
    }

    const {
        data: assignment,
        error: assignmentError
    } = await supabase
        .from("trainer_clients")
        .select("id, trainer_id, client_id, created_at")
        .eq("trainer_id", trainerId)
        .eq("client_id", clientId)
        .eq("is_active", true)
        .maybeSingle();

    if (assignmentError) {
        throw new Error(
            "Nije moguće proveriti pristup klijentu."
        );
    }

    if (!assignment) {
        throw new Error(
            "Ovaj klijent nije dodeljen tvom nalogu."
        );
    }

    return {
        trainer: trainerProfile,
        assignment
    };
}


/* ==================================================
   LOAD CLIENT PROFILE
   ================================================== */

async function loadClientProfile(clientId) {
    const { data, error } = await supabase
        .from("profiles")
        .select(`
            id,
            first_name,
            last_name,
            phone,
            avatar_path,
            role,
            status,
            created_at,
            activated_at
        `)
        .eq("id", clientId)
        .eq("role", "client")
        .single();

    if (error || !data) {
        throw new Error(
            "Podaci klijenta nisu dostupni."
        );
    }

    return data;
}


/* ==================================================
   LOAD CLIENT DETAILS
   ================================================== */

async function loadClientDetails(clientId) {
    const { data, error } = await supabase
        .from("client_details")
        .select("*")
        .eq("client_id", clientId)
        .maybeSingle();

    if (error) {
        throw new Error(
            "Nije moguće učitati detaljne podatke klijenta."
        );
    }

    return data;
}


/* ==================================================
   LOAD LATEST WEIGHT
   ================================================== */

async function loadLatestWeight(clientId) {
    const { data, error } = await supabase
        .from("client_measurements")
        .select("weight_kg, measurement_date, created_at")
        .eq("client_id", clientId)
        .not("weight_kg", "is", null)
        .order("measurement_date", {
            ascending: false
        })
        .order("created_at", {
            ascending: false
        })
        .limit(1)
        .maybeSingle();

    if (error) {
        throw new Error(
            "Nije moguće učitati poslednje merenje."
        );
    }

    return data?.weight_kg ?? null;
}


/* ==================================================
   AVATAR
   ================================================== */

function clearAvatar() {
    const avatar = getElement("cardClientAvatar");

    if (avatar) {
        avatar.replaceChildren();
        avatar.textContent = "K";
    }

    if (avatarObjectUrl) {
        URL.revokeObjectURL(avatarObjectUrl);
        avatarObjectUrl = null;
    }
}

async function renderClientAvatar(profile, version) {
    const avatar = getElement("cardClientAvatar");

    if (!avatar || version !== loadVersion) return;

    clearAvatar();

    avatar.textContent = getInitials(profile);

    const expectedPath = `${profile.id}/avatar.webp`;

    if (profile.avatar_path !== expectedPath) {
        return;
    }

    try {
        const { data, error } = await supabase.storage
            .from("avatars")
            .download(expectedPath);

        if (
            error ||
            !data ||
            version !== loadVersion
        ) {
            return;
        }

        const objectUrl = URL.createObjectURL(data);

        if (version !== loadVersion) {
            URL.revokeObjectURL(objectUrl);
            return;
        }

        const image = document.createElement("img");

        image.alt = `Profilna fotografija: ${getFullName(profile)}`;

        image.addEventListener("error", () => {
            if (
                version === loadVersion &&
                avatarObjectUrl === objectUrl
            ) {
                clearAvatar();
                avatar.textContent = getInitials(profile);
            }
        });

        avatarObjectUrl = objectUrl;
        avatar.replaceChildren(image);
        image.src = objectUrl;

    } catch {
        // Inicijali ostaju kao rezervni prikaz.
    }
}


/* ==================================================
   RENDER CLIENT INFORMATION
   ================================================== */

function renderClientInformation() {
    if (!currentClient) return;

    const fullName = getFullName(currentClient);

    const status =
        statusLabels[currentClient.status] ||
        "Nepoznat status";

    setText("cardClientName", fullName);

    setText(
        "cardClientSince",
        `Početak saradnje: ${formatDate(
            currentClient.assigned_at
        )}`
    );

    const statusElement = getElement("cardClientStatus");

    if (statusElement) {
        statusElement.className = "trainer-status-badge";

        if (statusLabels[currentClient.status]) {
            statusElement.classList.add(currentClient.status);
        }

        statusElement.textContent = status;
    }

    setText("cardInfoFullName", fullName);

    setText(
        "cardInfoPhone",
        currentClient.phone || "Nije uneto"
    );

    setText(
        "cardInfoRegistered",
        formatDate(currentClient.created_at)
    );

    setText(
        "cardInfoActivated",
        formatDate(currentClient.activated_at)
    );

    setText(
        "cardInfoAssigned",
        formatDate(currentClient.assigned_at)
    );

    setText("cardInfoStatus", status);
}


/* ==================================================
   RENDER STATISTICS
   ================================================== */

function renderStatistics(latestWeight = null) {
    const initialWeight =
        clientDetails?.initial_weight_kg ?? null;

    const targetWeight =
        clientDetails?.target_weight_kg ?? null;

    setText(
        "cardCurrentWeight",
        formatWeight(latestWeight)
    );

    setText(
        "cardTargetWeight",
        formatWeight(targetWeight)
    );

    setText(
        "progressInitialWeight",
        formatWeight(initialWeight)
    );

    setText(
        "progressCurrentWeight",
        formatWeight(latestWeight)
    );

    setText(
        "progressTargetWeight",
        formatWeight(targetWeight)
    );

    const changeElement =
        getElement("progressWeightChange");

    if (changeElement) {
        changeElement.classList.remove(
            "positive",
            "negative"
        );

        if (
            initialWeight !== null &&
            latestWeight !== null
        ) {
            const change =
                Number(latestWeight) -
                Number(initialWeight);

            const rounded =
                Math.round(change * 100) / 100;

            const prefix = rounded > 0 ? "+" : "";

            changeElement.textContent =
                `${prefix}${formatWeight(rounded)}`;

        } else {
            changeElement.textContent = "—";
        }
    }

    // Ove funkcionalnosti povezujemo kasnije.

    setText("cardCompletedWorkouts", "—");
    setText("cardSubscriptionExpiry", "—");
    setText("cardSubscriptionStatus", "Status pretplate");
}


/* ==================================================
   CLIENT DETAILS FORM
   ================================================== */

function fillDetailsForm() {
    for (const [field, elementId] of Object.entries(
        detailFields
    )) {
        const element = getElement(elementId);

        if (!element) continue;

        element.value =
            clientDetails?.[field] ?? "";
    }

    const birthDate = getElement("cardBirthDate");

    if (birthDate) {
        birthDate.max = getLocalDate();
    }
}

function canEditDetails() {
    return Boolean(
        currentClient &&
        currentTrainer?.role === "trainer" &&
        currentTrainer?.status === "active" &&
        ["active", "pending"].includes(
            currentClient.status
        )
    );
}

function setEditingState(editing) {
    isEditing = editing && canEditDetails();

    const fieldset = getElement("clientDetailsFields");
    const editButton = getElement("editClientDetailsButton");
    const actions = getElement("clientDetailsActions");

    if (fieldset) {
        fieldset.disabled = !isEditing || isSaving;
    }

    if (editButton) {
        editButton.disabled =
            isEditing ||
            isSaving ||
            !canEditDetails();
    }

    if (actions) {
        actions.hidden = !isEditing;
    }
}

function startEditing() {
    if (isSaving || !canEditDetails()) return;

    hideFeedback();
    setEditingState(true);

    getElement("cardBirthDate")?.focus();
}

function cancelEditing() {
    if (isSaving) return;

    fillDetailsForm();
    hideFeedback();
    setEditingState(false);
}


/* ==================================================
   VALIDATE DETAILS
   ================================================== */

function collectDetails() {
    const payload = {};

    for (const [field, elementId] of Object.entries(
        detailFields
    )) {
        const element = getElement(elementId);

        if (!element) {
            throw new Error(
                "Nedostaje polje u formularu."
            );
        }

        const value = element.value.trim();

        if (value === "") {
            payload[field] = null;
            continue;
        }

        if (numericFields.includes(field)) {
            const number = Number(value);

            if (!Number.isFinite(number)) {
                throw new Error(
                    "Proveri unete numeričke vrednosti."
                );
            }

            payload[field] = number;

        } else {
            payload[field] = value;
        }
    }

    return payload;
}

function validateDetails(payload) {
    if (
        payload.birth_date &&
        payload.birth_date > getLocalDate()
    ) {
        return "Datum rođenja ne može biti u budućnosti.";
    }

    if (
        payload.height_cm !== null &&
        (
            payload.height_cm <= 0 ||
            payload.height_cm > 300
        )
    ) {
        return "Visina mora biti između 0 i 300 cm.";
    }

    if (
        payload.initial_weight_kg !== null &&
        (
            payload.initial_weight_kg <= 0 ||
            payload.initial_weight_kg > 700
        )
    ) {
        return "Proveri početnu težinu klijenta.";
    }

    if (
        payload.target_weight_kg !== null &&
        (
            payload.target_weight_kg <= 0 ||
            payload.target_weight_kg > 700
        )
    ) {
        return "Proveri ciljanu težinu klijenta.";
    }

    if (
        payload.workouts_per_week !== null &&
        (
            !Number.isInteger(payload.workouts_per_week) ||
            payload.workouts_per_week < 0 ||
            payload.workouts_per_week > 7
        )
    ) {
        return "Broj treninga mora biti između 0 i 7.";
    }

    const textFields = [
        "additional_goals",
        "health_limitations",
        "allergies",
        "dietary_preferences"
    ];

    for (const field of textFields) {
        if (
            payload[field] &&
            payload[field].length > 5000
        ) {
            return "Tekst ne može imati više od 5000 znakova.";
        }
    }

    return null;
}


/* ==================================================
   SAVING STATE
   ================================================== */

function setSavingState(saving) {
    isSaving = saving;

    const saveButton = getElement("saveClientDetailsButton");
    const cancelButton = getElement("cancelClientDetailsButton");
    const fieldset = getElement("clientDetailsFields");

    if (fieldset) {
        fieldset.disabled = saving || !isEditing;
    }

    if (cancelButton) {
        cancelButton.disabled = saving;
    }

    if (saveButton) {
        saveButton.disabled = saving;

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
            const icon = document.createElement("i");
            icon.setAttribute("data-lucide", "save");

            saveButton.append(
                icon,
                document.createTextNode("Sačuvaj podatke")
            );
        }
    }

    refreshIcons();
}


/* ==================================================
   SAVE CLIENT DETAILS
   ================================================== */

async function saveClientDetails(event) {
    event.preventDefault();

    if (
        isSaving ||
        !isEditing ||
        !canEditDetails() ||
        !currentClientId
    ) {
        return;
    }

    const clientId = currentClientId;
    const version = loadVersion;

    hideFeedback();

    let payload;

    try {
        payload = collectDetails();

    } catch (error) {
        showFeedback(error.message, "error");
        return;
    }

    const validationError = validateDetails(payload);

    if (validationError) {
        showFeedback(validationError, "error");
        return;
    }

    setSavingState(true);

    let saved = false;

    try {
        await verifyTrainerAccess(clientId);

        if (version !== loadVersion) return;

        let result;

        if (clientDetails) {
            result = await supabase
                .from("client_details")
                .update(payload)
                .eq("client_id", clientId)
                .select("*")
                .single();

        } else {
            result = await supabase
                .from("client_details")
                .insert({
                    client_id: clientId,
                    ...payload
                })
                .select("*")
                .single();
        }

        if (result.error || !result.data) {
            throw new Error(
                "Čuvanje podataka nije potvrđeno. Proveri pristup i pokušaj ponovo."
            );
        }

        saved = true;

        if (version !== loadVersion) return;

        clientDetails = result.data;

        fillDetailsForm();

        setText(
            "cardTargetWeight",
            formatWeight(clientDetails.target_weight_kg)
        );

        setText(
            "progressInitialWeight",
            formatWeight(clientDetails.initial_weight_kg)
        );

        setText(
            "progressTargetWeight",
            formatWeight(clientDetails.target_weight_kg)
        );

        showFeedback(
            "Podaci klijenta su uspešno sačuvani.",
            "success"
        );

        try {
            const latestWeight =
                await loadLatestWeight(clientId);

            if (version !== loadVersion) return;

            renderStatistics(latestWeight);

            if (typeof onDetailsUpdated === "function") {
                await onDetailsUpdated({
                    clientId,
                    details: { ...clientDetails }
                });
            }

        } catch {
            if (version === loadVersion) {
                setText("progressWeightChange", "—");

                showFeedback(
                    "Podaci su sačuvani, ali statistika nije potpuno osvežena.",
                    "info"
                );
            }
        }

    } catch (error) {
        if (version === loadVersion) {
            showFeedback(
                error.message ||
                "Došlo je do greške prilikom čuvanja.",
                "error"
            );
        }

    } finally {
        if (version === loadVersion) {
            setSavingState(false);

            if (saved) {
                setEditingState(false);
            }
        }
    }
}


/* ==================================================
   TAB NAVIGATION
   ================================================== */

function selectTab(tab, focusTab = false) {
    if (!availableTabs.includes(tab)) {
        tab = "overview";
    }

    activeTab = tab;

    const section = getElement("page-client-card");

    if (!section) return;

    section.querySelectorAll("[data-client-tab]")
        .forEach(button => {
            const active =
                button.dataset.clientTab === tab;

            button.classList.toggle("active", active);

            button.setAttribute(
                "aria-selected",
                String(active)
            );

            button.tabIndex = active ? 0 : -1;

            if (active && focusTab) {
                button.focus();
            }
        });

    for (const name of availableTabs) {
        const panel = getElement(`card-panel-${name}`);

        if (!panel) continue;

        const active = name === tab;

        panel.hidden = !active;
        panel.classList.toggle("active", active);
    }

    refreshIcons();

    if (
        currentClientId &&
        currentClient &&
        typeof onTabChanged === "function"
    ) {
        Promise.resolve()
            .then(() => onTabChanged({
                tab,
                clientId: currentClientId
            }))
            .catch(() => {
                // Greske pojedinacnih modula
                // obradjivacemo u tim modulima.
            });
    }
}

function initializeTabs() {
    const section = getElement("page-client-card");

    if (!section) return;

    const buttons = Array.from(
        section.querySelectorAll("[data-client-tab]")
    );

    buttons.forEach(button => {
        button.addEventListener("click", () => {
            selectTab(button.dataset.clientTab);
        });

        button.addEventListener("keydown", event => {
            const index = buttons.indexOf(button);

            let nextIndex = index;

            switch (event.key) {
                case "ArrowRight":
                    nextIndex = (index + 1) % buttons.length;
                    break;

                case "ArrowLeft":
                    nextIndex =
                        (index - 1 + buttons.length) %
                        buttons.length;
                    break;

                case "Home":
                    nextIndex = 0;
                    break;

                case "End":
                    nextIndex = buttons.length - 1;
                    break;

                default:
                    return;
            }

            event.preventDefault();

            selectTab(
                buttons[nextIndex].dataset.clientTab,
                true
            );
        });
    });
}


/* ==================================================
   RESET CLIENT CARD
   ================================================== */

function resetClientCard() {
    clearAvatar();

    currentTrainer = null;
    currentClient = null;
    clientDetails = null;

    isEditing = false;
    isSaving = false;

    hideFeedback();

    getElement("clientDetailsForm")?.reset();

    setSavingState(false);
    setEditingState(false);

    const textIds = [
        "cardClientName",
        "cardClientStatus",
        "cardClientSince",
        "cardInfoFullName",
        "cardInfoPhone",
        "cardInfoRegistered",
        "cardInfoActivated",
        "cardInfoAssigned",
        "cardInfoStatus",
        "cardCurrentWeight",
        "cardTargetWeight",
        "cardCompletedWorkouts",
        "cardSubscriptionExpiry",
        "progressInitialWeight",
        "progressCurrentWeight",
        "progressWeightChange",
        "progressTargetWeight"
    ];

    textIds.forEach(id => setText(id, "—"));

    const status = getElement("cardClientStatus");

    if (status) {
        status.className = "trainer-status-badge";
    }

    setText(
        "cardSubscriptionStatus",
        "Status pretplate"
    );

    selectTab("overview");
}


/* ==================================================
   OPEN CLIENT CARD
   ================================================== */

export async function openClientCard(clientId) {
    if (!isInitialized) {
        return false;
    }

    if (isSaving) {
        return false;
    }

    const version = ++loadVersion;

    currentClientId = clientId;

    showLoading();
    resetClientCard();

    try {
        const access =
            await verifyTrainerAccess(clientId);

        if (version !== loadVersion) {
            return false;
        }

        const [
            profile,
            details,
            latestWeight
        ] = await Promise.all([
            loadClientProfile(clientId),
            loadClientDetails(clientId),
            loadLatestWeight(clientId)
        ]);

        if (version !== loadVersion) {
            return false;
        }

        currentTrainer = access.trainer;

        currentClient = {
            ...profile,
            assigned_at: access.assignment.created_at,
            assignment_id: access.assignment.id
        };

        clientDetails = details;

        renderClientInformation();
        fillDetailsForm();
        renderStatistics(latestWeight);

        setEditingState(false);

        showContent();
        selectTab("overview");

        await renderClientAvatar(
            currentClient,
            version
        );

        if (version !== loadVersion) {
            return false;
        }

        refreshIcons();

        return true;

    } catch (error) {
        if (version !== loadVersion) {
            return false;
        }

        resetClientCard();

        showError(
            error.message ||
            "Došlo je do greške prilikom učitavanja."
        );

        return false;
    }
}


/* ==================================================
   CLOSE CLIENT CARD
   ================================================== */

export function closeClientCard() {
    loadVersion++;

    currentClientId = null;

    setHidden("clientCardContent", true);
    setHidden("clientCardLoading", true);
    setHidden("clientCardError", true);

    resetClientCard();
}


/* ==================================================
   EXPORTED HELPERS
   ================================================== */

export function getSelectedClient() {
    return currentClient
        ? { ...currentClient }
        : null;
}

export function getSelectedClientDetails() {
    return clientDetails
        ? { ...clientDetails }
        : null;
}

export function getActiveClientTab() {
    return activeTab;
}

export function isClientCardSaving() {
    return isSaving;
}

export function setClientCardTab(tab) {
    selectTab(tab);
}

export async function refreshClientCardStatistics() {
    if (!currentClientId || !currentClient) {
        return false;
    }

    const clientId = currentClientId;
    const version = loadVersion;

    try {
        const latestWeight =
            await loadLatestWeight(clientId);

        if (version !== loadVersion) {
            return false;
        }

        renderStatistics(latestWeight);

        return true;

    } catch {
        return false;
    }
}


/* ==================================================
   INITIALIZE EVENTS
   ================================================== */

function initializeEvents() {
    getElement("editClientDetailsButton")
        ?.addEventListener("click", startEditing);

    getElement("cancelClientDetailsButton")
        ?.addEventListener("click", cancelEditing);

    getElement("clientDetailsForm")
        ?.addEventListener("submit", saveClientDetails);

    getElement("retryClientCardButton")
        ?.addEventListener("click", () => {
            if (currentClientId) {
                void openClientCard(currentClientId);
            }
        });

    initializeTabs();

    window.addEventListener("pagehide", () => {
        closeClientCard();
    });
}


/* ==================================================
   INITIALIZE CLIENT CARD MODULE
   ================================================== */

export function initializeTrainerClientCard({
    onTabChange,
    onDetailsUpdate
} = {}) {

    const requiredElements = [
        "page-client-card",
        "clientCardLoading",
        "clientCardError",
        "clientCardContent",
        "cardClientName",
        "cardClientAvatar",
        "clientDetailsForm",
        "clientDetailsFields",
        "editClientDetailsButton",
        "saveClientDetailsButton",
        "cancelClientDetailsButton",
        "clientDetailsActions",
        "clientDetailsFeedback",
        "retryClientCardButton",
        ...Object.values(detailFields)
    ];

    const missingElements = requiredElements.filter(
        id => !getElement(id)
    );

    if (missingElements.length > 0) {
        console.error(
            "Client card initialization failed:",
            missingElements
        );

        return false;
    }

    onTabChanged =
        typeof onTabChange === "function"
            ? onTabChange
            : null;

    onDetailsUpdated =
        typeof onDetailsUpdate === "function"
            ? onDetailsUpdate
            : null;

    if (!isInitialized) {
        initializeEvents();
        isInitialized = true;
    }

    return true;
}
