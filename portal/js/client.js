
// =============================================
// RĐ COACHING - CLIENT PORTAL
// Smart Design Hub
// =============================================

import { supabase } from "./supabase.js";


// =============================================
// GLOBAL STATE
// =============================================

let currentUser = null;

let currentProfile = null;

let currentPage = "dashboard";

let isLoggingOut = false;

let isCheckingAccess = false;


// =============================================
// ELEMENTS
// =============================================

const loadingScreen =
    document.getElementById("loadingScreen");

const appLayout =
    document.getElementById("appLayout");

const sidebar =
    document.getElementById("sidebar");

const sidebarOverlay =
    document.getElementById("sidebarOverlay");

const menuButton =
    document.getElementById("menuButton");

const pageTitle =
    document.getElementById("pageTitle");

const logoutButton =
    document.getElementById("logoutButton");

const settingsLogoutButton =
    document.getElementById("settingsLogoutButton");

const toastContainer =
    document.getElementById("toastContainer");


// =============================================
// PAGE TITLES
// =============================================

const pageTitles = {

    dashboard: "Početna",

    training: "Plan treninga",

    nutrition: "Plan ishrane",

    progress: "Moj napredak",

    calendar: "Kalendar",

    messages: "Poruke",

    subscription: "Moja pretplata",

    profile: "Moj profil",

    settings: "Podešavanja",

    notifications: "Obaveštenja"

};


// =============================================
// ICONS
// =============================================

function refreshIcons() {

    window.lucide?.createIcons();

}


// =============================================
// TEXT HELPER
// =============================================

