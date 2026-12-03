// =============================================
// RD COACHING - LOGIN
// =============================================

import { supabase } from "./supabase.js";

import {
    signIn,
    signOut,
    getCurrentProfile,
    isActiveAccount,
    translateAuthError
} from "./auth.js";

import {
    redirectByRole
} from "./router.js";


const form =
    document.getElementById("loginForm");

const emailInput =
    document.getElementById("email");

const passwordInput =
    document.getElementById("password");

const togglePassword =
    document.getElementById("togglePassword");

const loginButton =
    document.getElementById("loginButton");

const buttonText =
    document.getElementById("buttonText");

const buttonSpinner =
    document.getElementById("buttonSpinner");

const buttonArrow =
    document.getElementById("buttonArrow");

const authMessage =
    document.getElementById("authMessage");

const forgotPassword =
    document.getElementById("forgotPassword");


// =============================================
// PRIKAZ PORUKA
// =============================================

function showMessage(message, type = "error") {

    authMessage.textContent = message;

    authMessage.className =
        `auth-message ${type}`;

    authMessage.hidden = false;

}


function hideMessage() {

    authMessage.hidden = true;

    authMessage.textContent = "";

}


// =============================================
// LOADING STANJE
// =============================================

function setLoading(isLoading) {

    loginButton.disabled = isLoading;

    emailInput.disabled = isLoading;

    passwordInput.disabled = isLoading;

    togglePassword.disabled = isLoading;

    buttonSpinner.hidden = !isLoading;

    buttonArrow.hidden = isLoading;

    buttonText.textContent = isLoading
        ? "Prijavljivanje..."
        : "Prijavi se";

}


// =============================================
// PRIKAZIVANJE LOZINKE
// =============================================

togglePassword.addEventListener("click", () => {

    const isVisible =
        passwordInput.type === "text";

    passwordInput.type =
        isVisible ? "password" : "text";

    togglePassword.innerHTML = isVisible
        ? '<i data-lucide="eye"></i>'
        : '<i data-lucide="eye-off"></i>';

    togglePassword.setAttribute(
        "aria-label",
        isVisible
            ? "Prikaži lozinku"
            : "Sakrij lozinku"
    );

    togglePassword.setAttribute(
        "aria-pressed",
        String(!isVisible)
    );

    window.lucide?.createIcons();

});


// =============================================
// PROVERA STATUSA I PREUSMERAVANJE
// =============================================

async function openDashboard() {

    const profile =
        await getCurrentProfile();

    if (!profile) {

        await signOut();

        showMessage(
            "Korisnički profil nije pronađen."
        );

        return;

    }

    if (!isActiveAccount(profile)) {

        await signOut();

        showMessage(
            "Tvoj nalog nije aktivan. Kontaktiraj trenera."
        );

        return;

    }

    showMessage(
        "Uspešna prijava. Otvaranje portala...",
        "success"
    );

    redirectByRole(profile.role);

}


// =============================================
// LOGIN FORMULAR
// =============================================

form.addEventListener("submit", async (event) => {

    event.preventDefault();

    hideMessage();

    const email =
        emailInput.value.trim();

    const password =
        passwordInput.value;

    if (!email || !password) {

        showMessage(
            "Unesi e-mail adresu i lozinku."
        );

        return;

    }

    setLoading(true);

    try {

        await signIn(email, password);

        await openDashboard();

    } catch (error) {

        console.error("Login error:", error);

        showMessage(
            translateAuthError(error)
        );

    } finally {

        setLoading(false);

    }

});


// =============================================
// PRIVREMENA OPCIJA ZA RESET LOZINKE
// =============================================

forgotPassword.addEventListener("click", (event) => {

    event.preventDefault();

    showMessage(
        "Promena zaboravljene lozinke biće dostupna uskoro."
    );

});


// =============================================
// PROVERA POSTOJECE SESIJE
// =============================================

async function checkExistingSession() {

    setLoading(true);

    try {

        const { data, error } =
            await supabase.auth.getSession();

        if (error) {
            throw error;
        }

        if (data.session) {

            await openDashboard();

        }

    } catch (error) {

        console.error("Session error:", error);

        showMessage(
            translateAuthError(error)
        );

    } finally {

        setLoading(false);

    }

}

checkExistingSession();