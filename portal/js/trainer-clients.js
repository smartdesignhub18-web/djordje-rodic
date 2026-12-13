
import { supabase } from "./supabase.js";

// =============================================
// RĐ COACHING - TRAINER CLIENT MANAGEMENT
// Smart Design Hub
// =============================================

let isSubmitting = false;
let isInitialized = false;
let onClientCreated = null;
let previousFocus = null;
let previousInert = false;

const elements = {
    appLayout: document.getElementById("appLayout"),
    modal: document.getElementById("addClientModal"),
    form: document.getElementById("addClientForm"),

    addButton: document.getElementById("addClientButton"),
    quickAddButton: document.getElementById("quickAddClientButton"),

    closeButton: document.getElementById("closeAddClientModal"),
    cancelButton: document.getElementById("cancelAddClientButton"),
    submitButton: document.getElementById("submitAddClientButton"),

    firstName: document.getElementById("newClientFirstName"),
    lastName: document.getElementById("newClientLastName"),
    email: document.getElementById("newClientEmail"),
    phone: document.getElementById("newClientPhone"),

    feedback: document.getElementById("addClientFeedback")
};


// =============================================
// ICONS
// =============================================

function refreshIcons() {
    window.lucide?.createIcons();
}


// =============================================
// FORM FEEDBACK
// =============================================

function showFeedback(message, type = "info") {
    if (!elements.feedback) return;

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
    if (!elements.feedback) return;

    elements.feedback.hidden = true;
    elements.feedback.textContent = "";

    elements.feedback.classList.remove(
        "success",
        "error",
        "info"
    );
}


// =============================================
// RESET FORM
// =============================================

function resetForm() {
    elements.form.reset();
    hideFeedback();
}


// =============================================
// OPEN MODAL
// =============================================

function openAddClientModal() {
    if (isSubmitting || !elements.modal.hidden) return;

    previousFocus = document.activeElement;

    resetForm();

    elements.modal.hidden = false;

    document.body.classList.add("trainer-modal-open");

    if (elements.appLayout) {
        previousInert = elements.appLayout.inert;
        elements.appLayout.inert = true;
    }

    refreshIcons();

    elements.firstName.focus();
}


// =============================================
// CLOSE MODAL
// =============================================

function closeAddClientModal() {
    if (isSubmitting || elements.modal.hidden) return;

    elements.modal.hidden = true;

    document.body.classList.remove("trainer-modal-open");

    if (elements.appLayout) {
        elements.appLayout.inert = previousInert;
    }

    resetForm();

    if (
        previousFocus instanceof HTMLElement &&
        previousFocus.isConnected
    ) {
        previousFocus.focus();
    }

    previousFocus = null;
}


// =============================================
// SUBMITTING STATE
// =============================================

function setSubmittingState(state) {
    isSubmitting = state;

    elements.firstName.disabled = state;
    elements.lastName.disabled = state;
    elements.email.disabled = state;
    elements.phone.disabled = state;

    elements.closeButton.disabled = state;
    elements.cancelButton.disabled = state;
    elements.submitButton.disabled = state;

    elements.addButton.disabled = state;
    elements.quickAddButton.disabled = state;

    elements.form.setAttribute(
        "aria-busy",
        String(state)
    );

    if (state) {
        elements.submitButton.innerHTML = `
            <span class="trainer-button-spinner"></span>
            <span>Slanje pozivnice...</span>
        `;
    } else {
        elements.submitButton.innerHTML = `
            <i data-lucide="send"></i>
            <span>Pošalji pozivnicu</span>
        `;
    }

    refreshIcons();
}


// =============================================
// VALIDATE CLIENT DATA
// =============================================

