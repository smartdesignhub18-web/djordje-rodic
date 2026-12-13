
import { supabase } from "./supabase.js";
import { initializeTrainerClients } from "./trainer-clients.js";
import {
    initializeTrainerClientCard,
    openClientCard,
    closeClientCard,
    getSelectedClient,
    getActiveClientTab,
    isClientCardSaving
} from "./trainer-client-card.js";

import {
    initializeTrainerClientMeasurements,
    loadClientMeasurements,
    resetClientMeasurements,
    isMeasurementSaving
} from "./trainer-client-measurements.js";

import {
    initializeTrainerClientNotes,
    loadClientNotes,
    resetClientNotes,
    isClientNoteSaving
} from "./trainer-client-notes.js";

import {
    initializeTrainerClientPhotos,
    loadClientPhotos,
    resetClientPhotos,
    isClientPhotoSaving
} from "./trainer-client-photos.js";
// =============================================
// RĐ COACHING - TRAINER PORTAL
// Smart Design Hub
// =============================================

// GLOBAL STATE

let currentUser = null;
let currentProfile = null;
let currentPage = "dashboard";
let assignedClients = [];
let isLoggingOut = false;
let isCheckingAccess = false;
let avatarObjectUrl = null;

// ELEMENTS

const loadingScreen = document.getElementById("loadingScreen");
const appLayout = document.getElementById("appLayout");
const sidebar = document.getElementById("sidebar");
const sidebarOverlay = document.getElementById("sidebarOverlay");
const menuButton = document.getElementById("menuButton");
const pageTitle = document.getElementById("pageTitle");
const logoutButton = document.getElementById("logoutButton");
const settingsLogoutButton = document.getElementById("settingsLogoutButton");
const toastContainer = document.getElementById("toastContainer");
const clientsGrid = document.getElementById("clientsGrid");
const dashboardClientsList = document.getElementById("dashboardClientsList");
const clientSearchInput = document.getElementById("clientSearchInput");
const clientStatusFilter = document.getElementById("clientStatusFilter");
const clientSortFilter = document.getElementById("clientSortFilter");

// PAGE TITLES

const pageTitles = {
        "client-card": "Karton klijenta",
    dashboard: "Početna",
    clients: "Moji klijenti",
    training: "Planovi treninga",
    nutrition: "Planovi ishrane",
    progress: "Napredak klijenata",
    exercises: "Baza vežbi",
    foods: "Baza namirnica",
    calendar: "Kalendar",
    messages: "Poruke",
    subscriptions: "Pretplate",
    notifications: "Obaveštenja",
    profile: "Moj profil",
    settings: "Podešavanja"
};

// STATUS LABELS

const statusLabels = {
    active: "Aktivan",
    pending: "Čeka aktivaciju",
    inactive: "Neaktivan",
    archived: "Arhiviran"
};

// =============================================
// HELPERS
// =============================================

function refreshIcons() {
    window.lucide?.createIcons();
}

