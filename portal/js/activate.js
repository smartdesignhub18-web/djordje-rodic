// =============================================
// RĐ COACHING - ACCOUNT ACTIVATION
// Smart Design Hub
// =============================================

import { supabase } from "./supabase.js";


// =============================================
// ELEMENTS
// =============================================

const loadingState =
    document.getElementById("loadingState");

const errorState =
    document.getElementById("errorState");

const formState =
    document.getElementById("formState");

const successState =
    document.getElementById("successState");

const form =
    document.getElementById("activationForm");

const passwordInput =
    document.getElementById("newPassword");

const confirmInput =
    document.getElementById("confirmPassword");

const activateButton =
    document.getElementById("activateButton");

const message =
    document.getElementById("activationMessage");

const strengthText =
    document.getElementById("strengthText");

const strengthBars =
    document.querySelectorAll(".strength-bar");


let isSubmitting = false;

let activationReady = false;


// =============================================
// ICONS
// =============================================

function refreshIcons() {

    window.lucide?.createIcons();

}

window.addEventListener("load", refreshIcons);


// =============================================
// PAGE STATES
// =============================================

function showState(state) {

    loadingState.hidden = true;

    errorState.hidden = true;

    formState.hidden = true;

    successState.hidden = true;


    state.hidden = false;

    refreshIcons();

}


function showError(text) {

    activationReady = false;

    document.getElementById(
        "activationErrorText"
    ).textContent = text;

    showState(errorState);

}


function showMessage(text) {

    message.textContent = text;

    message.hidden = false;

}


function hideMessage() {

    message.hidden = true;

    message.textContent = "";

}


// =============================================
// PASSWORD VISIBILITY
// =============================================

document.querySelectorAll(".password-toggle")
    .forEach(button => {

        button.addEventListener("click", () => {

            const input = document.getElementById(
                button.dataset.target
            );

            const visible =
                input.type === "password";

            input.type =
                visible ? "text" : "password";

            button.setAttribute(

                "aria-label",

                visible
                    ? "Sakrij lozinku"
                    : "Prikaži lozinku"

            );

            button.innerHTML = visible

                ? '<i data-lucide="eye-off"></i>'

                : '<i data-lucide="eye"></i>';

            refreshIcons();

        });

    });


// =============================================
// PASSWORD VALIDATION
// =============================================

function updateRule(id, valid) {

    document.getElementById(id)
        .classList.toggle("valid", valid);

}


function validatePassword() {

    const password = passwordInput.value;

    const confirmation = confirmInput.value;


    const rules = {

        length:
            password.length >= 8,

        uppercase:
            /[A-Z]/.test(password),

        lowercase:
            /[a-z]/.test(password),

        number:
            /[0-9]/.test(password),

        limit:
            password.length > 0 &&
            new TextEncoder()
                .encode(password).length <= 72,

        match:
            password.length > 0 &&
            password === confirmation

    };


    updateRule("ruleLength", rules.length);

    updateRule("ruleUppercase", rules.uppercase);

    updateRule("ruleLowercase", rules.lowercase);

    updateRule("ruleNumber", rules.number);

    updateRule("ruleLimit", rules.limit);

    updateRule("ruleMatch", rules.match);


    const score = [

        rules.length,

        rules.uppercase,

        rules.lowercase,

        rules.number

    ].filter(Boolean).length;


    updateStrength(score, password);


    const valid =
        Object.values(rules).every(Boolean);


    activateButton.disabled =

        !valid ||

        !activationReady ||

        isSubmitting;


    return valid;

}


// =============================================
// PASSWORD STRENGTH
// =============================================

function updateStrength(score, password) {

    strengthBars.forEach(bar => {

        bar.classList.remove(

            "weak",

            "medium",

            "good",

            "strong"

        );

    });


    if (!password) {

        strengthText.textContent = "Nije uneta";

        strengthText.style.color = "#829ba5";

        return;

    }


    const level = Math.max(1, score);


    const levels = {

        1: {
            label: "Slaba",
            className: "weak",
            color: "#ff656d"
        },

        2: {
            label: "Srednja",
            className: "medium",
            color: "#f6b94e"
        },

        3: {
            label: "Dobra",
            className: "good",
            color: "#82d48c"
        },

        4: {
            label: "Ispunjava uslove",
            className: "strong",
            color: "#20dccc"
        }

    };


    const current = levels[level];


    strengthText.textContent = current.label;

    strengthText.style.color = current.color;


    strengthBars.forEach((bar, index) => {

        if (index < level) {

            bar.classList.add(
                current.className
            );

        }

    });

}


passwordInput.addEventListener(
    "input",
    validatePassword
);

confirmInput.addEventListener(
    "input",
    validatePassword
);


// =============================================
// INITIALIZATION
// =============================================

