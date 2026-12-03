
// =============================================
// RĐ COACHING - CHANGE PASSWORD
// Smart Design Hub
// =============================================

import { supabase } from "./supabase.js";


// =============================================
// GLOBAL STATE
// =============================================

let isChangingPassword = false;

let passwordChanged = false;

let previousFocus = null;


// =============================================
// ELEMENTS
// =============================================

const elements = {

    modal: document.getElementById("passwordModal"),

    openButton: document.getElementById("changePasswordButton"),

    closeButton: document.getElementById("closePasswordModal"),

    cancelButton: document.getElementById("cancelPasswordButton"),

    saveButton: document.getElementById("savePasswordButton"),

    form: document.getElementById("changePasswordForm"),

    currentPassword: document.getElementById("currentPassword"),

    newPassword: document.getElementById("newPassword"),

    confirmPassword: document.getElementById("confirmNewPassword"),

    feedback: document.getElementById("passwordFeedback"),

    appLayout: document.getElementById("appLayout"),

    toggles: document.querySelectorAll("[data-password-target]")

};


// =============================================
// ICONS
// =============================================

function refreshIcons() {

    window.lucide?.createIcons();

}


// =============================================
// FEEDBACK
// =============================================

function showFeedback(message, type = "info") {

    elements.feedback.textContent = message;

    elements.feedback.classList.remove(

        "success",

        "error",

        "info"

    );

    elements.feedback.classList.add(type);

    elements.feedback.hidden = false;

}


function hideFeedback() {

    elements.feedback.hidden = true;

    elements.feedback.textContent = "";

}


// =============================================
// PASSWORD VALIDATION
// =============================================

function getPasswordRules() {

    const password = elements.newPassword.value;

    const confirmation = elements.confirmPassword.value;


    return {

        passwordRuleLength:

            password.length >= 8 &&

            new TextEncoder().encode(password).length <= 72,


        passwordRuleUppercase:

            /[A-Z]/.test(password),


        passwordRuleLowercase:

            /[a-z]/.test(password),


        passwordRuleNumber:

            /[0-9]/.test(password),


        passwordRuleSpecial:

            /[^A-Za-z0-9\s]/.test(password),


        passwordRuleMatch:

            password.length > 0 &&

            password === confirmation

    };

}


// =============================================
// UPDATE PASSWORD REQUIREMENTS
// =============================================

function updatePasswordRequirements() {

    const rules = getPasswordRules();


    Object.entries(rules).forEach(([id, valid]) => {

        const rule = document.getElementById(id);

        if (!rule) return;


        rule.classList.toggle("valid", valid);

        rule.classList.remove("invalid");


        const oldIcon = rule.querySelector("i, svg");


        const newIcon = document.createElement("i");

        newIcon.setAttribute(

            "data-lucide",

            valid ? "check-circle" : "circle"

        );


        if (oldIcon) {

            oldIcon.replaceWith(newIcon);

        } else {

            rule.prepend(newIcon);

        }

    });


    const newPasswordValid =

        rules.passwordRuleLength &&

        rules.passwordRuleUppercase &&

        rules.passwordRuleLowercase &&

        rules.passwordRuleNumber &&

        rules.passwordRuleSpecial;


    const hasNewPassword =

        elements.newPassword.value.length > 0;


    const hasConfirmation =

        elements.confirmPassword.value.length > 0;


    elements.newPassword.classList.toggle(

        "is-valid",

        hasNewPassword && newPasswordValid

    );


    elements.newPassword.classList.toggle(

        "is-invalid",

        hasNewPassword && !newPasswordValid

    );


    elements.confirmPassword.classList.toggle(

        "is-valid",

        hasConfirmation && rules.passwordRuleMatch

    );


    elements.confirmPassword.classList.toggle(

        "is-invalid",

        hasConfirmation && !rules.passwordRuleMatch

    );


    const allValid =

        Object.values(rules).every(Boolean);


    const hasCurrentPassword =

        elements.currentPassword.value.length > 0;


    const differentPassword =

        elements.currentPassword.value !==

        elements.newPassword.value;


    elements.saveButton.disabled =

        isChangingPassword ||

        passwordChanged ||

        !allValid ||

        !hasCurrentPassword ||

        !differentPassword;


    refreshIcons();


    return (

        allValid &&

        hasCurrentPassword &&

        differentPassword

    );

}