function setText(id, value) {
    const element = document.getElementById(id);
    if (element) {
        element.textContent = value;
    }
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

function getFullName(profile) {
    const firstName = profile?.first_name?.trim() || "";
    const lastName = profile?.last_name?.trim() || "";

    return `${firstName} ${lastName}`.trim() || "Korisnik";
}

function getInitials(profile) {
    const first = profile?.first_name?.trim().charAt(0) || "";
    const last = profile?.last_name?.trim().charAt(0) || "";

    return `${first}${last}`.toUpperCase() || "K";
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

// =============================================
// LOADING SCREEN
// =============================================

function showLoading() {
    loadingScreen.hidden = false;
    appLayout.hidden = true;
}

function hideLoading() {
    loadingScreen.hidden = true;
    appLayout.hidden = false;
}

// =============================================
// TOAST NOTIFICATIONS
// =============================================

function showToast(message, type = "info") {
    if (!toastContainer) return;

    const toast = createElement("div", `toast ${type}`);

    const icons = {
        success: "check-circle",
        error: "alert-circle",
        info: "info"
    };

    toast.append(
        createIcon(icons[type] || icons.info),
        createElement("span", "", message)
    );

    toastContainer.appendChild(toast);

    refreshIcons();

    window.setTimeout(() => {
        toast.remove();
    }, 4000);
}

// =============================================
// AUTHENTICATION
// =============================================

async function getAuthenticatedUser() {
    const {
        data: { user },
        error
    } = await supabase.auth.getUser();

    if (error || !user) {
        return null;
    }

    return user;
}

// =============================================
// LOAD TRAINER PROFILE
// =============================================

async function loadTrainerProfile(userId) {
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
        .eq("id", userId)
        .single();

    if (error || !data) {
        throw error || new Error(
            "Profil trenera nije moguće učitati."
        );
    }

    return data;
}

// =============================================
// ACCESS CONTROL
// =============================================

async function checkAccess() {
    currentUser = await getAuthenticatedUser();

    if (!currentUser) {
        window.location.replace("login.html");
        return false;
    }

    currentProfile = await loadTrainerProfile(currentUser.id);

    // Provera statusa naloga

    if (currentProfile.status !== "active") {
        await supabase.auth.signOut({ scope: "local" });

        window.location.replace("login.html");
        return false;
    }

    // Super administrator

    if (currentProfile.role === "super_admin") {
        window.location.replace("admin.html");
        return false;
    }

    // Klijent

    if (currentProfile.role === "client") {
        window.location.replace("client.html");
        return false;
    }

    // Pristup je dozvoljen samo trenerima

    if (currentProfile.role !== "trainer") {
        await supabase.auth.signOut({ scope: "local" });

        window.location.replace("login.html");
        return false;
    }

    return true;
}

// =============================================
// TRAINER AVATAR
// =============================================

async function renderTrainerAvatars() {
    if (!currentUser || !currentProfile) return;

    const avatarIds = [
        "sidebarAvatar",
        "headerAvatar",
        "profileAvatar"
    ];

    const initials = getInitials(currentProfile);

    avatarIds.forEach(id => {
        const element = document.getElementById(id);

        if (element) {
            element.textContent = initials;
        }
    });

    if (avatarObjectUrl) {
        URL.revokeObjectURL(avatarObjectUrl);
        avatarObjectUrl = null;
    }

    const expectedPath = `${currentUser.id}/avatar.webp`;

    if (currentProfile.avatar_path !== expectedPath) {
        return;
    }

    try {
        const { data, error } = await supabase.storage
            .from("avatars")
            .download(expectedPath);

        if (error || !data) {
            throw error || new Error(
                "Fotografija nije dostupna."
            );
        }

        avatarObjectUrl = URL.createObjectURL(data);

        avatarIds.forEach(id => {
            const element = document.getElementById(id);

            if (!element) return;

            const image = document.createElement("img");

            image.src = avatarObjectUrl;
            image.alt = "Profilna fotografija trenera";
            image.decoding = "async";

            image.addEventListener("error", () => {
                element.textContent = initials;
            });

            element.replaceChildren(image);
        });

    } catch (error) {
        console.warn(
            "Trainer avatar loading error:",
            error?.message
        );
    }
}

// =============================================
// RENDER TRAINER INFORMATION
// =============================================

async function renderTrainerInformation() {
    if (!currentProfile || !currentUser) return;

    const firstName =
        currentProfile.first_name?.trim() || "treneru";

    const fullName = getFullName(currentProfile);

    setText("welcomeName", firstName);
    setText("sidebarName", fullName);
    setText("profileFullName", fullName);
    setText("profileStatus", "Aktivan nalog");

    const firstNameInput =
        document.getElementById("profileFirstName");

    const lastNameInput =
        document.getElementById("profileLastName");

    const phoneInput =
        document.getElementById("profilePhone");

    const emailInput =
        document.getElementById("profileEmailInput");

    if (firstNameInput) {
        firstNameInput.value = currentProfile.first_name || "";
        firstNameInput.readOnly = true;
    }

    if (lastNameInput) {
        lastNameInput.value = currentProfile.last_name || "";
        lastNameInput.readOnly = true;
    }

    if (phoneInput) {
        phoneInput.value = currentProfile.phone || "";
        phoneInput.readOnly = true;
    }

    if (emailInput) {
        emailInput.value = currentUser.email || "";
    }

    await renderTrainerAvatars();
}

// =============================================
// CURRENT DATE
// =============================================

function renderCurrentDate() {
    const formattedDate = new Intl.DateTimeFormat(
        "sr-Latn-RS",
        {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric"
        }
    ).format(new Date());

    const capitalizedDate =
        formattedDate.charAt(0).toUpperCase() +
        formattedDate.slice(1);

    setText("currentDate", capitalizedDate);
}

// =============================================
// LOAD ASSIGNED CLIENTS
// =============================================

async function loadAssignedClients() {
    if (!currentUser) return [];

    const pageSize = 200;
    let offset = 0;
    const assignments = [];

    // Ucitavanje aktivnih veza trener - klijent

    while (true) {
        const { data, error } = await supabase
            .from("trainer_clients")
            .select(`
                id,
                client_id,
                is_active,
                created_at
            `)
            .eq("trainer_id", currentUser.id)
            .eq("is_active", true)
            .order("id", { ascending: true })
            .range(offset, offset + pageSize - 1);

        if (error) throw error;

        assignments.push(...(data || []));

        if (!data || data.length < pageSize) {
            break;
        }

        offset += pageSize;
    }

    if (!assignments.length) {
        assignedClients = [];
        return assignedClients;
    }

    const assignmentMap = new Map();

    assignments.forEach(assignment => {
        const existing = assignmentMap.get(
            assignment.client_id
        );

        if (
            !existing ||
            new Date(assignment.created_at) >
            new Date(existing.created_at)
        ) {
            assignmentMap.set(
                assignment.client_id,
                assignment
            );
        }
    });

    const clientIds = Array.from(assignmentMap.keys());
    const profiles = [];

    // Ucitavanje profila dodeljenih klijenata

    for (
        let index = 0;
        index < clientIds.length;
        index += 100
    ) {
        const batch = clientIds.slice(index, index + 100);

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
            .in("id", batch)
            .eq("role", "client");

        if (error) throw error;

        profiles.push(...(data || []));
    }

    // Spajanje profila i podataka o dodeli

    assignedClients = profiles.map(profile => {
        const assignment = assignmentMap.get(profile.id);

        return {
            ...profile,
            assignment_id: assignment?.id,
            assigned_at: assignment?.created_at || null
        };
    });

    assignedClients.sort((a, b) => {
        return new Date(b.assigned_at || 0) -
            new Date(a.assigned_at || 0);
    });

    return assignedClients;
}

// =============================================
// EMPTY STATE
// =============================================

function createEmptyState(
    iconName,
    title,
    description,
    usePanel = false
) {
    const container = createElement(
        "div",
        usePanel
            ? "panel-card trainer-empty-state"
            : "trainer-empty-state"
    );

    const iconWrapper = createElement(
        "div",
        "trainer-empty-icon"
    );

    iconWrapper.appendChild(createIcon(iconName));

    container.append(
        iconWrapper,
        createElement("h3", "", title),
        createElement("p", "", description)
    );

    return container;
}

// =============================================
// CLIENT AVATAR
// =============================================

function createClientAvatar(client) {
    return createElement(
        "div",
        "trainer-client-avatar",
        getInitials(client)
    );
}

// =============================================
// CLIENT STATUS BADGE
// =============================================

function createStatusBadge(status) {
    const safeStatus =
        Object.prototype.hasOwnProperty.call(
            statusLabels,
            status
        )
            ? status
            : "inactive";

    return createElement(
        "span",
        `trainer-status-badge ${safeStatus}`,
        statusLabels[status] || "Nepoznat status"
    );
}

// =============================================
// DASHBOARD STATISTICS
// =============================================

function renderDashboardStatistics() {
    const activeClients = assignedClients.filter(
        client => client.status === "active"
    ).length;

    const now = new Date();

    const monthStart = new Date(
        now.getFullYear(),
        now.getMonth(),
        1
    );

    const nextMonth = new Date(
        now.getFullYear(),
        now.getMonth() + 1,
        1
    );

    const newClients = assignedClients.filter(client => {
        if (!client.assigned_at) return false;

        const assignedDate = new Date(client.assigned_at);

        return assignedDate >= monthStart &&
            assignedDate < nextMonth;
    }).length;

    setText("activeClientsCount", activeClients);
    setText("newClientsCount", newClients);

    // Ostale statistike jos nisu povezane

    setText("unreadMessagesCount", "—");
    setText("expiringSubscriptionsCount", "—");
}

// =============================================
// DASHBOARD CLIENTS
// =============================================

function renderDashboardClients() {
    if (!dashboardClientsList) return;

    dashboardClientsList.replaceChildren();

    const recentClients = assignedClients.slice(0, 5);

    if (!recentClients.length) {
        dashboardClientsList.appendChild(
            createEmptyState(
                "users",
                "Nema dodeljenih klijenata",
                "Klijenti će se pojaviti ovde kada budu povezani sa tvojim nalogom."
            )
        );

        refreshIcons();
        return;
    }

    recentClients.forEach(client => {
        const row = createElement(
            "button",
            "trainer-client-row"
        );

        row.type = "button";

        const avatar = createClientAvatar(client);

        const info = createElement(
            "div",
            "trainer-client-row-info"
        );

        info.append(
            createElement(
                "strong",
                "",
                getFullName(client)
            ),
            createElement(
                "span",
                "",
                statusLabels[client.status] || "Nepoznat status"
            )
        );

        row.append(
            avatar,
            info,
            createIcon("chevron-right")
        );

        row.addEventListener("click", () => {
            if (clientSearchInput) {
                clientSearchInput.value = getFullName(client);
            }

            if (clientStatusFilter) {
                clientStatusFilter.value = "all";
            }

            renderClients();
            navigateTo("clients");
        });

        dashboardClientsList.appendChild(row);
    });

    refreshIcons();
}

// =============================================
// CLIENT CARD DETAILS
// =============================================

function createClientDetail(label, value) {
    const row = createElement(
        "div",
        "trainer-client-detail"
    );

    row.append(
        createElement("span", "", label),
        createElement("strong", "", value || "—")
    );

    return row;
}

// =============================================
// CREATE CLIENT CARD
// =============================================

function createClientCard(client) {
    const card = createElement(
        "article",
        "trainer-client-card"
    );

    const header = createElement(
        "div",
        "trainer-client-card-header"
    );

    const avatar = createClientAvatar(client);

    const info = createElement(
        "div",
        "trainer-client-card-info"
    );

    info.append(
        createElement("h3", "", getFullName(client)),
        createElement("p", "", "Klijent")
    );

    header.append(avatar, info);

    const statusBadge = createStatusBadge(client.status);

    const details = createElement(
        "div",
        "trainer-client-card-details"
    );

    details.append(
        createClientDetail(
            "Telefon",
            client.phone || "Nije unet"
        ),
        createClientDetail(
            "Dodeljen treneru",
            formatDate(client.assigned_at)
        ),
        createClientDetail(
            "Aktivacija naloga",
            formatDate(client.activated_at)
        )
    );

    const actions = createElement(
        "div",
        "trainer-client-card-actions"
    );

    const profileButton = createElement(
        "button",
        "trainer-primary-button"
    );

    profileButton.type = "button";
   profileButton.disabled = !clientCardReady;
profileButton.title = "Otvori karton klijenta";

profileButton.addEventListener("click", () => {
    showClientCard(client.id);
});

    profileButton.append(
        createIcon("user-round"),
        document.createTextNode("Otvori karton")
    );

    const messageButton = createElement(
        "button",
        "secondary-button"
    );

    messageButton.type = "button";
    messageButton.disabled = true;
    messageButton.title =
        "Privatne poruke biće dostupne uskoro.";

    messageButton.setAttribute(
        "aria-label",
        "Pošalji poruku"
    );

    messageButton.appendChild(
        createIcon("message-circle")
    );

    actions.append(profileButton, messageButton);

    card.append(
        header,
        statusBadge,
        details,
        actions
    );

    return card;
}

// =============================================
// FILTER CLIENTS
// =============================================

function getFilteredClients() {
    const search = normalizeSearch(clientSearchInput?.value);
    const status = clientStatusFilter?.value || "all";
    const sort = clientSortFilter?.value || "newest";

    let clients = [...assignedClients];

    if (search) {
        clients = clients.filter(client => {
            const searchableText = normalizeSearch(
                `${getFullName(client)} ${client.phone || ""}`
            );

            return searchableText.includes(search);
        });
    }

    if (status !== "all") {
        clients = clients.filter(
            client => client.status === status
        );
    }

    clients.sort((a, b) => {
        switch (sort) {
            case "oldest":
                return new Date(a.assigned_at || 0) -
                    new Date(b.assigned_at || 0);

            case "name-asc":
                return getFullName(a).localeCompare(
                    getFullName(b),
                    "sr-Latn-RS"
                );

            case "name-desc":
                return getFullName(b).localeCompare(
                    getFullName(a),
                    "sr-Latn-RS"
                );

            case "newest":
            default:
                return new Date(b.assigned_at || 0) -
                    new Date(a.assigned_at || 0);
        }
    });

    return clients;
}

// =============================================
// RENDER CLIENTS
// =============================================

function renderClients() {
    if (!clientsGrid) return;

    const clients = getFilteredClients();

    clientsGrid.replaceChildren();

    setText(
        "clientsResultsCount",
        `Prikazano: ${clients.length} / ${assignedClients.length}`
    );

    if (!clients.length) {
        const hasClients = assignedClients.length > 0;

        clientsGrid.appendChild(
            createEmptyState(
                hasClients ? "search-x" : "users",
                hasClients
                    ? "Nema rezultata"
                    : "Nema dodeljenih klijenata",
                hasClients
                    ? "Promeni pretragu ili izabrane filtere."
                    : "Ovde će biti prikazani klijenti povezani sa tvojim nalogom.",
                true
            )
        );

        refreshIcons();
        return;
    }

    const fragment = document.createDocumentFragment();

    clients.forEach(client => {
        fragment.appendChild(createClientCard(client));
    });

    clientsGrid.appendChild(fragment);

    refreshIcons();
}

// =============================================
// CLIENT SELECT OPTIONS
// =============================================

function renderClientSelectOptions() {
    const selectIds = [
        "trainingClientFilter",
        "nutritionClientFilter",
        "progressClientFilter"
    ];

    const sortedClients = [...assignedClients].sort(
        (a, b) => getFullName(a).localeCompare(
            getFullName(b),
            "sr-Latn-RS"
        )
    );

    selectIds.forEach(id => {
        const select = document.getElementById(id);

        if (!select) return;

        const previousValue = select.value;

        const firstOption = document.createElement("option");

        if (id === "progressClientFilter") {
            firstOption.value = "";
            firstOption.textContent = "Izaberi klijenta";
        } else {
            firstOption.value = "all";
            firstOption.textContent = "Svi klijenti";
        }

        select.replaceChildren(firstOption);

        sortedClients.forEach(client => {
            const option = document.createElement("option");

            option.value = client.id;
            option.textContent = getFullName(client);

            select.appendChild(option);
        });

        const optionExists = Array.from(select.options)
            .some(option => {
                return option.value === previousValue;
            });

        if (optionExists) {
            select.value = previousValue;
        }
    });
}

// =============================================
// CLIENT FILTER EVENTS
// =============================================

function initializeClientFilters() {
    clientSearchInput?.addEventListener(
        "input",
        renderClients
    );

    clientStatusFilter?.addEventListener(
        "change",
        renderClients
    );

    clientSortFilter?.addEventListener(
        "change",
        renderClients
    );
}

// =============================================
// CLIENT LOADING ERROR
// =============================================

function renderClientsError() {
    assignedClients = [];

    setText("activeClientsCount", "—");
    setText("newClientsCount", "—");
    setText("clientsResultsCount", "Podaci nisu dostupni");

    clientsGrid?.replaceChildren(
        createEmptyState(
            "alert-circle",
            "Klijente nije moguće učitati",
            "Proveri internet konekciju ili pokušaj ponovo osvežavanjem stranice.",
            true
        )
    );

    dashboardClientsList?.replaceChildren(
        createEmptyState(
            "alert-circle",
            "Podaci nisu dostupni",
            "Lista klijenata trenutno nije dostupna."
        )
    );

    renderClientSelectOptions();
    refreshIcons();
}

// =============================================
// REFRESH TRAINER DATA
// =============================================

async function refreshTrainerData() {
    try {
        await loadAssignedClients();

        renderDashboardStatistics();
        renderDashboardClients();
        renderClients();
        renderClientSelectOptions();

        return true;

    } catch (error) {
        console.error(
            "Trainer clients loading error:",
            error?.code || error?.message
        );

        renderClientsError();

        showToast(
            "Učitavanje klijenata nije uspelo.",
            "error"
        );

        return false;
    }
}

// =============================================
// NEW CLIENT CREATED
// =============================================

async function handleClientCreated(client, message) {
    if (!client?.id) {
        throw new Error(
            "Nedostaje identifikator novog klijenta."
        );
    }

    // Ponovno ucitavanje podataka iz Supabase baze

    const refreshed = await refreshTrainerData();

    if (!refreshed) {
        throw new Error(
            "Lista klijenata nije osvežena."
        );
    }

    // Provera da li je novi klijent dostupan treneru

    const newClient = assignedClients.find(
        item => item.id === client.id
    );

    if (!newClient) {
        throw new Error(
            "Novi klijent još nije dostupan u listi."
        );
    }

    // Resetovanje filtera da novi klijent bude vidljiv

    if (clientSearchInput) {
        clientSearchInput.value = "";
    }

    if (clientStatusFilter) {
        clientStatusFilter.value = "all";
    }

    if (clientSortFilter) {
        clientSortFilter.value = "newest";
    }

    renderClients();

    // Otvaranje sekcije Moji klijenti

    navigateTo("clients");

    // Potvrda uspesnog dodavanja

    showToast(
        message ||
        `${getFullName(newClient)} je uspešno dodat. Pozivnica je poslata.`,
        "success"
    );
}

// =============================================
// CLIENT MANAGEMENT INITIALIZATION
// =============================================

function initializeClientManagement() {
    const initialized = initializeTrainerClients({
        onCreated: handleClientCreated
    });

    if (!initialized) {
        console.error(
            "Trainer client management initialization failed."
        );

        showToast(
            "Dodavanje klijenata trenutno nije dostupno.",
            "error"
        );
    }
}

// =============================================
// MOBILE SIDEBAR
// =============================================
// =============================================
// CLIENT CARD MANAGEMENT
// =============================================

let selectedCardClientId = null;
let clientCardReady = false;

function isAnyClientCardSaving() {
    return (
        isClientCardSaving() ||
        isMeasurementSaving() ||
        isClientNoteSaving() ||
        isClientPhotoSaving()
    );
}

function resetAllClientCardModules() {
    resetClientMeasurements();
    resetClientNotes();
    resetClientPhotos();
    closeClientCard();

    selectedCardClientId = null;
}

async function handleClientCardTabChange({
    tab,
    clientId
}) {
    if (
        currentPage !== "client-card" ||
        selectedCardClientId !== clientId ||
        getSelectedClient()?.id !== clientId ||
        getActiveClientTab() !== tab
    ) {
        return;
    }

    if (tab === "progress") {
        await Promise.all([
            loadClientMeasurements(clientId),
            loadClientPhotos(clientId)
        ]);
    }

    if (tab === "notes") {
        await loadClientNotes(clientId);
    }
}

async function showClientCard(clientId) {
    if (!clientCardReady) {
        showToast(
            "Karton klijenta trenutno nije dostupan.",
            "error"
        );
        return;
    }

    if (isAnyClientCardSaving()) {
        showToast(
            "Sačekaj da se završi čuvanje podataka.",
            "info"
        );
        return;
    }

    const client = assignedClients.find(
        item => item.id === clientId
    );

    if (!client) {
        showToast(
            "Nemaš pristup ovom klijentu.",
            "error"
        );
        return;
    }

    resetAllClientCardModules();

    selectedCardClientId = clientId;

    navigateTo("client-card");

    await openClientCard(clientId);
}

function initializeClientCardModules() {
    const cardInitialized =
        initializeTrainerClientCard({
            onTabChange: handleClientCardTabChange
        });

    const measurementsInitialized =
        initializeTrainerClientMeasurements();

    const notesInitialized =
        initializeTrainerClientNotes();

    const photosInitialized =
        initializeTrainerClientPhotos();

    clientCardReady = Boolean(
        cardInitialized &&
        measurementsInitialized &&
        notesInitialized &&
        photosInitialized
    );

    if (!clientCardReady) {
        console.error(
            "Client card initialization failed.",
            {
                cardInitialized,
                measurementsInitialized,
                notesInitialized,
                photosInitialized
            }
        );

        showToast(
            "Neki moduli kartona nisu dostupni.",
            "error"
        );
    }
}
function openSidebar() {
    sidebar.classList.add("open");
    sidebarOverlay.classList.add("active");
    document.body.classList.add("sidebar-open");

    menuButton.setAttribute("aria-expanded", "true");
}

function closeSidebar() {
    sidebar.classList.remove("open");
    sidebarOverlay.classList.remove("active");
    document.body.classList.remove("sidebar-open");

    menuButton.setAttribute("aria-expanded", "false");
}

function toggleSidebar() {
    if (sidebar.classList.contains("open")) {
        closeSidebar();
    } else {
        openSidebar();
    }
}

// =============================================
// PAGE NAVIGATION
// =============================================

function navigateTo(page, updateUrl = true) {
        if (
        currentPage === "client-card" &&
        page !== "client-card"
    ) {
        if (isAnyClientCardSaving()) {
            showToast(
                "Sačekaj da se završi čuvanje podataka.",
                "info"
            );

            window.history.replaceState(
                null,
                "",
                "#client-card"
            );

            return;
        }

        resetAllClientCardModules();
    }

    if (
        page === "client-card" &&
        !selectedCardClientId
    ) {
        page = "clients";

        window.history.replaceState(
            null,
            "",
            "#clients"
        );
    }
    if (
        !Object.prototype.hasOwnProperty.call(
            pageTitles,
            page
        )
    ) {
        page = "dashboard";
    }

    const targetSection = document.getElementById(
        `page-${page}`
    );

    if (!targetSection) return;

    currentPage = page;

    document.querySelectorAll(".page-section")
        .forEach(section => {
            section.classList.remove("active");
        });

    targetSection.classList.add("active");

    document.querySelectorAll(
        ".nav-item, .mobile-nav-item"
    ).forEach(button => {
        const active = button.dataset.page === page;

        button.classList.toggle("active", active);

        if (active) {
            button.setAttribute("aria-current", "page");
        } else {
            button.removeAttribute("aria-current");
        }
    });

    pageTitle.textContent = pageTitles[page];
    document.title = `${pageTitles[page]} | RĐ Coaching`;

    if (updateUrl) {
        const newHash = `#${page}`;

        if (window.location.hash !== newHash) {
            window.history.pushState(null, "", newHash);
        }
    }

    closeSidebar();

    window.scrollTo({
        top: 0,
        behavior: "instant"
    });

    refreshIcons();
}

// =============================================
// URL NAVIGATION
// =============================================

function loadPageFromUrl() {
    const page = window.location.hash.replace("#", "");

    navigateTo(page || "dashboard", false);
}

// =============================================
// NAVIGATION EVENTS
// =============================================

function initializeNavigation() {
    document.querySelectorAll("[data-page]")
        .forEach(button => {
            button.addEventListener("click", () => {
                if (button.disabled) return;

                navigateTo(button.dataset.page);
            });
        });

    window.addEventListener(
        "popstate",
        loadPageFromUrl
    );

    window.addEventListener(
        "hashchange",
        loadPageFromUrl
    );

    menuButton.addEventListener(
        "click",
        toggleSidebar
    );

    sidebarOverlay.addEventListener(
        "click",
        closeSidebar
    );

    document.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            closeSidebar();
        }
    });

    window.addEventListener("resize", () => {
        if (window.innerWidth > 900) {
            closeSidebar();
        }
    });
}