function validateClientData() {
    const firstName = elements.firstName.value.trim();
    const lastName = elements.lastName.value.trim();

    const email = elements.email.value
        .trim()
        .toLowerCase();

    const phone = elements.phone.value.trim();

    if (!firstName) {
        elements.firstName.focus();

        return {
            valid: false,
            message: "Unesi ime klijenta."
        };
    }

    if (!lastName) {
        elements.lastName.focus();

        return {
            valid: false,
            message: "Unesi prezime klijenta."
        };
    }

    if (
        firstName.length > 60 ||
        lastName.length > 60
    ) {
        return {
            valid: false,
            message: "Ime i prezime mogu imati najviše 60 karaktera."
        };
    }

    if (!email) {
        elements.email.focus();

        return {
            valid: false,
            message: "Unesi email adresu klijenta."
        };
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (
        email.length > 254 ||
        !emailRegex.test(email)
    ) {
        elements.email.focus();

        return {
            valid: false,
            message: "Unesi ispravnu email adresu."
        };
    }

    if (
        phone.length > 30 ||
        (phone && !/^[0-9+\s()./-]+$/.test(phone))
    ) {
        elements.phone.focus();

        return {
            valid: false,
            message: "Unesi ispravan broj telefona."
        };
    }

    return {
        valid: true,

        data: {
            first_name: firstName,
            last_name: lastName,
            email: email,
            phone: phone || null
        }
    };
}


// =============================================
// HANDLE EDGE FUNCTION ERRORS
// =============================================

async function getFunctionErrorMessage(error) {
    const defaultMessage =
        "Slanje pozivnice nije potvrđeno. Proveri listu klijenata pre ponovnog pokušaja.";

    if (!error) {
        return defaultMessage;
    }

    try {
        if (error.context instanceof Response) {
            const response = error.context;

            let responseData = null;

            try {
                responseData = await response.clone().json();
            } catch {
                // Response does not contain JSON.
            }

            if (
                typeof responseData?.message === "string" &&
                responseData.message.trim()
            ) {
                return responseData.message;
            }

            switch (response.status) {
                case 400:
                    return "Uneti podaci nisu ispravni.";

                case 401:
                    return "Sesija je istekla. Prijavi se ponovo.";

                case 403:
                    return "Nemaš dozvolu za dodavanje klijenata.";

                case 409:
                    return "Korisnik sa ovom email adresom već postoji.";

                case 429:
                    return "Previše zahteva. Pokušaj ponovo kasnije.";

                default:
                    return defaultMessage;
            }
        }
    } catch {
        // Use default message.
    }

    return defaultMessage;
}


// =============================================
// CREATE CLIENT
// =============================================

async function createClient(event) {
    event.preventDefault();

    if (isSubmitting) return;

    hideFeedback();

    const validation = validateClientData();

    if (!validation.valid) {
        showFeedback(validation.message, "error");
        return;
    }

    setSubmittingState(true);

    showFeedback(
        "Kreiranje naloga i slanje pozivnice je u toku...",
        "info"
    );

    let createdClient = null;
    let successMessage = "";

    try {

        // Verify authenticated user.

        const {
            data: { user },
            error: userError
        } = await supabase.auth.getUser();

        if (userError || !user) {
            showFeedback(
                "Sesija nije validna. Prijavi se ponovo.",
                "error"
            );

            return;
        }


        // Call secure Edge Function.

        const { data, error } =
            await supabase.functions.invoke(
                "create-client",
                {
                    body: validation.data
                }
            );


        // Handle server errors.

        if (error) {
            const message =
                await getFunctionErrorMessage(error);

            showFeedback(message, "error");

            return;
        }


        // Verify server response.

        if (
            data?.success !== true ||
            !data?.client?.id
        ) {
            showFeedback(
                data?.message ||
                "Kreiranje klijenta nije potvrđeno. Proveri listu klijenata.",
                "error"
            );

            return;
        }


        // Client successfully created.

        createdClient = data.client;

        successMessage =
            data.message ||
            "Klijent je uspešno dodat i pozivnica je poslata.";

        showFeedback(successMessage, "success");


        // Refresh trainer dashboard and client list.

        if (typeof onClientCreated === "function") {
            try {
                await onClientCreated(
                    createdClient,
                    successMessage
                );
            } catch {
                showFeedback(
                    "Klijent je dodat i pozivnica je poslata, ali lista nije osvežena. Osveži stranicu.",
                    "success"
                );

                elements.form.reset();

                createdClient = null;
            }
        }

    } catch {
        showFeedback(
            "Došlo je do greške u komunikaciji sa serverom. Proveri listu klijenata pre ponovnog slanja.",
            "error"
        );

    } finally {
        setSubmittingState(false);
    }


    // Close modal after confirmed success.

    if (createdClient) {
        closeAddClientModal();
    }
}


// =============================================
// KEYBOARD NAVIGATION
// =============================================

function handleModalKeyboard(event) {
    if (elements.modal.hidden) return;

    if (event.key === "Escape") {
        event.preventDefault();

        if (!isSubmitting) {
            closeAddClientModal();
        }

        return;
    }

    if (event.key !== "Tab") return;

    const focusableElements = Array.from(
        elements.modal.querySelectorAll(
            'button:not([disabled]), input:not([disabled]), [tabindex="0"]'
        )
    ).filter(element => element.getClientRects().length > 0);

    if (!focusableElements.length) {
        event.preventDefault();
        return;
    }

    const firstElement = focusableElements[0];

    const lastElement =
        focusableElements[focusableElements.length - 1];

    if (!elements.modal.contains(document.activeElement)) {
        event.preventDefault();

        if (event.shiftKey) {
            lastElement.focus();
        } else {
            firstElement.focus();
        }

        return;
    }

    if (
        event.shiftKey &&
        document.activeElement === firstElement
    ) {
        event.preventDefault();
        lastElement.focus();
    }

    if (
        !event.shiftKey &&
        document.activeElement === lastElement
    ) {
        event.preventDefault();
        firstElement.focus();
    }
}


// =============================================
// INITIALIZE EVENTS
// =============================================

function initializeEvents() {

    elements.addButton.addEventListener(
        "click",
        openAddClientModal
    );

    elements.quickAddButton.addEventListener(
        "click",
        openAddClientModal
    );

    elements.closeButton.addEventListener(
        "click",
        closeAddClientModal
    );

    elements.cancelButton.addEventListener(
        "click",
        closeAddClientModal
    );

    elements.form.addEventListener(
        "submit",
        createClient
    );

    elements.modal.addEventListener(
        "click",
        event => {
            if (
                event.target === elements.modal &&
                !isSubmitting
            ) {
                closeAddClientModal();
            }
        }
    );

    document.addEventListener(
        "keydown",
        handleModalKeyboard
    );

    [
        elements.firstName,
        elements.lastName,
        elements.email,
        elements.phone
    ].forEach(input => {

        input.addEventListener("input", () => {
            if (!isSubmitting) {
                hideFeedback();
            }
        });

    });

}


// =============================================
// INITIALIZE CLIENT MANAGEMENT
// =============================================

export function initializeTrainerClients({
    onCreated
} = {}) {

    if (isInitialized) return true;

    const requiredElements = [
        elements.modal,
        elements.form,
        elements.addButton,
        elements.quickAddButton,
        elements.closeButton,
        elements.cancelButton,
        elements.submitButton,
        elements.firstName,
        elements.lastName,
        elements.email,
        elements.phone,
        elements.feedback
    ];

    if (requiredElements.some(element => !element)) {

        console.error(
            "Trainer clients: Nedostaju potrebni HTML elementi."
        );

        if (elements.addButton) {
            elements.addButton.disabled = true;
        }

        if (elements.quickAddButton) {
            elements.quickAddButton.disabled = true;
        }

        return false;
    }

    onClientCreated =
        typeof onCreated === "function"
            ? onCreated
            : null;

    initializeEvents();

    isInitialized = true;

    return true;
}
