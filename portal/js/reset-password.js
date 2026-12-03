// =============================================
// RĐ COACHING - PASSWORD RESET
// Smart Design Hub
// =============================================

import { supabase } from "./supabase.js";


// =============================================
// ELEMENTS
// =============================================

const $ = id => document.getElementById(id);

const states = [
    "loadingState",
    "requestState",
    "emailSentState",
    "passwordState",
    "successState",
    "errorState"
];

const requestForm = $("requestForm");
const requestButton = $("requestButton");
const requestMessage = $("requestMessage");

const emailInput = $("resetEmail");
const resendButton = $("resendButton");

const passwordForm = $("passwordForm");
const passwordInput = $("newPassword");
const confirmInput = $("confirmPassword");

const passwordButton = $("passwordButton");
const passwordMessage = $("passwordMessage");

const strengthText = $("strengthText");

const strengthBars =
    document.querySelectorAll(".strength-bar");


let recoveryReady = false;

let recoveryUserId = null;

let requestLoading = false;

let passwordLoading = false;

let resendTimer = null;

let resendAvailableAt = 0;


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

function showState(stateId) {

    states.forEach(id => {

        $(id).hidden = id !== stateId;

    });

    refreshIcons();

}


function showMessage(element, text) {

    element.textContent = text;

    element.hidden = false;

}


function hideMessage(element) {

    element.hidden = true;

    element.textContent = "";

}


function showError(text) {

    recoveryReady = false;

    recoveryUserId = null;

    $("errorText").textContent = text;

    showState("errorState");

}


// =============================================
// CLEAN URL
// =============================================

function cleanUrl() {

    window.history.replaceState(

        {},

        document.title,

        window.location.pathname

    );

}


// =============================================
// ERROR TRANSLATION
// =============================================

function translateError(error) {

    const code = error?.code;

    const message =
        String(error?.message || "").toLowerCase();


    if (

        error?.status === 429 ||

        code === "over_email_send_rate_limit" ||

        code === "over_request_rate_limit" ||

        message.includes("rate limit")

    ) {

        return "Previše zahteva. Sačekaj nekoliko minuta i pokušaj ponovo.";

    }


    if (code === "same_password") {

        return "Nova lozinka mora biti drugačija od prethodne.";

    }


    if (code === "weak_password") {

        return "Lozinka ne ispunjava bezbednosne uslove.";

    }


    if (

        code === "session_not_found" ||

        code === "refresh_token_not_found" ||

        code === "otp_expired"

    ) {

        return "Sesija je istekla. Zatraži novi link za promenu lozinke.";

    }


    if (

        message.includes("failed to fetch") ||

        message.includes("network")

    ) {

        return "Proveri internet konekciju i pokušaj ponovo.";

    }


    return "Došlo je do greške. Pokušaj ponovo.";

}


// =============================================
// RESEND COUNTDOWN
// =============================================

function startCountdown(seconds = 60) {

    clearInterval(resendTimer);

    resendAvailableAt =
        Date.now() + seconds * 1000;


    function updateCountdown() {

        const remaining = Math.max(

            0,

            Math.ceil(
                (resendAvailableAt - Date.now()) / 1000
            )

        );


        if (remaining > 0) {

            resendButton.disabled = true;

            resendButton.textContent =
                `Pošalji ponovo (${remaining}s)`;

        } else {

            clearInterval(resendTimer);

            resendButton.disabled = false;

            resendButton.textContent =
                "Pošalji link ponovo";

        }

    }


    updateCountdown();

    resendTimer =
        window.setInterval(updateCountdown, 1000);

}


// =============================================
// REQUEST PASSWORD RESET
// =============================================

requestForm.addEventListener(
    "submit",
    async event => {

        event.preventDefault();


        if (requestLoading) return;


        if (Date.now() < resendAvailableAt) {

            showMessage(

                requestMessage,

                "Sačekaj pre slanja novog zahteva."

            );

            return;

        }


        hideMessage(requestMessage);


        const email =
            emailInput.value.trim();


        if (!email) {

            showMessage(

                requestMessage,

                "Unesi svoju e-mail adresu."

            );

            return;

        }


        requestLoading = true;

        requestButton.disabled = true;

        emailInput.disabled = true;

        requestButton.querySelector("span")
            .textContent = "Slanje linka...";


        try {

            const redirectTo = new URL(

                "reset-password.html",

                window.location.href

            ).href;


            const { error } =
                await supabase.auth
                    .resetPasswordForEmail(email, {

                        redirectTo

                    });


            // Ne otkrivamo da li nalog postoji.

            if (

                error &&

                error.code !== "user_not_found"

            ) {

                throw error;

            }


            showState("emailSentState");

            startCountdown(60);


        } catch (error) {

            showMessage(

                requestMessage,

                translateError(error)

            );


        } finally {

            requestLoading = false;

            requestButton.disabled = false;

            emailInput.disabled = false;

            requestButton.querySelector("span")
                .textContent = "Pošalji link";

        }

    }
);