// =============================================
// LOGOUT
// =============================================

async function logout() {
    if (isLoggingOut) return;
    if (isAnyClientCardSaving()) {
        showToast(
            "Sačekaj da se završi čuvanje podataka.",
            "info"
        );
        return;
    }
    const confirmed = window.confirm(
        "Da li želiš da se odjaviš sa portala?"
    );

    if (!confirmed) return;

    isLoggingOut = true;

    logoutButton.disabled = true;
    settingsLogoutButton.disabled = true;

    try {
        const { error } = await supabase.auth.signOut({
            scope: "local"
        });

        if (error) throw error;

        currentUser = null;
        currentProfile = null;
        assignedClients = [];

        if (avatarObjectUrl) {
            URL.revokeObjectURL(avatarObjectUrl);
            avatarObjectUrl = null;
        }

        window.location.replace("login.html");

    } catch (error) {
        console.error(
            "Trainer logout error:",
            error?.code
        );

        showToast(
            "Odjava nije uspela. Pokušaj ponovo.",
            "error"
        );

        isLoggingOut = false;

        logoutButton.disabled = false;
        settingsLogoutButton.disabled = false;
    }
}

// =============================================
// LOGOUT EVENTS
// =============================================

function initializeLogout() {
    logoutButton.addEventListener("click", logout);

    settingsLogoutButton.addEventListener(
        "click",
        logout
    );
}