// =============================================
// SHOW / HIDE PASSWORD
// =============================================

function setPasswordVisibility(button, visible) {

    const targetId = button.dataset.passwordTarget;

    const input = document.getElementById(targetId);

    if (!input) return;


    input.type = visible ? "text" : "password";


    button.innerHTML = visible

        ? '<i data-lucide="eye-off"></i>'

        : '<i data-lucide="eye"></i>';


    button.setAttribute(

        "aria-label",

        visible ? "Sakrij lozinku" : "Prikaži lozinku"

    );


    button.setAttribute(

        "aria-pressed",

        String(visible)

    );


    refreshIcons();

}


function togglePasswordVisibility(button) {

    const targetId = button.dataset.passwordTarget;

    const input = document.getElementById(targetId);

    if (!input) return;


    setPasswordVisibility(

        button,

        input.type === "password"

    );

}


// =============================================
// RESET FORM
// =============================================

function resetPasswordForm() {

    elements.form.reset();


    [

        elements.currentPassword,

        elements.newPassword,

        elements.confirmPassword

    ].forEach(input => {

        input.classList.remove(

            "is-valid",

            "is-invalid"

        );

    });


    elements.toggles.forEach(button => {

        setPasswordVisibility(button, false);

    });


    hideFeedback();

    updatePasswordRequirements();

}


// =============================================
// OPEN MODAL
// =============================================

function openPasswordModal() {

    if (isChangingPassword || passwordChanged) return;


    previousFocus = document.activeElement;


    resetPasswordForm();


    elements.modal.hidden = false;


    document.body.classList.add(

        "password-modal-open"

    );


    if (elements.appLayout) {

        elements.appLayout.inert = true;

    }


    elements.currentPassword.focus();

    refreshIcons();

}


// =============================================
// CLOSE MODAL
// =============================================

function closePasswordModal() {

    if (isChangingPassword || passwordChanged) return;


    elements.modal.hidden = true;


    document.body.classList.remove(

        "password-modal-open"

    );


    if (elements.appLayout) {

        elements.appLayout.inert = false;

    }


    resetPasswordForm();


    previousFocus?.focus();

}


// =============================================
// LOADING STATE
// =============================================

function setLoadingState(loading) {

    isChangingPassword = loading;


    elements.currentPassword.disabled = loading;

    elements.newPassword.disabled = loading;

    elements.confirmPassword.disabled = loading;

    elements.closeButton.disabled = loading;

    elements.cancelButton.disabled = loading;


    elements.toggles.forEach(button => {

        button.disabled = loading;

    });


    if (loading) {

        elements.saveButton.disabled = true;


        elements.saveButton.innerHTML = `

            <span class="button-spinner"></span>

            Promena lozinke...

        `;

    } else {

        elements.saveButton.innerHTML = `

            <i data-lucide="lock-keyhole"></i>

            Promeni lozinku

        `;


        updatePasswordRequirements();

    }


    refreshIcons();

}


// =============================================
// AUTH ERROR TRANSLATION
// =============================================