// =============================================
// RESEND LINK
// =============================================

resendButton.addEventListener("click", () => {

    if (Date.now() < resendAvailableAt) return;

    hideMessage(requestMessage);

    showState("requestState");

});


// =============================================
// PASSWORD VISIBILITY
// =============================================

document.querySelectorAll(".password-toggle")
    .forEach(button => {

        button.addEventListener("click", () => {

            const input =
                $(button.dataset.target);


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

    $(id).classList.toggle("valid", valid);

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


    passwordButton.disabled =

        !valid ||

        !recoveryReady ||

        passwordLoading;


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


    const level = Math.max(1, score);

    const current = levels[level];


    strengthText.textContent = current.label;

    strengthText.style.color = current.color;


    strengthBars.forEach((bar, index) => {

        if (index < level) {

            bar.classList.add(current.className);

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

async function initializeReset() {

    showState("loadingState");


    const query = new URLSearchParams(

        window.location.search

    );


    const hash = new URLSearchParams(

        window.location.hash.substring(1)

    );


    const tokenHash = query.get("token_hash");

    const type = query.get("type");


    if (

        query.has("error") ||

        query.has("error_code") ||

        hash.has("error") ||

        hash.has("error_code")

    ) {

        cleanUrl();

        showError(

            "Link je istekao ili je već iskorišćen. Zatraži novi link."

        );

        return;

    }


    // Obicno otvaranje stranice:
    // prikaz forme za slanje zahteva.

    if (!tokenHash && !type) {

        showState("requestState");

        return;

    }


    // Dozvoljavamo samo recovery token.

    if (!tokenHash || type !== "recovery") {

        cleanUrl();

        showError(

            "Link za promenu lozinke nije ispravan."

        );

        return;

    }


    cleanUrl();


    try {

        // Provera jednokratnog recovery tokena.

        const { data, error } =
            await supabase.auth.verifyOtp({

                token_hash: tokenHash,

                type: "recovery"

            });


        if (

            error ||

            !data?.session ||

            !data?.user

        ) {

            throw new Error(

                "Link je istekao ili je već iskorišćen."

            );

        }


        const {

            data: { user },

            error: userError

        } = await supabase.auth.getUser();


        if (

            userError ||

            !user ||

            user.id !== data.user.id

        ) {

            throw new Error(

                "Sesija za promenu lozinke nije validna."

            );

        }


        recoveryUserId = user.id;

        recoveryReady = true;


        showState("passwordState");

        validatePassword();


    } catch (error) {

        showError(

            error.message ||

            "Link nije validan."

        );

    }

}


// =============================================
// PASSWORD SUBMIT
// =============================================

passwordForm.addEventListener(

    "submit",

    async event => {

        event.preventDefault();


        if (

            passwordLoading ||

            !recoveryReady ||

            !validatePassword()

        ) {

            return;

        }


        hideMessage(passwordMessage);


        passwordLoading = true;

        passwordInput.disabled = true;

        confirmInput.disabled = true;


        passwordButton.querySelector("span")
            .textContent = "Čuvanje lozinke...";


        validatePassword();


        try {

            // Provera da se nalog nije promenio
            // u drugom tabu pregledača.

            const {

                data: { user },

                error: userError

            } = await supabase.auth.getUser();


            if (

                userError ||

                !user ||

                user.id !== recoveryUserId

            ) {

                showError(

                    "Sesija više nije validna. Zatraži novi link."

                );

                return;

            }


            // Promena lozinke preko Supabase Auth.

            const { error } =
                await supabase.auth.updateUser({

                    password: passwordInput.value

                });


            if (error) throw error;


            recoveryReady = false;

            recoveryUserId = null;

            passwordForm.reset();


            // Odjava svih sesija korisnika.

            const { error: signOutError } =
                await supabase.auth.signOut({

                    scope: "global"

                });


            if (signOutError) {

                showError(

                    "Lozinka je promenjena, ali automatska odjava nije uspela. Odjavi se sa portala i prijavi ponovo."

                );

                return;

            }


            showState("successState");


            window.setTimeout(() => {

                window.location.replace(

                    "login.html"

                );

            }, 3500);


        } catch (error) {

            showMessage(

                passwordMessage,

                translateError(error)

            );


        } finally {

            passwordLoading = false;

            passwordInput.disabled = false;

            confirmInput.disabled = false;


            passwordButton.querySelector("span")
                .textContent = "Sačuvaj novu lozinku";


            validatePassword();

        }

    }

);


// =============================================
// START
// =============================================

initializeReset();