// =============================================
// SESSION MONITORING
// =============================================

function initializeSessionMonitoring() {
    supabase.auth.onAuthStateChange(event => {
        if (event === "SIGNED_OUT") {
                resetAllClientCardModules();
            currentUser = null;
            currentProfile = null;
            assignedClients = [];

            window.location.replace("login.html");
        }
    });
}

// =============================================
// ACCOUNT STATUS MONITORING
// =============================================

async function recheckAccountStatus() {
    if (
        !currentUser ||
        isLoggingOut ||
        isCheckingAccess
    ) {
        return;
    }

    isCheckingAccess = true;

    try {
        const allowed = await checkAccess();

        if (!allowed) return;

        await renderTrainerInformation();

const refreshed = await refreshTrainerData();

if (
    currentPage === "client-card" &&
    (
        !refreshed ||
        !assignedClients.some(
            client => client.id === selectedCardClientId
        )
    )
) {
    resetAllClientCardModules();
    navigateTo("clients");

    showToast(
        "Pristup kartonu trenutno nije dostupan.",
        "error"
    );
}

    } catch (error) {
        console.error(
            "Trainer access check error:",
            error?.message
        );

        showInitializationError(
            "Trenutno nije moguće proveriti pristup trenerskom panelu."
        );

    } finally {
        isCheckingAccess = false;
    }
}