function translatePasswordError(error) {

    const code = error?.code || "";

    const message =

        (error?.message || "").toLowerCase();


    if (

        code === "invalid_credentials" ||

        message.includes("invalid login credentials")

    ) {

        return "Trenutna lozinka nije ispravna.";

    }


    if (

        code === "same_password" ||

        message.includes("different from the old")

    ) {

        return "Nova lozinka mora biti drugačija od trenutne.";

    }


    if (code === "weak_password") {

        return "Nova lozinka ne ispunjava sigurnosne uslove.";

    }


    if (

        code === "over_request_rate_limit" ||

        error?.status === 429

    ) {

        return "Previše pokušaja. Sačekaj malo i pokušaj ponovo.";

    }


    if (

        code === "session_not_found" ||

        code === "session_expired"

    ) {

        return "Tvoja sesija je istekla. Prijavi se ponovo.";

    }


    if (code === "reauthentication_needed") {

        return "Potrebna je dodatna potvrda identiteta. Pokušaj ponovo nakon prijave.";

    }


    if (

        message.includes("failed to fetch") ||

        message.includes("network")

    ) {

        return "Proveri internet konekciju i pokušaj ponovo.";

    }


    return "Promena lozinke nije uspela. Pokušaj ponovo.";

}


// =============================================
// CHANGE PASSWORD
// =============================================

async function changePassword(event) {

    event.preventDefault();


    if (isChangingPassword || passwordChanged) return;


    hideFeedback();


    const currentPassword =

        elements.currentPassword.value;


    const newPassword =

        elements.newPassword.value;


    const confirmation =

        elements.confirmPassword.value;


    if (!currentPassword) {

        showFeedback(

            "Unesi trenutnu lozinku.",

            "error"

        );

        return;

    }


    if (currentPassword === newPassword) {

        showFeedback(

            "Nova lozinka mora biti drugačija od trenutne.",

            "error"

        );

        return;

    }


    if (newPassword !== confirmation) {

        showFeedback(

            "Nove lozinke se ne podudaraju.",

            "error"

        );

        return;

    }


    if (!updatePasswordRequirements()) {

        showFeedback(

            "Nova lozinka ne ispunjava sve sigurnosne uslove.",

            "error"

        );

        return;

    }


    setLoadingState(true);


    try {

        // =====================================
        // GET AUTHENTICATED USER
        // =====================================

        const {

            data: { user },

            error: userError

        } = await supabase.auth.getUser();


        if (userError || !user || !user.email) {

            throw userError || new Error(

                "Korisnička sesija nije dostupna."

            );

        }


        // =====================================
        // CHECK ACTIVE CLIENT PROFILE
        // =====================================

        const {

            data: profile,

            error: profileError

        } = await supabase

            .from("profiles")

            .select("id, role, status")

            .eq("id", user.id)

            .single();


        if (profileError) throw profileError;


        if (

            !profile ||

            profile.status !== "active" ||

            profile.role !== "client"

        ) {

            await supabase.auth.signOut({

                scope: "local"

            });


            window.location.replace("login.html");

            return;

        }


        // =====================================
        // VERIFY CURRENT PASSWORD
        // =====================================

        showFeedback(

            "Provera trenutne lozinke...",

            "info"

        );


        const {

            data: verification,

            error: verificationError

        } = await supabase.auth.signInWithPassword({

            email: user.email,

            password: currentPassword

        });


        if (verificationError) {

            throw verificationError;

        }


        if (

            !verification.user ||

            verification.user.id !== user.id ||

            !verification.session

        ) {

            await supabase.auth.signOut({

                scope: "local"

            });


            window.location.replace("login.html");

            return;

        }


        // =====================================
        // UPDATE PASSWORD
        // =====================================

        showFeedback(

            "Čuvanje nove lozinke...",

            "info"

        );


        const {

            error: updateError

        } = await supabase.auth.updateUser({

            password: newPassword

        });


        if (updateError) {

            throw updateError;

        }


        // =====================================
        // SUCCESS
        // =====================================

        passwordChanged = true;


        elements.form.reset();


        elements.toggles.forEach(button => {

            setPasswordVisibility(button, false);

        });


        elements.saveButton.innerHTML = `

            <i data-lucide="check-circle"></i>

            Lozinka je promenjena

        `;


        showFeedback(

            "Lozinka je uspešno promenjena. Prijavi se ponovo koristeći novu lozinku.",

            "success"

        );


        refreshIcons();


        // =====================================
        // SIGN OUT AFTER PASSWORD CHANGE
        // =====================================

        await new Promise(resolve => {

            window.setTimeout(resolve, 2000);

        });


        const {

            error: signOutError

        } = await supabase.auth.signOut({

            scope: "global"

        });


        if (signOutError) {

            const {

                error: localError

            } = await supabase.auth.signOut({

                scope: "local"

            });


            if (localError) {

                throw localError;

            }

        }


        window.location.replace("login.html");


    } catch (error) {

        console.error(

            "Password operation error:",

            error?.code || "unknown_error"

        );


        if (passwordChanged) {

            showFeedback(

                "Lozinka je promenjena, ali automatska odjava nije uspela. Klikni na dugme za odjavu i prijavi se ponovo.",

                "info"

            );


            elements.saveButton.disabled = false;

            elements.saveButton.textContent = "Odjavi se";

            return;

        }


        showFeedback(

            translatePasswordError(error),

            "error"

        );


        if (error?.code === "invalid_credentials") {

            elements.currentPassword.value = "";

        }


    } finally {

        if (!passwordChanged) {

            setLoadingState(false);

        }

    }

}