function setText(id, value) {

    const element =
        document.getElementById(id);

    if (element) {

        element.textContent = value;

    }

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

function showToast(text, type = "info") {

    const toast =
        document.createElement("div");

    toast.className =
        `toast ${type}`;


    const icons = {

        success: "check-circle",

        error: "alert-circle",

        info: "info"

    };


    const icon =
        document.createElement("i");

    icon.setAttribute(

        "data-lucide",

        icons[type] || icons.info

    );


    const message =
        document.createElement("span");

    message.textContent = text;


    toast.append(icon, message);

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
// LOAD USER PROFILE
// =============================================

async function loadUserProfile(userId) {

    const {

        data,

        error

    } = await supabase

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

        console.error(

            "Profile loading error:",

            error?.code

        );

        throw new Error(

            "Korisnički profil nije moguće učitati."

        );

    }


    return data;

}


// =============================================
// ACCESS CONTROL
// =============================================

async function checkAccess() {

    currentUser =
        await getAuthenticatedUser();


    if (!currentUser) {

        window.location.replace("login.html");

        return false;

    }


    currentProfile =
        await loadUserProfile(currentUser.id);


    // Provera statusa naloga

    if (currentProfile.status !== "active") {

        await supabase.auth.signOut({

            scope: "local"

        });

        window.location.replace("login.html");

        return false;

    }


    // Preusmeravanje administratora

    if (currentProfile.role === "super_admin") {

        window.location.replace("admin.html");

        return false;

    }


    // Preusmeravanje trenera

    if (currentProfile.role === "trainer") {

        window.location.replace("trainer.html");

        return false;

    }


    // Pristup je dozvoljen samo klijentima

    if (currentProfile.role !== "client") {

        await supabase.auth.signOut({

            scope: "local"

        });

        window.location.replace("login.html");

        return false;

    }


    return true;

}


// =============================================
// USER INITIALS
// =============================================

function getInitials(firstName, lastName) {

    const first =

        firstName?.trim().charAt(0) || "";

    const last =

        lastName?.trim().charAt(0) || "";


    return (

        `${first}${last}`.toUpperCase()

        || "K"

    );

}


// =============================================
// USER AVATARS
// =============================================

function renderAvatars() {

    const initials = getInitials(

        currentProfile.first_name,

        currentProfile.last_name

    );


    const avatarIds = [

        "sidebarAvatar",

        "headerAvatar",

        "profileAvatar"

    ];


    avatarIds.forEach(id => {

        const avatar =
            document.getElementById(id);

        if (!avatar) return;

        avatar.textContent = initials;

    });

}


// =============================================
// RENDER USER INFORMATION
// =============================================

function renderUserInformation() {

    const firstName =

        currentProfile.first_name?.trim()

        || "Korisniče";


    const lastName =

        currentProfile.last_name?.trim()

        || "";


    const fullName =

        `${firstName} ${lastName}`.trim();


    setText(

        "welcomeName",

        firstName

    );


    setText(

        "sidebarName",

        fullName

    );


    setText(

        "profileFullName",

        fullName

    );


    setText(

        "profileName",

        fullName

    );


    setText(

        "profileEmail",

        currentUser.email || "—"

    );


    setText(

        "profileStatus",

        "Aktivan nalog"

    );


    renderAvatars();

}


// =============================================
// CURRENT DATE
// =============================================

function renderCurrentDate() {

    const date = new Date();


    const formattedDate =

        new Intl.DateTimeFormat(

            "sr-Latn-RS",

            {

                weekday: "long",

                day: "numeric",

                month: "long",

                year: "numeric"

            }

        ).format(date);


    const capitalizedDate =

        formattedDate.charAt(0).toUpperCase()

        + formattedDate.slice(1);


    setText(

        "currentDate",

        capitalizedDate

    );

}


// =============================================
// MOBILE SIDEBAR
// =============================================

function openSidebar() {

    sidebar.classList.add("open");

    sidebarOverlay.classList.add("active");

    document.body.classList.add("sidebar-open");

    menuButton.setAttribute(

        "aria-expanded",

        "true"

    );

}


function closeSidebar() {

    sidebar.classList.remove("open");

    sidebarOverlay.classList.remove("active");

    document.body.classList.remove("sidebar-open");

    menuButton.setAttribute(

        "aria-expanded",

        "false"

    );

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

        !Object.prototype.hasOwnProperty.call(

            pageTitles,

            page

        )

    ) {

        page = "dashboard";

    }


    const targetSection =

        document.getElementById(`page-${page}`);


    if (!targetSection) {

        return;

    }


    currentPage = page;


    // Sakrij sve stranice

    document

        .querySelectorAll(".page-section")

        .forEach(section => {

            section.classList.remove("active");

        });


    // Prikazi izabranu stranicu

    targetSection.classList.add("active");


    // Aktivna navigacija

    document

        .querySelectorAll(

            ".nav-item, .mobile-nav-item"

        )

        .forEach(button => {

            const active =

                button.dataset.page === page;


            button.classList.toggle(

                "active",

                active

            );


            if (active) {

                button.setAttribute(

                    "aria-current",

                    "page"

                );

            } else {

                button.removeAttribute(

                    "aria-current"

                );

            }

        });


    // Naslov stranice

    pageTitle.textContent =

        pageTitles[page];


    document.title =

        `${pageTitles[page]} | RĐ Coaching`;


    // Promena URL-a bez ponovnog ucitavanja

    if (updateUrl) {

        const newHash = `#${page}`;


        if (window.location.hash !== newHash) {

            window.history.pushState(

                null,

                "",

                newHash

            );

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

    const page =

        window.location.hash.replace("#", "");


    navigateTo(

        page || "dashboard",

        false

    );

}


// =============================================
// NAVIGATION EVENTS
// =============================================

function initializeNavigation() {

    document

        .querySelectorAll("[data-page]")

        .forEach(button => {

            button.addEventListener(

                "click",

                () => {

                    navigateTo(

                        button.dataset.page

                    );

                }

            );

        });


    window.addEventListener(

        "popstate",

        loadPageFromUrl

    );


    window.addEventListener(

        "hashchange",

        loadPageFromUrl

    );


    menuButton.setAttribute(

        "aria-expanded",

        "false"

    );


    menuButton.addEventListener(

        "click",

        toggleSidebar

    );


    sidebarOverlay.addEventListener(

        "click",

        closeSidebar

    );


    document.addEventListener(

        "keydown",

        event => {

            if (event.key === "Escape") {

                closeSidebar();

            }

        }

    );


    window.addEventListener(

        "resize",

        () => {

            if (window.innerWidth > 900) {

                closeSidebar();

            }

        }

    );

}


// =============================================
// LOGOUT
// =============================================

async function logout() {

    if (isLoggingOut) {

        return;

    }


    const confirmed = window.confirm(

        "Da li želiš da se odjaviš sa portala?"

    );


    if (!confirmed) {

        return;

    }


    isLoggingOut = true;


    logoutButton.disabled = true;

    settingsLogoutButton.disabled = true;


    try {

        const { error } =

            await supabase.auth.signOut({

                scope: "local"

            });


        if (error) {

            throw error;

        }


        currentUser = null;

        currentProfile = null;


        window.location.replace("login.html");


    } catch (error) {

        console.error(

            "Logout error:",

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

    logoutButton.addEventListener(

        "click",

        logout

    );


    settingsLogoutButton.addEventListener(

        "click",

        logout

    );

}


// =============================================
// SESSION MONITORING
// =============================================

function initializeSessionMonitoring() {

    supabase.auth.onAuthStateChange(

        (event) => {

            if (event === "SIGNED_OUT") {

                currentUser = null;

                currentProfile = null;

                window.location.replace(

                    "login.html"

                );

            }

        }

    );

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

        const allowed =

            await checkAccess();


        if (allowed) {

            renderUserInformation();

        }


    } catch (error) {

        console.error(

            "Account status check failed:",

            error?.message

        );


        showInitializationError(

            "Trenutno nije moguće proveriti pristup portalu. Pokušaj ponovo."

        );


    } finally {

        isCheckingAccess = false;

    }

}


// =============================================
// INITIALIZATION ERROR
// =============================================

function showInitializationError(text) {

    appLayout.hidden = true;

    loadingScreen.hidden = false;


    loadingScreen

        .querySelector(".loading-spinner")

        ?.remove();


    const paragraph =

        loadingScreen.querySelector("p");


    if (paragraph) {

        paragraph.textContent = text;

        paragraph.style.textAlign = "center";

        paragraph.style.padding = "0 25px";

        paragraph.style.maxWidth = "400px";

    }


    if (

        document.getElementById(

            "retryLoadingButton"

        )

    ) {

        return;

    }


    const retryButton =

        document.createElement("button");


    retryButton.id = "retryLoadingButton";

    retryButton.className = "primary-button";

    retryButton.textContent = "Pokušaj ponovo";

    retryButton.style.width = "220px";


    retryButton.addEventListener(

        "click",

        () => {

            window.location.reload();

        }

    );


    const loginButton =

        document.createElement("button");


    loginButton.textContent = "Nazad na prijavu";

    loginButton.style.color = "#8da5af";


    loginButton.addEventListener(

        "click",

        () => {

            window.location.replace("login.html");

        }

    );


    loadingScreen.append(

        retryButton,

        loginButton

    );

}


// =============================================
// INITIALIZE CLIENT PORTAL
// =============================================

async function initializePortal() {

    showLoading();

    refreshIcons();


    try {

        // Provera autentifikacije i uloge

        const allowed = await checkAccess();


        if (!allowed) {

            return;

        }


        // Ucitavanje podataka korisnika

        renderUserInformation();


        // Prikaz trenutnog datuma

        renderCurrentDate();


        // Navigacija

        initializeNavigation();


        // Odjava

        initializeLogout();


        // Pracenje korisnicke sesije

        initializeSessionMonitoring();


        // Ponovna provera naloga pri povratku

        document.addEventListener(

            "visibilitychange",

            () => {

                if (

                    document.visibilityState

                    === "visible"

                ) {

                    recheckAccountStatus();

                }

            }

        );


        // Ucitavanje stranice iz URL-a

        loadPageFromUrl();


        // Prikaz portala

        hideLoading();

        refreshIcons();


    } catch (error) {

        console.error(

            "Client portal initialization error:",

            error?.message

        );


        showInitializationError(

            "Došlo je do greške prilikom učitavanja portala. Proveri internet konekciju i pokušaj ponovo."

        );

    }

}


// =============================================
// START
// =============================================

initializePortal();