// =============================================
// INITIALIZATION ERROR
// =============================================

function showInitializationError(message) {
    appLayout.hidden = true;
    loadingScreen.hidden = false;

    loadingScreen.querySelector(
        ".loading-spinner"
    )?.remove();

    const paragraph = loadingScreen.querySelector("p");

    if (paragraph) {
        paragraph.textContent = message;
        paragraph.style.textAlign = "center";
        paragraph.style.padding = "0 25px";
        paragraph.style.maxWidth = "400px";
    }

    if (document.getElementById("retryLoadingButton")) {
        return;
    }

    const retryButton = createElement(
        "button",
        "primary-button",
        "Pokušaj ponovo"
    );

    retryButton.id = "retryLoadingButton";
    retryButton.style.width = "220px";

    retryButton.addEventListener("click", () => {
        window.location.reload();
    });

    const loginButton = createElement(
        "button",
        "",
        "Nazad na prijavu"
    );

    loginButton.style.color = "#8da5af";

    loginButton.addEventListener("click", () => {
        window.location.replace("login.html");
    });

    loadingScreen.append(
        retryButton,
        loginButton
    );
}

// =============================================
// INITIALIZE TRAINER PORTAL
// =============================================

async function initializePortal() {
    showLoading();
    refreshIcons();

    try {
        // Provera autentifikacije i uloge

        const allowed = await checkAccess();

        if (!allowed) return;

        // Podaci trenera

        await renderTrainerInformation();

        // Datum

        renderCurrentDate();

        // Navigacija

        initializeNavigation();

        // Filteri klijenata

        initializeClientFilters();

        // Dodavanje novih klijenata

        initializeClientManagement();

        initializeClientCardModules();

        // Odjava

        initializeLogout();

        // Pracenje sesije

        initializeSessionMonitoring();

        // Ponovna provera naloga

        document.addEventListener(
            "visibilitychange",
            () => {
                if (document.visibilityState === "visible") {
                    recheckAccountStatus();
                }
            }
        );

        // Ucitavanje klijenata i statistike

        await refreshTrainerData();

        // Ucitavanje aktivne stranice

        loadPageFromUrl();

        // Prikaz portala

        hideLoading();
        refreshIcons();

    } catch (error) {
        console.error(
            "Trainer portal initialization error:",
            error?.code || error?.message
        );

        showInitializationError(
            "Došlo je do greške prilikom učitavanja trenerskog panela. Proveri internet konekciju i pokušaj ponovo."
        );
    }
}

// =============================================
// START
// =============================================

initializePortal();