async function initializeActivation() {

    showState(loadingState);


    try {

        const query = new URLSearchParams(
            window.location.search
        );

        const hash = new URLSearchParams(
            window.location.hash.substring(1)
        );


        // Supabase moze vratiti gresku u URL-u.

        if (

            query.has("error") ||

            query.has("error_code") ||

            hash.has("error") ||

            hash.has("error_code")

        ) {

            throw new Error(
                "Pozivnica je istekla ili je već iskorišćena. Kontaktiraj administratora."
            );

        }


        // Podrska za PKCE linkove.

        const code = query.get("code");

        if (code) {

            const { data: existing } =
                await supabase.auth.getSession();

            if (!existing.session) {

                const { error } =
                    await supabase.auth
                        .exchangeCodeForSession(code);

                if (error) throw error;

            }

        }


        // Provera aktivne sesije.

        const {

            data: { session },

            error: sessionError

        } = await supabase.auth.getSession();


        if (sessionError || !session) {

            throw new Error(
                "Otvori originalnu pozivnicu koju si dobio putem e-maila."
            );

        }


        // Provera identiteta preko Auth servera.

        const {

            data: { user },

            error: userError

        } = await supabase.auth.getUser();


        if (userError || !user) {

            throw new Error(
                "Aktivaciona sesija nije validna."
            );

        }


        // Provera korisnickog profila.

        const {

            data: profile,

            error: profileError

        } = await supabase

            .from("profiles")

            .select(`
                id,
                first_name,
                role,
                status,
                invited_at,
                activated_at
            `)

            .eq("id", user.id)

            .single();


        if (profileError || !profile) {

            throw new Error(
                "Korisnički profil nije pronađen."
            );

        }


        if (profile.status === "active") {

            throw new Error(
                "Tvoj nalog je već aktiviran. Prijavi se na portal."
            );

        }


        if (

            profile.status !== "pending" ||

            !profile.invited_at ||

            profile.activated_at ||

            !["client", "trainer"].includes(
                profile.role
            ) ||

            !user.email_confirmed_at ||

            !user.invited_at

        ) {

            throw new Error(
                "Aktivacija ovog naloga nije dozvoljena."
            );

        }


        // Uklanjanje osetljivih parametara iz URL-a.

        window.history.replaceState(

            {},

            document.title,

            window.location.pathname

        );


        if (profile.first_name) {

            document.getElementById(
                "welcomeText"
            ).textContent =

                `Dobro došao, ${profile.first_name}! Postavi svoju lozinku i pristupi RĐ Coaching platformi.`;

        }


        activationReady = true;

        showState(formState);

        validatePassword();


    } catch (error) {

        window.history.replaceState(

            {},

            document.title,

            window.location.pathname

        );

        showError(

            error.message ||

            "Pozivnica nije validna."

        );

    }

}


// =============================================
// LOADING STATE
// =============================================

function setLoading(loading) {

    isSubmitting = loading;

    passwordInput.disabled = loading;

    confirmInput.disabled = loading;


    activateButton.querySelector("span")
        .textContent = loading

            ? "Aktivacija naloga..."

            : "Aktiviraj nalog";


    validatePassword();

}


// =============================================
// SUBMIT ACTIVATION
// =============================================

form.addEventListener("submit", async event => {

    event.preventDefault();


    if (

        isSubmitting ||

        !activationReady ||

        !validatePassword()

    ) {

        return;

    }


    hideMessage();

    setLoading(true);


    try {

        const { data, error } =

            await supabase.functions.invoke(

                "activate-account",

                {

                    body: {

                        password: passwordInput.value

                    }

                }

            );


        if (error) {

            let errorMessage =
                "Aktivacija naloga nije uspela.";


            try {

                if (error.context?.json) {

                    const details =
                        await error.context.json();

                    errorMessage =
                        details.message || errorMessage;

                }

            } catch {

                // Koristimo podrazumevanu poruku.

            }


            throw new Error(errorMessage);

        }


        if (!data?.success) {

            throw new Error(

                data?.message ||

                "Aktivacija naloga nije uspela."

            );

        }


        activationReady = false;

        form.reset();


        // Nakon aktivacije trazimo novu prijavu.

        const { error: signOutError } =
            await supabase.auth.signOut({

                scope: "local"

            });


        if (signOutError) {

            showError(
                "Nalog je aktiviran, ali automatska odjava nije uspela. Otvori portal i odjavi se pre nove prijave."
            );

            return;

        }


        showState(successState);


        window.setTimeout(() => {

            window.location.replace("login.html");

        }, 3500);


    } catch (error) {

        showMessage(

            error.message ||

            "Došlo je do greške. Pokušaj ponovo."

        );

    } finally {

        setLoading(false);

    }

});


// =============================================
// START
// =============================================

initializeActivation();