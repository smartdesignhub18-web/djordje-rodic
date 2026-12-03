// =============================================
// RĐ COACHING - ADMIN USER MANAGEMENT
// Smart Design Hub
// =============================================

import { supabase } from "./supabase.js";

import {
    refreshIcons,
    getInitials,
    setText
} from "./ui.js";


let allUsers = [];
let currentAdminId = null;
let currentScope = "all";
let isLoading = false;
let isUpdating = false;


const ROLE_LABELS = {

    super_admin: "Super administrator",
    trainer: "Trener",
    client: "Klijent"

};


const STATUS_LABELS = {

    pending: "Čeka aktivaciju",
    active: "Aktivan",
    inactive: "Deaktiviran",
    archived: "Arhiviran"

};


// =============================================
// ADMIN STATISTIKA
// =============================================

export async function loadAdminStats() {

    const { data, error } = await supabase.rpc(
        "rd_admin_stats"
    );

    if (error) {

        console.error("Statistics error:", error);

        [
            "totalUsers",
            "totalTrainers",
            "totalClients",
            "usersTotal",
            "usersActive",
            "usersPending",
            "usersInactive"
        ].forEach(id => setText(id, "—"));

        return false;

    }


    setText("totalUsers", data.total_users ?? 0);

    setText("totalTrainers", data.active_trainers ?? 0);

    setText("totalClients", data.active_clients ?? 0);


    setText("usersTotal", data.total_users ?? 0);

    setText("usersActive", data.active_users ?? 0);

    setText("usersPending", data.pending_users ?? 0);

    setText("usersInactive", data.inactive_users ?? 0);


    // Pretplate povezujemo u narednoj fazi

    setText("totalSubscriptions", "—");

    return true;

}


// =============================================
// UCITAVANJE KORISNIKA
// =============================================

export async function loadAdminUsers() {

    if (isLoading || isUpdating) return;

    isLoading = true;


    const refreshButton =
        document.getElementById("refreshUsersButton");

    const tableBody =
        document.getElementById("usersTableBody");

    const emptyState =
        document.getElementById("usersEmptyState");


    refreshButton.disabled = true;

    emptyState.hidden = true;

    tableBody.replaceChildren();

    setText(
        "usersResultInfo",
        "Učitavanje korisnika..."
    );


    try {

        const { data, error } = await supabase.rpc(
            "rd_admin_list_users"
        );

        if (error) throw error;


        allUsers = data || [];

        renderUsers();

        return true;

    } catch (error) {

        console.error("Load users error:", error);

        allUsers = [];

        showMessage(
            "Nije moguće učitati korisnike. Pokušaj ponovo.",
            true
        );

        setText(
            "usersResultInfo",
            "Učitavanje nije uspelo."
        );

        return false;

    } finally {

        isLoading = false;

        refreshButton.disabled = false;

    }

}


// =============================================
// PRETRAGA I FILTERI
// =============================================

function getFilteredUsers() {

    const search = document
        .getElementById("usersSearch")
        .value
        .trim()
        .toLowerCase();


    const role = document
        .getElementById("usersRoleFilter")
        .value;


    const status = document
        .getElementById("usersStatusFilter")
        .value;


    return allUsers.filter(user => {

        const searchableText = [

            user.first_name,
            user.last_name,
            user.email

        ].filter(Boolean).join(" ").toLowerCase();


        const matchesSearch =
            searchableText.includes(search);


        const matchesScope =
            currentScope === "all" ||
            user.role === currentScope;


        const matchesRole =
            role === "all" ||
            user.role === role;


        const matchesStatus =
            status === "all" ||
            user.status === status;


        return (
            matchesSearch &&
            matchesScope &&
            matchesRole &&
            matchesStatus
        );

    });

}


// =============================================
// PRIKAZ KORISNIKA
// =============================================

function renderUsers() {

    const tableBody =
        document.getElementById("usersTableBody");

    const emptyState =
        document.getElementById("usersEmptyState");


    const filteredUsers = getFilteredUsers();

    tableBody.replaceChildren();


    emptyState.hidden =
        filteredUsers.length !== 0;


    filteredUsers.forEach(user => {

        tableBody.appendChild(
            createUserRow(user)
        );

    });


    setText(
        "usersResultInfo",
        `Prikazano ${filteredUsers.length} od ${allUsers.length} korisnika.`
    );


    refreshIcons();

}


