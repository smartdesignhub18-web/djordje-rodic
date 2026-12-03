
// =============================================
// RĐ COACHING - CLIENT PROFILE
// Smart Design Hub
// =============================================

import { supabase } from "./supabase.js";


// =============================================
// CONFIGURATION
// =============================================

const AVATAR_BUCKET = "avatars";

const MAX_FILE_SIZE = 5 * 1024 * 1024;

const AVATAR_SIZE = 512;

const ALLOWED_TYPES = [

    "image/jpeg",
    "image/png",
    "image/webp"

];


// =============================================
// STATE
// =============================================

let user = null;

let profile = null;

let onProfileUpdated = null;

let isSaving = false;

let isUploading = false;

let avatarObjectUrl = null;

let avatarRenderVersion = 0;


// =============================================
// ELEMENTS
// =============================================

const elements = {

    form: document.getElementById("profileForm"),

    firstName: document.getElementById("profileFirstName"),

    lastName: document.getElementById("profileLastName"),

    phone: document.getElementById("profilePhone"),

    email: document.getElementById("profileEmailInput"),

    saveButton: document.getElementById("saveProfileButton"),

    cancelButton: document.getElementById("cancelProfileButton"),

    formFeedback: document.getElementById("profileFormFeedback"),

    avatarInput: document.getElementById("avatarInput"),

    cameraButton: document.getElementById("avatarCameraButton"),

    changeAvatarButton: document.getElementById("changeAvatarButton"),

    removeAvatarButton: document.getElementById("removeAvatarButton"),

    avatarFeedback: document.getElementById("avatarFeedback"),

    avatarWrapper: document.querySelector(".profile-avatar-wrapper")

};


// =============================================
// FEEDBACK
// =============================================

function showFeedback(element, message, type = "info") {

    element.textContent = message;

    element.classList.remove(

        "success",
        "error",
        "info"

    );

    element.classList.add(type);

    element.hidden = false;

}


function hideFeedback(element) {

    element.hidden = true;

    element.textContent = "";

}


// =============================================
// INITIALS
// =============================================

function getInitials() {

    const first =

        profile?.first_name?.trim().charAt(0) || "";

    const last =

        profile?.last_name?.trim().charAt(0) || "";

    return `${first}${last}`.toUpperCase() || "K";

}


// =============================================
// AVATAR PATH
// =============================================

function getAvatarPath() {

    return `${user.id}/avatar.webp`;

}


// =============================================
// DISPLAY AVATARS
// =============================================

export async function renderProfileAvatars() {

    if (!user || !profile) return;

    const renderVersion = ++avatarRenderVersion;

    const avatarIds = [

        "sidebarAvatar",

        "headerAvatar",

        "profileAvatar"

    ];

    const initials = getInitials();


    // Prvo prikazi inicijale

    avatarIds.forEach(id => {

        const element = document.getElementById(id);

        if (element) {

            element.textContent = initials;

        }

    });


    if (avatarObjectUrl) {

        URL.revokeObjectURL(avatarObjectUrl);

        avatarObjectUrl = null;

    }


    elements.removeAvatarButton.hidden =

        !profile.avatar_path;


    if (!profile.avatar_path) {

        return;

    }


    // Dozvoljena je samo sopstvena putanja

    if (profile.avatar_path !== getAvatarPath()) {

        return;

    }


    try {

        const { data, error } = await supabase.storage

            .from(AVATAR_BUCKET)

            .download(getAvatarPath());


        if (error || !data) {

            throw error || new Error("Avatar nije dostupan.");

        }


        if (renderVersion !== avatarRenderVersion) {

            return;

        }


        avatarObjectUrl = URL.createObjectURL(data);


        avatarIds.forEach(id => {

            const element = document.getElementById(id);

            if (!element) return;


            const image = document.createElement("img");

            image.src = avatarObjectUrl;

            image.alt = "Profilna fotografija";

            image.decoding = "async";


            image.addEventListener("error", () => {

                if (element.contains(image)) {

                    element.textContent = initials;

                }

            });


            element.replaceChildren(image);

        });


    } catch (error) {

        console.warn(

            "Avatar loading error:",

            error?.message

        );

    }

}


// =============================================
// FILL PROFILE FORM
// =============================================

function fillProfileForm() {

    if (!profile || !user) return;


    elements.firstName.value =

        profile.first_name || "";


    elements.lastName.value =

        profile.last_name || "";


    elements.phone.value =

        profile.phone || "";


    elements.email.value =

        user.email || "";

}


// =============================================
// UPDATE PROFILE STATE
// =============================================

async function notifyProfileUpdated() {

    if (typeof onProfileUpdated === "function") {

        onProfileUpdated({ ...profile });

    }

    await renderProfileAvatars();

}


// =============================================
// SAVE BUTTON STATE
// =============================================

function setSavingState(saving) {

    isSaving = saving;

    elements.saveButton.disabled = saving;

    elements.cancelButton.disabled = saving;

    elements.firstName.disabled = saving;

    elements.lastName.disabled = saving;

    elements.phone.disabled = saving;


    if (saving) {

        elements.saveButton.innerHTML = `

            <span class="button-spinner"></span>

            Čuvanje...

        `;

    } else {

        elements.saveButton.innerHTML = `

            <i data-lucide="save"></i>

            Sačuvaj izmene

        `;

    }

    window.lucide?.createIcons();

}


