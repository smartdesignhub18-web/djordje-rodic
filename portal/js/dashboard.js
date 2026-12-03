// =============================================
// RĐ COACHING - DASHBOARD NAVIGATION
// =============================================

import {
    refreshIcons,
    setText
} from "./ui.js";

import {
    openUsersModule,
    loadAdminStats
} from "./admin-users.js";


const SECTIONS = {

    overview: {
        title: "Pregled"
    },

    users: {
        title: "Svi korisnici"
    },

    trainers: {
        title: "Treneri"
    },

    clients: {
        title: "Klijenti"
    },

    packages: {
        title: "Paketi",
        description:
            "Upravljanje paketima treninga i online coachinga."
    },

    subscriptions: {
        title: "Pretplate",
        description:
            "Aktiviranje, produžavanje i praćenje pretplata."
    },

    payments: {
        title: "Uplate",
        description:
            "Evidencija uplata i finansijskih podataka."
    },

    notifications: {
        title: "Obaveštenja",
        description:
            "Upravljanje sistemskim obaveštenjima."
    },

    activity: {
        title: "Aktivnosti",
        description:
            "Evidencija važnih promena na platformi."
    },

    settings: {
        title: "Podešavanja",
        description:
            "Globalna podešavanja RĐ Coaching platforme."
    }

};


export function initDashboard() {

    const sidebar =
        document.getElementById("sidebar");

    const overlay =
        document.getElementById("sidebarOverlay");

    const menuButton =
        document.getElementById("menuButton");

    const overview =
        document.getElementById("section-overview");

    const usersSection =
        document.getElementById("section-users");

    const moduleSection =
        document.getElementById("section-module");


    function openSidebar() {

        sidebar.classList.add("open");

        overlay.classList.add("active");

        menuButton.setAttribute(
            "aria-expanded", "true"
        );

        document.body.style.overflow = "hidden";

    }


    function closeSidebar() {

        sidebar.classList.remove("open");

        overlay.classList.remove("active");

        menuButton.setAttribute(
            "aria-expanded", "false"
        );

        document.body.style.overflow = "";

    }


    async function openSection(section) {

        const config = SECTIONS[section];

        if (!config) return;


        document.querySelectorAll("[data-section]")
            .forEach(button => {

                const active =
                    button.dataset.section === section;


                button.classList.toggle(
                    "active", active
                );


                if (active) {

                    button.setAttribute(
                        "aria-current", "page"
                    );

                } else {

                    button.removeAttribute(
                        "aria-current"
                    );

                }

            });


        setText(
            "currentSection",
            config.title
        );


        overview.hidden = true;

        usersSection.hidden = true;

        moduleSection.hidden = true;


        closeSidebar();


        window.scrollTo({
            top: 0,
            behavior: "instant"
        });


        // POCETNA STRANA

        if (section === "overview") {

            overview.hidden = false;

            await loadAdminStats();

        }


        // SVI KORISNICI

        else if (section === "users") {

            usersSection.hidden = false;

            await openUsersModule("all");

        }


        // TRENERI

        else if (section === "trainers") {

            usersSection.hidden = false;

            await openUsersModule("trainer");

        }


        // KLIJENTI

        else if (section === "clients") {

            usersSection.hidden = false;

            await openUsersModule("client");

        }


        // OSTALI MODULI

        else {

            moduleSection.hidden = false;


            setText(
                "moduleTitle",
                config.title
            );


            setText(
                "moduleDescription",
                config.description
            );

        }


        refreshIcons();

    }


    menuButton.addEventListener("click", () => {

        if (sidebar.classList.contains("open")) {

            closeSidebar();

        } else {

            openSidebar();

        }

    });


    overlay.addEventListener(
        "click",
        closeSidebar
    );


    document.addEventListener("keydown", event => {

        if (event.key === "Escape") {

            closeSidebar();

        }

    });


    window.matchMedia("(min-width: 1001px)")
        .addEventListener("change", event => {

            if (event.matches) {

                closeSidebar();

            }

        });


    document.querySelectorAll("[data-section]")
        .forEach(button => {

            button.addEventListener("click", () => {

                openSection(
                    button.dataset.section
                );

            });

        });


    document.querySelectorAll("[data-open-section]")
        .forEach(button => {

            button.addEventListener("click", () => {

                openSection(
                    button.dataset.openSection
                );

            });

        });


    openSection("overview");

}