// =============================================
// KREIRANJE REDA KORISNIKA
// =============================================

function createUserRow(user) {

    const row = document.createElement("tr");


    // IME I EMAIL

    const nameCell = createCell("Korisnik");

    const userCell = createElement(
        "div",
        "user-cell"
    );


    const avatar = createElement(
        "div",
        "user-avatar",
        getInitials(
            user.first_name,
            user.last_name
        )
    );


    const details = createElement(
        "div",
        "user-cell-details"
    );


    const fullName = [

        user.first_name,
        user.last_name

    ].filter(Boolean).join(" ");


    details.append(

        createElement(
            "strong",
            "",
            fullName || "Bez imena"
        ),

        createElement(
            "small",
            "",
            user.email || "Bez e-mail adrese"
        )

    );


    userCell.append(avatar, details);

    nameCell.appendChild(userCell);


    // ULOGA

    const roleCell = createCell("Uloga");

    roleCell.appendChild(

        createElement(
            "span",
            `role-badge ${user.role}`,
            ROLE_LABELS[user.role] || user.role
        )

    );


    // STATUS

    const statusCell = createCell("Status");

    const statusBadge = createElement(
        "span",
        `status-badge ${user.status}`
    );


    statusBadge.append(

        createElement(
            "span",
            "status-dot"
        ),

        document.createTextNode(
            STATUS_LABELS[user.status] ||
            user.status
        )

    );


    statusCell.appendChild(statusBadge);


    // DATUM REGISTRACIJE

    const dateCell = createCell("Registrovan");

    dateCell.textContent = formatDate(
        user.created_at
    );


    // AKCIJE

    const actionsCell = createCell("Akcije");

    actionsCell.appendChild(
        createUserActions(user)
    );


    row.append(

        nameCell,
        roleCell,
        statusCell,
        dateCell,
        actionsCell

    );


    return row;

}


// =============================================
// AKCIJE NAD KORISNICKIM NALOZIMA
// =============================================

function createUserActions(user) {

    const wrapper = createElement(
        "div",
        "user-actions"
    );


    // ZASTITA ADMINISTRATORA

    if (

        user.role === "super_admin" ||
        user.id === currentAdminId

    ) {

        const protectedAccount = createElement(
            "span",
            "protected-account"
        );


        const icon = document.createElement("i");

        icon.setAttribute(
            "data-lucide",
            "shield-check"
        );


        protectedAccount.append(

            icon,

            document.createTextNode(
                "Zaštićen nalog"
            )

        );


        wrapper.appendChild(protectedAccount);

        return wrapper;

    }


    // NALOG CEKA PRVU AKTIVACIJU

    if (user.status === "pending") {

        wrapper.appendChild(

            createElement(
                "span",
                "protected-account",
                "Čeka aktivaciju"
            )

        );

        return wrapper;

    }


    // AKTIVAN NALOG

    if (user.status === "active") {

        wrapper.appendChild(

            createActionButton(
                user,
                "inactive",
                "Deaktiviraj",
                true
            )

        );

    }


    // DEAKTIVIRAN ILI ARHIVIRAN NALOG

    if (

        user.status === "inactive" ||
        user.status === "archived"

    ) {

        wrapper.appendChild(

            createActionButton(
                user,
                "active",
                "Aktiviraj"
            )

        );

    }


    // ARHIVIRANJE

    if (user.status !== "archived") {

        wrapper.appendChild(

            createActionButton(
                user,
                "archived",
                "Arhiviraj",
                true
            )

        );

    }


    return wrapper;

}


// =============================================
// DUGMAD ZA PROMENU STATUSA
// =============================================

function createActionButton(
    user,
    newStatus,
    label,
    danger = false
) {

    const button = createElement(

        "button",

        `user-action-button ${danger ? "danger" : ""}`,

        label

    );


    button.type = "button";

    button.disabled = isUpdating || isLoading;


    button.addEventListener("click", () => {

        changeUserStatus(
            user,
            newStatus,
            button
        );

    });


    return button;

}