// =============================================
// RETRY LOGOUT
// =============================================

async function retryLogout() {

    elements.saveButton.disabled = true;


    try {

        const { error } = await supabase.auth.signOut({

            scope: "global"

        });


        if (error) {

            const { error: localError } =

                await supabase.auth.signOut({

                    scope: "local"

                });


            if (localError) throw localError;

        }


        window.location.replace("login.html");


    } catch {

        showFeedback(

            "Odjava trenutno nije moguća. Proveri internet konekciju i pokušaj ponovo.",

            "error"

        );


        elements.saveButton.disabled = false;

    }

}


// =============================================
// KEYBOARD NAVIGATION
// =============================================

function handleModalKeyboard(event) {

    if (elements.modal.hidden) return;


    if (event.key === "Escape") {

        event.preventDefault();

        closePasswordModal();

        return;

    }


    if (event.key !== "Tab") return;


    const focusable = Array.from(

        elements.modal.querySelectorAll(

            'button:not([disabled]), input:not([disabled]), [tabindex="0"]'

        )

    ).filter(element => element.getClientRects().length);


    if (!focusable.length) {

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


// =============================================
// INITIALIZE PASSWORD MODULE
// =============================================

export function initializeClientPassword() {

    if (!elements.modal || !elements.form) {

        console.warn(

            "Password modal is not available."

        );

        return;

    }


    elements.openButton.addEventListener(

        "click",

        openPasswordModal

    );


    elements.closeButton.addEventListener(

        "click",

        closePasswordModal

    );


    elements.cancelButton.addEventListener(

        "click",

        closePasswordModal

    );


    elements.modal.addEventListener(

        "click",

        event => {

            if (event.target === elements.modal) {

                closePasswordModal();

            }

        }

    );


    document.addEventListener(

        "keydown",

        handleModalKeyboard

    );


    [

        elements.currentPassword,

        elements.newPassword,

        elements.confirmPassword

    ].forEach(input => {

        input.addEventListener(

            "input",

            () => {

                hideFeedback();

                updatePasswordRequirements();

            }

        );

    });


    elements.toggles.forEach(button => {

        button.addEventListener(

            "click",

            () => {

                togglePasswordVisibility(button);

            }

        );

    });


    elements.form.addEventListener(

        "submit",

        event => {

            if (passwordChanged) {

                event.preventDefault();

                retryLogout();

                return;

            }


            changePassword(event);

        }

    );


    // Omogucava ponovnu odjavu ako prva nije uspela

    elements.saveButton.addEventListener(

        "click",

        event => {

            if (passwordChanged) {

                event.preventDefault();

                retryLogout();

            }

        }

    );


    resetPasswordForm();

}