// =============================================
// SAVE PERSONAL INFORMATION
// =============================================

async function saveProfile(event) {

    event.preventDefault();

    if (isSaving || isUploading) return;


    hideFeedback(elements.formFeedback);


    const firstName =

        elements.firstName.value.trim();


    const lastName =

        elements.lastName.value.trim();


    const phone =

        elements.phone.value.trim();


    if (!firstName || !lastName) {

        showFeedback(

            elements.formFeedback,

            "Ime i prezime su obavezni.",

            "error"

        );

        return;

    }


    if (

        firstName.length > 60 ||

        lastName.length > 60 ||

        phone.length > 30

    ) {

        showFeedback(

            elements.formFeedback,

            "Proveri dužinu unetih podataka.",

            "error"

        );

        return;

    }


    if (

        phone &&

        !/^[0-9+\s()./-]+$/.test(phone)

    ) {

        showFeedback(

            elements.formFeedback,

            "Unesi ispravan broj telefona.",

            "error"

        );

        return;

    }


    setSavingState(true);


    try {

        const { data, error } = await supabase

            .from("profiles")

            .update({

                first_name: firstName,

                last_name: lastName,

                phone: phone || null

            })

            .eq("id", user.id)

            .eq("status", "active")

            .select("first_name, last_name, phone")

            .single();


        if (error) throw error;


        profile = {

            ...profile,

            ...data

        };


        fillProfileForm();

        await notifyProfileUpdated();


        showFeedback(

            elements.formFeedback,

            "Tvoji podaci su uspešno sačuvani.",

            "success"

        );


    } catch (error) {

        console.error(

            "Profile update error:",

            error?.message

        );


        showFeedback(

            elements.formFeedback,

            "Čuvanje podataka nije uspelo. Pokušaj ponovo.",

            "error"

        );


    } finally {

        setSavingState(false);

    }

}


// =============================================
// CANCEL PROFILE CHANGES
// =============================================

function cancelProfileChanges() {

    if (isSaving) return;

    fillProfileForm();

    hideFeedback(elements.formFeedback);

}


// =============================================
// VALIDATE AVATAR
// =============================================

function validateAvatar(file) {

    if (!file) {

        throw new Error("Fotografija nije izabrana.");

    }


    if (!ALLOWED_TYPES.includes(file.type)) {

        throw new Error(

            "Dozvoljeni formati su JPG, PNG i WebP."

        );

    }


    if (file.size > MAX_FILE_SIZE) {

        throw new Error(

            "Fotografija ne sme biti veća od 5 MB."

        );

    }


    if (file.size === 0) {

        throw new Error(

            "Izabrana fotografija je prazna."

        );

    }

}


// =============================================
// IMAGE OPTIMIZATION
// =============================================

async function optimizeAvatar(file) {

    validateAvatar(file);


    const objectUrl = URL.createObjectURL(file);


    try {

        const image = new Image();


        await new Promise((resolve, reject) => {

            image.onload = resolve;

            image.onerror = () => reject(

                new Error("Fotografija nije ispravna.")

            );

            image.src = objectUrl;

        });


        if (

            !image.naturalWidth ||

            !image.naturalHeight

        ) {

            throw new Error(

                "Fotografija nije ispravna."

            );

        }


        const canvas = document.createElement("canvas");

        canvas.width = AVATAR_SIZE;

        canvas.height = AVATAR_SIZE;


        const context = canvas.getContext("2d");


        if (!context) {

            throw new Error(

                "Obrada fotografije nije dostupna."

            );

        }


        // Centralno kvadratno isecanje

        const cropSize = Math.min(

            image.naturalWidth,

            image.naturalHeight

        );


        const sourceX =

            (image.naturalWidth - cropSize) / 2;


        const sourceY =

            (image.naturalHeight - cropSize) / 2;


        context.imageSmoothingEnabled = true;

        context.imageSmoothingQuality = "high";


        context.drawImage(

            image,

            sourceX,

            sourceY,

            cropSize,

            cropSize,

            0,

            0,

            AVATAR_SIZE,

            AVATAR_SIZE

        );


        const blob = await new Promise(

            (resolve, reject) => {

                canvas.toBlob(

                    result => {

                        if (

                            result &&

                            result.type === "image/webp"

                        ) {

                            resolve(result);

                        } else {

                            reject(

                                new Error(

                                    "WebP konverzija nije dostupna."

                                )

                            );

                        }

                    },

                    "image/webp",

                    0.85

                );

            }

        );


        if (blob.size > MAX_FILE_SIZE) {

            throw new Error(

                "Obrađena fotografija je prevelika."

            );

        }


        return blob;


    } finally {

        URL.revokeObjectURL(objectUrl);

    }

}


// =============================================
// AVATAR LOADING STATE
// =============================================

