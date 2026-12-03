// =============================================
// RĐ COACHING - CREATE USER MODULE
// Smart Design Hub
// =============================================

import { supabase } from "./supabase.js";

import {
    loadAdminUsers,
    loadAdminStats
} from "./admin-users.js";

import { refreshIcons } from "./ui.js";


export function initCreateUser() {

    const modal =
        document.getElementById("addUserModal");

    const form =
        document.getElementById("addUserForm");

    const openButton =
        document.getElementById("addUserButton");

    const closeButton =
        document.getElementById("closeUserModal");

    const cancelButton =
        document.getElementById("cancelAddUser");

    const submitButton =
        document.getElementById("submitAddUser");

    const message =
        document.getElementById("addUserMessage");


    let isSubmitting = false;


    // =========================================
    // PORUKE
    // =========================================

    function showMessage(text, error = false) {

        message.textContent = text;

        message.classList.toggle("error", error);

        message.hidden = false;

    }


    function hideMessage() {

        message.hidden = true;

        message.textContent = "";

    }


    // =========================================
    // OTVARANJE PROZORA
    // =========================================

    function openModal() {

        if (modal.open) return;

        form.reset();

        hideMessage();

        const roleFilter =
            document.getElementById("usersRoleFilter");

        document.getElementById("newRole").value =
            roleFilter?.value === "trainer"
                ? "trainer"
                : "client";

        modal.showModal();

        refreshIcons();

        document.getElementById("newFirstName").focus();

    }


    // =========================================
    // ZATVARANJE PROZORA
    // =========================================

    function closeModal() {

        if (isSubmitting) return;

        modal.close();

        form.reset();

        hideMessage();

    }


    openButton.addEventListener("click", openModal);

    closeButton.addEventListener("click", closeModal);

    cancelButton.addEventListener("click", closeModal);


    modal.addEventListener("cancel", event => {

        if (isSubmitting) {

            event.preventDefault();

        }

    });


    // =========================================
    // STANJE FORMULARA
    // =========================================

    function setLoading(loading) {

        isSubmitting = loading;

        closeButton.disabled = loading;

        cancelButton.disabled = loading;

        form.querySelectorAll("input, select")
            .forEach(element => {

                element.disabled = loading;

            });

        submitButton.disabled = loading;

        submitButton.querySelector("span").textContent =
            loading
                ? "Kreiranje naloga..."
                : "Kreiraj i pošalji pozivnicu";

    }


    // =========================================
    // KREIRANJE KORISNIKA
    // =========================================

    form.addEventListener("submit", async event => {

        event.preventDefault();

        if (isSubmitting) return;

        hideMessage();


        const payload = {

            first_name: document
                .getElementById("newFirstName")
                .value.trim(),

            last_name: document
                .getElementById("newLastName")
                .value.trim(),

            email: document
                .getElementById("newEmail")
                .value.trim().toLowerCase(),

            phone: document
                .getElementById("newPhone")
                .value.trim(),

            role: document
                .getElementById("newRole")
                .value

        };


        if (
            !payload.first_name ||
            !payload.last_name ||
            !payload.email
        ) {

            showMessage(
                "Popuni sva obavezna polja.",
                true
            );

            return;

        }


        setLoading(true);


        try {

            const { data, error } =
                await supabase.functions.invoke(

                    "create-user",

                    {
                        body: payload
                    }

                );


            if (error) {

                let serverMessage =
                    "Kreiranje korisnika nije uspelo.";

                try {

                    if (error.context?.json) {

                        const details =
                            await error.context.json();

                        serverMessage =
                            details.message || serverMessage;

                    }

                } catch {

                    // Koristimo podrazumevanu poruku.

                }

                throw new Error(serverMessage);

            }


            if (!data?.success) {

                throw new Error(

                    data?.message ||
                    "Kreiranje korisnika nije uspelo."

                );

            }


            // Osvezavanje podataka

            let refreshed = false;

            try {

                const results = await Promise.all([

                    loadAdminUsers(),

                    loadAdminStats()

                ]);

                refreshed = results.every(Boolean);

            } catch (refreshError) {

                console.error(
                    "Refresh error:",
                    refreshError
                );

            }


            form.reset();

            showMessage(

                refreshed

                    ? "Korisnik je uspešno kreiran i pozivnica je poslata."

                    : "Korisnik je kreiran i pozivnica je poslata. Osveži listu korisnika."

            );


        } catch (error) {

            console.error("Create user error:", error);

            showMessage(

                error.message ||
                "Došlo je do greške.",

                true

            );

        } finally {

            setLoading(false);

        }

    });

}