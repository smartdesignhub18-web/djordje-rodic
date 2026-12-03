// =============================================
// RĐ COACHING - SUPER ADMIN
// Smart Design Hub
// =============================================

import { CONFIG } from "./config.js";

import {
    requireRole
} from "./guard.js";

import {
    signOut
} from "./auth.js";

import {
    initDashboard
} from "./dashboard.js";

import {
    initAdminUsers
} from "./admin-users.js";

import {
    initCreateUser
} from "./admin-create-user.js";

import {
    refreshIcons,
    getInitials,
    setText,
    showDashboardMessage
} from "./ui.js";


// =============================================
// INICIJALIZACIJA
// =============================================

async function initAdmin() {

    try {

        const profile = await requireRole(
            CONFIG.ROLES.SUPER_ADMIN
        );


        if (!profile) return;


        const fullName = [

            profile.first_name,

            profile.last_name

        ].filter(Boolean).join(" ");


        setText(
            "userName",
            fullName || "Administrator"
        );


        setText(

            "userAvatar",

            getInitials(
                profile.first_name,
                profile.last_name
            )

        );


        setText(

            "welcomeMessage",

            `Dobro došao, ${profile.first_name || "administratore"}!`

        );


        setText(

            "appVersion",

            CONFIG.APP_VERSION || "1.0.0"

        );


        // INICIJALIZACIJA MODULA

        initAdminUsers(profile);

initCreateUser();

initDashboard();

initLogout();

refreshIcons();


        document.getElementById(
            "dashboard"
        ).hidden = false;


    } catch (error) {

        console.error(
            "Admin initialization error:",
            error
        );


        const message =
            document.createElement("p");

        message.textContent =
            "Nije moguće učitati administratorski panel. Osveži stranicu i pokušaj ponovo.";

        message.style.padding = "30px";

        message.style.textAlign = "center";

        message.style.color = "#f87171";

        document.body.appendChild(message);

    }

}


// =============================================
// ODJAVLJIVANJE
// =============================================

function initLogout() {

    const button =
        document.getElementById("logoutButton");


    button.addEventListener("click", async () => {

        button.disabled = true;


        try {

            await signOut();


            window.location.replace(
                "./login.html"
            );


        } catch (error) {

            console.error(
                "Logout error:",
                error
            );


            showDashboardMessage(
                "Odjava nije uspela. Pokušaj ponovo."
            );


            button.disabled = false;

        }

    });

}


initAdmin();