function setAvatarLoadingState(loading) {

    isUploading = loading;

    elements.cameraButton.disabled = loading;

    elements.changeAvatarButton.disabled = loading;

    elements.removeAvatarButton.disabled = loading;

    elements.avatarInput.disabled = loading;

    elements.saveButton.disabled = loading;


    elements.avatarWrapper.classList.toggle(

        "is-uploading",

        loading

    );

}


// =============================================
// UPLOAD AVATAR
// =============================================

async function uploadAvatar(event) {

    const file = event.target.files?.[0];

    if (!file || isUploading || isSaving) return;


    hideFeedback(elements.avatarFeedback);

    setAvatarLoadingState(true);


    let storageUpdated = false;


    try {

        showFeedback(

            elements.avatarFeedback,

            "Obrada fotografije...",

            "info"

        );


        const optimizedImage =

            await optimizeAvatar(file);


        const avatarPath = getAvatarPath();


        showFeedback(

            elements.avatarFeedback,

            "Postavljanje fotografije...",

            "info"

        );


        const { error: uploadError } =

            await supabase.storage

                .from(AVATAR_BUCKET)

                .upload(

                    avatarPath,

                    optimizedImage,

                    {

                        contentType: "image/webp",

                        cacheControl: "0",

                        upsert: true

                    }

                );


        if (uploadError) throw uploadError;


        storageUpdated = true;


        // Sacuvaj putanju u korisnickom profilu

        const { data, error: profileError } =

            await supabase

                .from("profiles")

                .update({

                    avatar_path: avatarPath

                })

                .eq("id", user.id)

                .eq("status", "active")

                .select("avatar_path")

                .single();


        if (profileError) throw profileError;


        profile.avatar_path = data.avatar_path;


        await notifyProfileUpdated();


        showFeedback(

            elements.avatarFeedback,

            "Profilna fotografija je uspešno postavljena.",

            "success"

        );


    } catch (error) {

        console.error(

            "Avatar upload error:",

            error?.message

        );


        showFeedback(

            elements.avatarFeedback,

            storageUpdated

                ? "Fotografija je poslata, ali profil nije ažuriran. Pokušaj ponovo."

                : error?.message || "Postavljanje fotografije nije uspelo.",

            "error"

        );


    } finally {

        elements.avatarInput.value = "";

        setAvatarLoadingState(false);

    }

}


// =============================================
// REMOVE AVATAR
// =============================================

async function removeAvatar() {

    if (

        isUploading ||

        isSaving ||

        !profile.avatar_path

    ) return;


    const confirmed = window.confirm(

        "Da li želiš da ukloniš profilnu fotografiju?"

    );


    if (!confirmed) return;


    hideFeedback(elements.avatarFeedback);

    setAvatarLoadingState(true);


    try {

        // Brisanje fotografije iz Storage-a

        const { error: storageError } =

            await supabase.storage

                .from(AVATAR_BUCKET)

                .remove([getAvatarPath()]);


        if (storageError) throw storageError;


        // Uklanjanje putanje iz profila

        const { data, error: profileError } =

            await supabase

                .from("profiles")

                .update({

                    avatar_path: null

                })

                .eq("id", user.id)

                .eq("status", "active")

                .select("avatar_path")

                .single();


        if (profileError) throw profileError;


        profile.avatar_path = data.avatar_path;


        await notifyProfileUpdated();


        showFeedback(

            elements.avatarFeedback,

            "Profilna fotografija je uklonjena.",

            "success"

        );


    } catch (error) {

        console.error(

            "Avatar removal error:",

            error?.message

        );


        await renderProfileAvatars();


        showFeedback(

            elements.avatarFeedback,

            "Uklanjanje fotografije nije u potpunosti uspelo. Pokušaj ponovo.",

            "error"

        );


    } finally {

        setAvatarLoadingState(false);

    }

}


// =============================================
// OPEN FILE SELECTOR
// =============================================

function openAvatarSelector() {

    if (isUploading || isSaving) return;

    elements.avatarInput.click();

}


// =============================================
// PROFILE EVENTS
// =============================================

function initializeEvents() {

    elements.form.addEventListener(

        "submit",

        saveProfile

    );


    elements.cancelButton.addEventListener(

        "click",

        cancelProfileChanges

    );


    elements.cameraButton.addEventListener(

        "click",

        openAvatarSelector

    );


    elements.changeAvatarButton.addEventListener(

        "click",

        openAvatarSelector

    );


    elements.avatarInput.addEventListener(

        "change",

        uploadAvatar

    );


    elements.removeAvatarButton.addEventListener(

        "click",

        removeAvatar

    );

}


// =============================================
// REFRESH PROFILE DATA
// =============================================

export async function refreshClientProfile(

    updatedUser,

    updatedProfile

) {

    if (isSaving || isUploading) return;


    user = updatedUser;

    profile = { ...updatedProfile };


    await renderProfileAvatars();

}


// =============================================
// INITIALIZE PROFILE MODULE
// =============================================

export async function initializeClientProfile({

    currentUser,

    currentProfile,

    onUpdate

}) {

    user = currentUser;

    profile = { ...currentProfile };

    onProfileUpdated = onUpdate;


    fillProfileForm();

    initializeEvents();


    await renderProfileAvatars();

}