// =============================================
// PROMENA STATUSA U BAZI
// =============================================

async function changeUserStatus(
    user,
    newStatus,
    button
) {

    if (isUpdating || isLoading) return;


    const fullName = [

        user.first_name,
        user.last_name

    ].filter(Boolean).join(" ") ||
        user.email ||
        "Korisnik";


    const confirmed = window.confirm(

        `Korisnik: ${fullName}\n\n` +

        `Novi status: ${STATUS_LABELS[newStatus]}\n\n` +

        "Da li želiš da potvrdiš ovu promenu?"

    );


    if (!confirmed) return;


    isUpdating = true;

    button.disabled = true;

    button.textContent = "Sačekaj...";


    document.querySelectorAll(".user-action-button")
        .forEach(item => item.disabled = true);


    document.getElementById(
        "refreshUsersButton"
    ).disabled = true;


    hideMessage();


    try {

        const { error } = await supabase.rpc(

            "rd_admin_set_user_status",

            {

                p_user_id: user.id,

                p_new_status: newStatus

            }

        );


        if (error) throw error;


        isUpdating = false;


        const results = await Promise.all([

            loadAdminUsers(),

            loadAdminStats()

        ]);


        if (results.every(Boolean)) {

            showMessage(
                "Status korisnika je uspešno promenjen."
            );

        } else {

            showMessage(
                "Status je promenjen, ali osvežavanje podataka nije uspelo.",
                true
            );

        }


    } catch (error) {

        console.error("Update status error:", error);

        showMessage(

            "Promena statusa nije uspela.",

            true

        );

    } finally {

        isUpdating = false;

        document.getElementById(
            "refreshUsersButton"
        ).disabled = false;

        renderUsers();

    }

}


// =============================================
// OTVARANJE MODULA
// =============================================

export async function openUsersModule(
    scope = "all"
) {

    currentScope = scope;


    const roleFilter =
        document.getElementById("usersRoleFilter");


    const titles = {

        all: "Svi korisnici",

        trainer: "Treneri",

        client: "Klijenti"

    };


    setText(
        "usersPageTitle",
        titles[scope] || "Svi korisnici"
    );


    document.getElementById(
        "usersSearch"
    ).value = "";


    document.getElementById(
        "usersStatusFilter"
    ).value = "all";


    roleFilter.value =
        scope === "all" ? "all" : scope;


    roleFilter.disabled =
        scope !== "all";


    hideMessage();

    renderUsers();


    await Promise.all([

        loadAdminUsers(),

        loadAdminStats()

    ]);

}


// =============================================
// POMOCNE FUNKCIJE
// =============================================

function createElement(
    tag,
    className = "",
    text = ""
) {

    const element = document.createElement(tag);

    if (className) {

        element.className = className;

    }

    if (text) {

        element.textContent = text;

    }

    return element;

}


function createCell(label) {

    const cell = document.createElement("td");

    cell.dataset.label = label;

    return cell;

}


function formatDate(value) {

    if (!value) return "—";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {

        return "—";

    }

    return date.toLocaleDateString("sr-Latn-RS");

}


function showMessage(message, error = false) {

    const element =
        document.getElementById("usersMessage");


    element.textContent = message;

    element.classList.toggle("error", error);

    element.hidden = false;

}


function hideMessage() {

    document.getElementById(
        "usersMessage"
    ).hidden = true;

}


// =============================================
// INICIJALIZACIJA
// =============================================

export function initAdminUsers(profile) {

    currentAdminId = profile.id;


    document.getElementById("usersSearch")
        .addEventListener("input", renderUsers);


    document.getElementById("usersRoleFilter")
        .addEventListener("change", renderUsers);


    document.getElementById("usersStatusFilter")
        .addEventListener("change", renderUsers);


    document.getElementById("refreshUsersButton")
        .addEventListener("click", async () => {

            hideMessage();

            await Promise.all([

                loadAdminUsers(),

                loadAdminStats()

            ]);

        });

}