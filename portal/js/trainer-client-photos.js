
import { supabase } from "./supabase.js";

import {
    getSelectedClient
} from "./trainer-client-card.js";


/* ==================================================
   RD COACHING - CLIENT PROGRESS PHOTOS
   ================================================== */

const BUCKET = "progress-photos";
const TABLE = "client_progress_photos";

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const MAX_IMAGE_SIZE = 1600;

const ALLOWED_TYPES = [
    "image/jpeg",
    "image/png",
    "image/webp"
];

const photoTypes = {
    front: "Spreda",
    back: "Otpozadi",
    left_side: "Levi profil",
    right_side: "Desni profil",
    other: "Ostalo"
};

let currentClientId = null;
let photos = [];
let editingId = null;

let isInitialized = false;
let isSaving = false;
let loadVersion = 0;

let modal = null;
let viewer = null;

let previousFocus = null;
let previousInert = false;

let previewUrl = null;
let photoUrls = new Map();

let beforeId = null;
let afterId = null;


/* ==================================================
   HELPERS
   ================================================== */

function getElement(id) {
    return document.getElementById(id);
}

function refreshIcons() {
    window.lucide?.createIcons();
}

function createElement(tag, className, text) {
    const element = document.createElement(tag);

    if (className) {
        element.className = className;
    }

    if (text !== undefined) {
        element.textContent = text;
    }

    return element;
}

function createIcon(name) {
    const icon = document.createElement("i");

    icon.setAttribute("data-lucide", name);

    return icon;
}

function getLocalDate() {
    const date = new Date();

    return [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, "0"),
        String(date.getDate()).padStart(2, "0")
    ].join("-");
}

function formatDate(value) {
    if (!value) return "—";

    const date = new Date(`${value}T12:00:00`);

    if (Number.isNaN(date.getTime())) {
        return "—";
    }

    return new Intl.DateTimeFormat("sr-Latn-RS", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric"
    }).format(date);
}

function canManagePhotos() {
    const client = getSelectedClient();

    return Boolean(
        client &&
        client.id === currentClientId &&
        client.status === "active"
    );
}

function isCurrentContext(clientId, version) {
    return (
        currentClientId === clientId &&
        loadVersion === version &&
        getSelectedClient()?.id === clientId
    );
}

function getExpectedPath(photo) {
    return `${photo.client_id}/${photo.id}.webp`;
}


/* ==================================================
   TOAST NOTIFICATIONS
   ================================================== */

function showToast(message, type = "info") {
    const container = getElement("toastContainer");

    if (!container) return;

    const toast = createElement(
        "div",
        `toast ${type}`
    );

    const iconName =
        type === "success"
            ? "check-circle"
            : type === "error"
                ? "alert-circle"
                : "info";

    toast.append(
        createIcon(iconName),
        createElement("span", "", message)
    );

    container.append(toast);

    refreshIcons();

    setTimeout(() => toast.remove(), 4500);
}


/* ==================================================
   EMPTY STATE
   ================================================== */

function createEmptyState(
    iconName,
    title,
    description
) {
    const container = createElement(
        "div",
        "trainer-empty-state"
    );

    const iconWrapper = createElement(
        "div",
        "trainer-empty-icon"
    );

    iconWrapper.append(createIcon(iconName));

    container.append(
        iconWrapper,
        createElement("h3", "", title),
        createElement("p", "", description)
    );

    return container;
}

function showGalleryMessage(
    title,
    description,
    icon = "images"
) {
    const gallery = getElement("cardProgressPhotosList");

    if (!gallery) return;

    gallery.replaceChildren(
        createEmptyState(
            icon,
            title,
            description
        )
    );

    refreshIcons();
}


/* ==================================================
   PRIVATE IMAGE URL MANAGEMENT
   ================================================== */

function clearPhotoUrls() {
    for (const url of photoUrls.values()) {
        URL.revokeObjectURL(url);
    }

    photoUrls.clear();
}

function clearPreview() {
    const preview = getElement("progressPhotoPreview");

    if (preview) {
        preview.replaceChildren();
        preview.hidden = true;
    }

    if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
        previewUrl = null;
    }
}

async function getPrivatePhotoUrl(photo) {
    const clientId = currentClientId;
    const version = loadVersion;

    if (
        photo.client_id !== clientId ||
        !isCurrentContext(clientId, version) ||
        photo.storage_path !== getExpectedPath(photo)
    ) {
        throw new Error(
            "Fotografija nije dostupna."
        );
    }

    if (photoUrls.has(photo.id)) {
        return photoUrls.get(photo.id);
    }

    const { data, error } = await supabase.storage
        .from(BUCKET)
        .download(photo.storage_path);

    if (error || !data) {
        throw new Error(
            "Nije moguće učitati fotografiju."
        );
    }

    if (!isCurrentContext(clientId, version)) {
        throw new Error(
            "Karton klijenta je promenjen."
        );
    }

    if (photoUrls.has(photo.id)) {
        return photoUrls.get(photo.id);
    }

    const url = URL.createObjectURL(data);

    photoUrls.set(photo.id, url);

    return url;
}


/* ==================================================
   IMAGE VALIDATION AND OPTIMIZATION
   ================================================== */

function validateFile(file) {
    if (!file) {
        throw new Error(
            "Izaberi fotografiju."
        );
    }

    if (!ALLOWED_TYPES.includes(file.type)) {
        throw new Error(
            "Dozvoljeni formati su JPG, PNG i WebP."
        );
    }

    if (
        file.size <= 0 ||
        file.size > MAX_FILE_SIZE
    ) {
        throw new Error(
            "Fotografija može imati najviše 5 MB."
        );
    }
}

async function loadImage(file) {
    const url = URL.createObjectURL(file);

    try {
        const image = new Image();

        await new Promise((resolve, reject) => {
            image.onload = resolve;

            image.onerror = () => reject(
                new Error(
                    "Fotografija nije ispravna."
                )
            );

            image.src = url;
        });

        return image;

    } finally {
        URL.revokeObjectURL(url);
    }
}

async function optimizeImage(file) {
    validateFile(file);

    const image = await loadImage(file);

    const originalWidth = image.naturalWidth;
    const originalHeight = image.naturalHeight;

    if (
        !originalWidth ||
        !originalHeight
    ) {
        throw new Error(
            "Dimenzije fotografije nisu ispravne."
        );
    }

    if (
        originalWidth * originalHeight >
        50000000
    ) {
        throw new Error(
            "Fotografija ima preveliku rezoluciju."
        );
    }

    const scale = Math.min(
        1,
        MAX_IMAGE_SIZE /
        Math.max(
            originalWidth,
            originalHeight
        )
    );

    const width = Math.max(
        1,
        Math.round(originalWidth * scale)
    );

    const height = Math.max(
        1,
        Math.round(originalHeight * scale)
    );

    const canvas = document.createElement("canvas");

    canvas.width = width;
    canvas.height = height;

    const context = canvas.getContext("2d");

    if (!context) {
        throw new Error(
            "Obrada fotografije nije dostupna."
        );
    }

    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";

    context.drawImage(
        image,
        0,
        0,
        width,
        height
    );

    let blob = null;

    for (const quality of [0.85, 0.75, 0.65, 0.5]) {
        blob = await new Promise(resolve => {
            canvas.toBlob(
                resolve,
                "image/webp",
                quality
            );
        });

        if (
            blob &&
            blob.type === "image/webp" &&
            blob.size <= MAX_FILE_SIZE
        ) {
            break;
        }
    }

    canvas.width = 1;
    canvas.height = 1;

    if (
        !blob ||
        blob.type !== "image/webp" ||
        blob.size <= 0 ||
        blob.size > MAX_FILE_SIZE
    ) {
        throw new Error(
            "Nije moguće optimizovati fotografiju u WebP format."
        );
    }

    return {
        blob,
        width,
        height
    };
}


/* ==================================================
   CREATE PHOTO MODAL
   ================================================== */

function createPhotoModal() {
    if (modal) return;

    modal = createElement(
        "div",
        "trainer-modal-overlay"
    );

    modal.id = "progressPhotoModal";
    modal.hidden = true;

    const typeOptions = Object.entries(photoTypes)
        .map(([value, label]) => `
            <option value="${value}">
                ${label}
            </option>
        `)
        .join("");

    modal.innerHTML = `
        <div
            class="trainer-modal client-card-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="progressPhotoModalTitle"
            style="
                --cc-accent: #20dccc;
                --cc-accent-soft: rgba(32,220,204,.09);
            ">

            <div class="trainer-modal-header">

                <div class="trainer-modal-heading">

                    <div class="trainer-modal-icon">
                        <i data-lucide="camera"></i>
                    </div>

                    <div>

                        <h2 id="progressPhotoModalTitle">
                            Nova fotografija
                        </h2>

                        <p>
                            Evidencija vizuelnog napretka.
                        </p>

                    </div>

                </div>

                <button
                    type="button"
                    class="trainer-modal-close"
                    id="closeProgressPhotoModal"
                    aria-label="Zatvori">

                    <i data-lucide="x"></i>

                </button>

            </div>

            <form id="progressPhotoForm">

                <div class="trainer-modal-body">

                    <div class="client-card-privacy-info">

                        <i data-lucide="lock"></i>

                        <p>
                            Fotografija se čuva u privatnoj galeriji
                            klijenta. Pristup imaju klijent i njegovi
                            ovlašćeni treneri.
                        </p>

                    </div>

                    <div
                        class="client-card-form-group"
                        id="progressPhotoFileGroup">

                        <label for="progressPhotoFile">
                            Izaberi fotografiju
                        </label>

                        <input
                            type="file"
                            id="progressPhotoFile"
                            accept="image/jpeg,image/png,image/webp">

                        <small>
                            JPG, PNG ili WebP. Najviše 5 MB.
                        </small>

                    </div>

                    <div
                        id="progressPhotoPreview"
                        class="client-card-photo-preview"
                        style="margin: 16px 0;"
                        hidden>
                    </div>

                    <div class="client-card-form-grid">

                        <div class="client-card-form-group">

                            <label for="progressPhotoDate">
                                Datum fotografisanja
                            </label>

                            <input
                                type="date"
                                id="progressPhotoDate"
                                required>

                        </div>

                        <div class="client-card-form-group">

                            <label for="progressPhotoType">
                                Vrsta fotografije
                            </label>

                            <select id="progressPhotoType">

                                ${typeOptions}

                            </select>

                        </div>

                        <div class="client-card-form-group full-width">

                            <label for="progressPhotoNotes">
                                Napomena
                            </label>

                            <textarea
                                id="progressPhotoNotes"
                                rows="4"
                                maxlength="5000"
                                placeholder="Dodatna napomena..."></textarea>

                        </div>

                    </div>

                    <div
                        id="progressPhotoConsentGroup"
                        class="client-card-form-group">

                        <label class="client-card-checkbox">

                            <input
                                type="checkbox"
                                id="progressPhotoConsent">

                            Potvrđujem da imam dozvolu klijenta
                            za čuvanje ove fotografije.

                        </label>

                    </div>

                    <div
                        class="trainer-form-feedback"
                        id="progressPhotoFeedback"
                        role="status"
                        aria-live="polite"
                        hidden>
                    </div>

                </div>

                <div class="trainer-modal-footer">

                    <button
                        type="button"
                        class="secondary-button"
                        id="cancelProgressPhotoButton">

                        Otkaži

                    </button>

                    <button
                        type="submit"
                        class="trainer-primary-button"
                        id="saveProgressPhotoButton">

                        <i data-lucide="upload"></i>

                        Sačuvaj fotografiju

                    </button>

                </div>

            </form>

        </div>
    `;

    document.body.append(modal);

    initializeModalEvents();

    refreshIcons();
}


/* ==================================================
   MODAL FEEDBACK
   ================================================== */

function showFeedback(message, type = "info") {
    const feedback = getElement(
        "progressPhotoFeedback"
    );

    if (!feedback) return;

    feedback.className =
        `trainer-form-feedback ${type}`;

    feedback.textContent = message;
    feedback.hidden = false;
}

function hideFeedback() {
    const feedback = getElement(
        "progressPhotoFeedback"
    );

    if (!feedback) return;

    feedback.hidden = true;
    feedback.textContent = "";
    feedback.className = "trainer-form-feedback";
}


/* ==================================================
   IMAGE PREVIEW
   ================================================== */

function renderPreview(url) {
    const preview = getElement(
        "progressPhotoPreview"
    );

    if (!preview) return;

    const image = createElement("img");

    image.src = url;
    image.alt = "Pregled fotografije";

    image.style.width = "100%";
    image.style.maxHeight = "320px";
    image.style.objectFit = "contain";
    image.style.borderRadius = "12px";

    preview.replaceChildren(image);
    preview.hidden = false;
}

function handleFileSelection() {
    clearPreview();
    hideFeedback();

    const input = getElement(
        "progressPhotoFile"
    );

    const file = input.files?.[0];

    if (!file) return;

    try {
        validateFile(file);

        previewUrl = URL.createObjectURL(file);

        renderPreview(previewUrl);

    } catch (error) {
        input.value = "";

        showFeedback(
            error.message,
            "error"
        );
    }
}


/* ==================================================
   OPEN AND CLOSE PHOTO MODAL
   ================================================== */

async function openPhotoModal(photo = null) {
    if (
        !canManagePhotos() ||
        isSaving ||
        !modal ||
        !modal.hidden
    ) {
        return;
    }

    if (
        photo &&
        photo.client_id !== currentClientId
    ) {
        return;
    }

    const clientId = currentClientId;
    const version = loadVersion;

    editingId = photo?.id ?? null;

    previousFocus = document.activeElement;

    getElement("progressPhotoForm").reset();

    clearPreview();
    hideFeedback();

    getElement("progressPhotoModalTitle").textContent =
        photo
            ? "Izmeni fotografiju"
            : "Nova fotografija";

    getElement("progressPhotoFileGroup").hidden =
        Boolean(photo);

    getElement("progressPhotoConsentGroup").hidden =
        Boolean(photo);

    getElement("progressPhotoFile").required =
        !photo;

    getElement("progressPhotoConsent").required =
        !photo;

    const dateInput = getElement(
        "progressPhotoDate"
    );

    dateInput.max = getLocalDate();

    dateInput.value =
        photo?.photo_date ||
        getLocalDate();

    getElement("progressPhotoType").value =
        photo?.photo_type ?? "front";

    getElement("progressPhotoNotes").value =
        photo?.notes ?? "";

    modal.hidden = false;

    document.body.classList.add(
        "trainer-modal-open"
    );

    const appLayout = getElement("appLayout");

    if (appLayout) {
        previousInert = appLayout.inert;
        appLayout.inert = true;
    }

    dateInput.focus();

    if (photo) {
        try {
            const url = await getPrivatePhotoUrl(photo);

            if (
                isCurrentContext(clientId, version) &&
                !modal.hidden &&
                editingId === photo.id
            ) {
                renderPreview(url);
            }

        } catch {
            // Podaci fotografije se mogu urediti
            // i kada pregled nije dostupan.
        }
    }

    refreshIcons();
}

function closePhotoModal(force = false) {
    if (
        !modal ||
        modal.hidden ||
        (isSaving && !force)
    ) {
        return;
    }

    modal.hidden = true;

    document.body.classList.remove(
        "trainer-modal-open"
    );

    const appLayout = getElement("appLayout");

    if (appLayout) {
        appLayout.inert = previousInert;
    }

    getElement("progressPhotoForm")?.reset();

    clearPreview();
    hideFeedback();

    editingId = null;

    if (previousFocus?.isConnected) {
        previousFocus.focus();
    }

    previousFocus = null;
}


/* ==================================================
   SAVING STATE
   ================================================== */

function setSavingState(saving) {
    isSaving = saving;

    const form = getElement(
        "progressPhotoForm"
    );

    if (form) {
        form.setAttribute(
            "aria-busy",
            String(saving)
        );

        form.querySelectorAll(
            "input, select, textarea, button"
        ).forEach(element => {
            element.disabled = saving;
        });
    }

    const closeButton = getElement(
        "closeProgressPhotoModal"
    );

    if (closeButton) {
        closeButton.disabled = saving;
    }

    const addButton = getElement(
        "addProgressPhotoButton"
    );

    if (addButton) {
        addButton.disabled =
            saving || !canManagePhotos();
    }

    const saveButton = getElement(
        "saveProgressPhotoButton"
    );

    if (saveButton) {
        saveButton.replaceChildren();

        if (saving) {
            saveButton.append(
                createElement(
                    "span",
                    "trainer-button-spinner"
                ),
                document.createTextNode(
                    "Obrada..."
                )
            );

        } else {
            saveButton.append(
                createIcon("save"),
                document.createTextNode(
                    "Sačuvaj fotografiju"
                )
            );
        }
    }

    refreshIcons();
}


/* ==================================================
   COLLECT PHOTO DATA
   ================================================== */

function collectPhotoData() {
    const photoDate = getElement(
        "progressPhotoDate"
    ).value;

    const photoType = getElement(
        "progressPhotoType"
    ).value;

    const notes = getElement(
        "progressPhotoNotes"
    ).value.trim();

    if (
        !photoDate ||
        photoDate > getLocalDate()
    ) {
        throw new Error(
            "Unesi ispravan datum fotografisanja."
        );
    }

    if (!Object.hasOwn(photoTypes, photoType)) {
        throw new Error(
            "Izaberi vrstu fotografije."
        );
    }

    if (notes.length > 5000) {
        throw new Error(
            "Napomena može imati najviše 5000 znakova."
        );
    }

    return {
        photo_date: photoDate,
        photo_type: photoType,
        notes: notes || null
    };
}


/* ==================================================
   UPLOAD NEW PHOTO
   ================================================== */

async function uploadNewPhoto(
    clientId,
    payload,
    file,
    version
) {
    const optimized = await optimizeImage(file);

    if (!isCurrentContext(clientId, version)) {
        throw new Error(
            "Karton klijenta je promenjen."
        );
    }

    const photoId = crypto.randomUUID();

    const storagePath =
        `${clientId}/${photoId}.webp`;

    // Prvo kreiramo zapis u bazi.
    // Storage pravila zatim proveravaju taj zapis.

    const { data: metadata, error: metadataError } =
        await supabase
            .from(TABLE)
            .insert({
                id: photoId,
                client_id: clientId,
                storage_path: storagePath,
                file_size_bytes: optimized.blob.size,
                width_px: optimized.width,
                height_px: optimized.height,
                ...payload
            })
            .select("id")
            .single();

    if (metadataError || !metadata) {
        throw new Error(
            "Kreiranje zapisa nije potvrđeno. Proveri galeriju pre ponovnog pokušaja."
        );
    }

    // Fotografije imaju jedinstvene putanje.
    // Ne dozvoljavamo prepisivanje postojećih fajlova.

    let uploadError = null;

    try {
        const result = await supabase.storage
            .from(BUCKET)
            .upload(
                storagePath,
                optimized.blob,
                {
                    contentType: "image/webp",
                    cacheControl: "0",
                    upsert: false
                }
            );

        uploadError = result.error;

    } catch (error) {
        uploadError = error;
    }

    if (uploadError) {
        // Proveravamo da li je upload ipak završen,
        // na primer ako je mreža prekinuta nakon slanja.

        let existingFile = null;

        try {
            const result = await supabase.storage
                .from(BUCKET)
                .download(storagePath);

            if (!result.error) {
                existingFile = result.data;
            }

        } catch {
            // Ishod slanja nije moguće potvrditi.
        }

        if (
            existingFile &&
            existingFile.size === optimized.blob.size
        ) {
            return photoId;
        }

        // Zadržavamo zapis kako bi trener mogao
        // da ukloni neuspešno poslatu fotografiju.
        // Time ne ostavljamo namerno fajl bez zapisa.

        throw new Error(
            "Slanje fotografije nije potvrđeno. Osveži galeriju i proveri zapis pre ponovnog pokušaja."
        );
    }

    return photoId;
}


/* ==================================================
   SAVE PHOTO
   ================================================== */

async function savePhoto(event) {
    event.preventDefault();

    if (
        isSaving ||
        !canManagePhotos()
    ) {
        return;
    }

    const clientId = currentClientId;
    const version = loadVersion;
    const photoId = editingId;

    hideFeedback();

    let payload;
    let file = null;

    try {
        payload = collectPhotoData();

        if (!photoId) {
            file = getElement(
                "progressPhotoFile"
            ).files?.[0];

            validateFile(file);

            if (
                !getElement(
                    "progressPhotoConsent"
                ).checked
            ) {
                throw new Error(
                    "Potrebna je potvrda dozvole klijenta."
                );
            }
        }

    } catch (error) {
        showFeedback(error.message, "error");
        return;
    }

    setSavingState(true);

    let saved = false;

    try {
        if (photoId) {
            const { data, error } = await supabase
                .from(TABLE)
                .update(payload)
                .eq("id", photoId)
                .eq("client_id", clientId)
                .select("id")
                .single();

            if (error || !data) {
                throw new Error(
                    "Izmena fotografije nije potvrđena."
                );
            }

        } else {
            await uploadNewPhoto(
                clientId,
                payload,
                file,
                version
            );
        }

        saved = true;

        if (!isCurrentContext(clientId, version)) {
            return;
        }

        showToast(
            photoId
                ? "Podaci fotografije su izmenjeni."
                : "Fotografija je uspešno dodata.",
            "success"
        );

    } catch (error) {
        if (isCurrentContext(clientId, version)) {
            showFeedback(
                error.message ||
                "Došlo je do greške.",
                "error"
            );
        }

    } finally {
        if (version === loadVersion) {
            setSavingState(false);

            if (saved) {
                closePhotoModal();

                await loadClientPhotos(clientId);
            }
        }
    }
}


/* ==================================================
   DELETE PHOTO
   ================================================== */

async function deletePhoto(photo) {
    if (
        isSaving ||
        !canManagePhotos() ||
        photo.client_id !== currentClientId ||
        photo.storage_path !== getExpectedPath(photo)
    ) {
        return;
    }

    const confirmed = window.confirm(
        `Da li želiš trajno da obrišeš fotografiju od ${
            formatDate(photo.photo_date)
        }?`
    );

    if (!confirmed) return;

    const clientId = currentClientId;
    const version = loadVersion;

    setSavingState(true);

    let deleted = false;

    try {
        // Prvo brišemo fajl iz privatnog Storage-a.

        const { error: storageError } =
            await supabase.storage
                .from(BUCKET)
                .remove([
                    photo.storage_path
                ]);

        if (storageError) {
            throw new Error(
                "Brisanje fajla nije potvrđeno."
            );
        }

        // Provera da fajl više nije dostupan.

        const verification = await supabase.storage
            .from(BUCKET)
            .download(photo.storage_path);

        if (verification.data) {
            throw new Error(
                "Fotografija je i dalje dostupna. Zapis nije obrisan."
            );
        }

        const status = String(
            verification.error?.statusCode ??
            verification.error?.status ??
            ""
        );

        const message = String(
            verification.error?.message || ""
        ).toLowerCase();

        const missingFile =
            status === "404" ||
            message === "object not found" ||
            message === "not found";

        if (!missingFile) {
            throw new Error(
                "Nije moguće potvrditi uklanjanje fajla. Zapis je zadržan."
            );
        }

        // Tek nakon uklanjanja fajla brišemo zapis.

        const { data, error } = await supabase
            .from(TABLE)
            .delete()
            .eq("id", photo.id)
            .eq("client_id", clientId)
            .select("id")
            .single();

        if (error || !data) {
            throw new Error(
                "Fajl je uklonjen, ali brisanje zapisa nije potvrđeno."
            );
        }

        deleted = true;

        if (isCurrentContext(clientId, version)) {
            showToast(
                "Fotografija je uspešno obrisana.",
                "success"
            );
        }

    } catch (error) {
        if (isCurrentContext(clientId, version)) {
            showToast(
                error.message ||
                "Brisanje nije uspelo.",
                "error"
            );
        }

    } finally {
        if (version === loadVersion) {
            setSavingState(false);

            if (deleted) {
                if (beforeId === photo.id) {
                    beforeId = null;
                }

                if (afterId === photo.id) {
                    afterId = null;
                }

                await loadClientPhotos(clientId);
            }
        }
    }
}


/* ==================================================
   FETCH PHOTO METADATA
   ================================================== */

async function fetchPhotos(clientId) {
    const allPhotos = [];

    const pageSize = 200;

    let offset = 0;

    while (true) {
        const { data, error } = await supabase
            .from(TABLE)
            .select("*")
            .eq("client_id", clientId)
            .order("photo_date", {
                ascending: false
            })
            .order("created_at", {
                ascending: false
            })
            .order("id", {
                ascending: false
            })
            .range(
                offset,
                offset + pageSize - 1
            );

        if (error) {
            throw new Error(
                "Nije moguće učitati galeriju."
            );
        }

        const rows = data || [];

        allPhotos.push(...rows);

        if (rows.length < pageSize) {
            break;
        }

        offset += pageSize;
    }

    return allPhotos;
}


/* ==================================================
   FILTER PHOTOS
   ================================================== */

function getFilteredPhotos() {
    const filter =
        getElement("cardPhotoTypeFilter")?.value ||
        "all";

    if (filter === "all") {
        return [...photos];
    }

    return photos.filter(
        photo => photo.photo_type === filter
    );
}


/* ==================================================
   FULL SCREEN VIEWER
   ================================================== */

function createViewer() {
    if (viewer) return;

    viewer = createElement(
        "div",
        "trainer-modal-overlay"
    );

    viewer.id = "progressPhotoViewer";
    viewer.hidden = true;

    viewer.innerHTML = `
        <div
            class="trainer-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="progressViewerTitle"
            style="
                max-width: 1100px;
                width: 100%;
            ">

            <div class="trainer-modal-header">

                <div>

                    <h2 id="progressViewerTitle">
                        Fotografija napretka
                    </h2>

                    <p id="progressViewerSubtitle"></p>

                </div>

                <button
                    type="button"
                    class="trainer-modal-close"
                    id="closeProgressViewer"
                    aria-label="Zatvori">

                    <i data-lucide="x"></i>

                </button>

            </div>

            <div
                class="trainer-modal-body"
                id="progressViewerContent">
            </div>

        </div>
    `;

    document.body.append(viewer);

    getElement("closeProgressViewer")
        .addEventListener(
            "click",
            closeViewer
        );

    viewer.addEventListener("click", event => {
        if (event.target === viewer) {
            closeViewer();
        }
    });

    viewer.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            event.preventDefault();
            closeViewer();
        }

        trapModalFocus(event, viewer);
    });
}

function openViewer() {
    if (!viewer || !viewer.hidden) return false;

    if (modal && !modal.hidden) return false;

    previousFocus = document.activeElement;

    viewer.hidden = false;

    document.body.classList.add(
        "trainer-modal-open"
    );

    const appLayout = getElement("appLayout");

    if (appLayout) {
        previousInert = appLayout.inert;
        appLayout.inert = true;
    }

    getElement("closeProgressViewer").focus();

    refreshIcons();

    return true;
}

function closeViewer() {
    if (!viewer || viewer.hidden) return;

    viewer.hidden = true;

    getElement(
        "progressViewerContent"
    )?.replaceChildren();

    document.body.classList.remove(
        "trainer-modal-open"
    );

    const appLayout = getElement("appLayout");

    if (appLayout) {
        appLayout.inert = previousInert;
    }

    if (previousFocus?.isConnected) {
        previousFocus.focus();
    }

    previousFocus = null;
}

async function viewPhoto(photo) {
    const clientId = currentClientId;
    const version = loadVersion;

    if (!openViewer()) return;

    getElement("progressViewerTitle").textContent =
        photoTypes[photo.photo_type] ||
        "Fotografija napretka";

    getElement("progressViewerSubtitle").textContent =
        formatDate(photo.photo_date);

    const content = getElement(
        "progressViewerContent"
    );

    const loading = createElement(
        "p",
        "",
        "Učitavanje fotografije..."
    );

    content.replaceChildren(loading);

    try {
        const url = await getPrivatePhotoUrl(photo);

        if (
            !isCurrentContext(clientId, version) ||
            viewer.hidden ||
            !content.contains(loading)
        ) {
            return;
        }

        const image = createElement("img");

        image.src = url;
        image.alt = "Fotografija napretka";

        image.style.width = "100%";
        image.style.maxHeight = "70dvh";
        image.style.objectFit = "contain";
        image.style.borderRadius = "12px";

        content.replaceChildren(image);

        if (photo.notes) {
            const note = createElement(
                "p",
                "client-card-measurement-notes",
                photo.notes
            );

            note.style.whiteSpace = "pre-wrap";

            content.append(note);
        }

    } catch {
        if (content.contains(loading)) {
            loading.textContent =
                "Fotografija trenutno nije dostupna.";
        }
    }
}


/* ==================================================
   BEFORE AND AFTER COMPARISON
   ================================================== */

function updateComparisonButton() {
    const button = getElement(
        "comparePhotosButton"
    );

    if (button) {
        button.disabled = !(
            beforeId &&
            afterId &&
            beforeId !== afterId
        );
    }
}

function selectComparisonPhoto(photo, position) {
    if (
        photo.client_id !== currentClientId
    ) {
        return;
    }

    if (position === "before") {
        beforeId =
            beforeId === photo.id
                ? null
                : photo.id;

        if (beforeId === afterId) {
            afterId = null;
        }

    } else {
        afterId =
            afterId === photo.id
                ? null
                : photo.id;

        if (afterId === beforeId) {
            beforeId = null;
        }
    }

    renderPhotos();
}

async function comparePhotos() {
    const before = photos.find(
        photo => photo.id === beforeId
    );

    const after = photos.find(
        photo => photo.id === afterId
    );

    if (
        !before ||
        !after ||
        before.id === after.id
    ) {
        showToast(
            "Izaberi dve različite fotografije.",
            "info"
        );

        return;
    }

    if (
        before.photo_date >
        after.photo_date
    ) {
        showToast(
            "PRE fotografija mora biti starija ili istog datuma kao POSLE fotografija.",
            "info"
        );

        return;
    }

    if (
        before.photo_type !== after.photo_type
    ) {
        showToast(
            "Za pravilno poređenje izaberi fotografije iz iste kategorije.",
            "info"
        );

        return;
    }

    const clientId = currentClientId;
    const version = loadVersion;

    if (!openViewer()) return;

    getElement("progressViewerTitle").textContent =
        "Poređenje PRE / POSLE";

    getElement("progressViewerSubtitle").textContent =
        `${formatDate(before.photo_date)} — ${
            formatDate(after.photo_date)
        }`;

    const content = getElement(
        "progressViewerContent"
    );

    const loading = createElement(
        "p",
        "",
        "Učitavanje fotografija..."
    );

    content.replaceChildren(loading);

    try {
        const urls = await Promise.all([
            getPrivatePhotoUrl(before),
            getPrivatePhotoUrl(after)
        ]);

        if (
            !isCurrentContext(clientId, version) ||
            viewer.hidden ||
            !content.contains(loading)
        ) {
            return;
        }

        const grid = createElement(
            "div",
            "client-card-comparison-grid"
        );

        grid.style.display = "grid";
        grid.style.gridTemplateColumns =
            "minmax(0, 1fr) minmax(0, 1fr)";

        grid.style.gap = "12px";

        [
            {
                label: "PRE",
                photo: before,
                url: urls[0]
            },
            {
                label: "POSLE",
                photo: after,
                url: urls[1]
            }
        ].forEach(item => {
            const panel = createElement(
                "div",
                "client-card-comparison-item"
            );

            const label = createElement(
                "h3",
                "",
                item.label
            );

            label.style.textAlign = "center";
            label.style.marginBottom = "12px";

            const image = createElement("img");

            image.src = item.url;
            image.alt = item.label;

            image.style.width = "100%";
            image.style.height = "min(55dvh, 550px)";
            image.style.objectFit = "contain";
            image.style.borderRadius = "12px";
            image.style.background = "#0c1920";

            const date = createElement(
                "p",
                "",
                formatDate(item.photo.photo_date)
            );

            date.style.textAlign = "center";
            date.style.marginTop = "10px";

            panel.append(
                label,
                image,
                date
            );

            grid.append(panel);
        });

        content.replaceChildren(grid);

    } catch {
        if (content.contains(loading)) {
            loading.textContent =
                "Nije moguće učitati fotografije za poređenje.";
        }
    }
}


/* ==================================================
   ACTION BUTTONS
   ================================================== */

function createActionButton(
    iconName,
    label,
    callback,
    danger = false
) {
    const button = createElement(
        "button",
        `client-card-icon-button${danger ? " danger" : ""}`
    );

    button.type = "button";
    button.title = label;

    button.setAttribute(
        "aria-label",
        label
    );

    button.append(createIcon(iconName));

    button.addEventListener(
        "click",
        callback
    );

    return button;
}

function createCompareButton(
    photo,
    position,
    label
) {
    const selected =
        position === "before"
            ? beforeId === photo.id
            : afterId === photo.id;

    const button = createElement(
        "button",
        selected
            ? "trainer-primary-button"
            : "secondary-button",
        label
    );

    button.type = "button";

    button.setAttribute(
        "aria-pressed",
        String(selected)
    );

    button.addEventListener("click", () => {
        selectComparisonPhoto(
            photo,
            position
        );
    });

    return button;
}


/* ==================================================
   LAZY PHOTO LOADING
   ================================================== */

let photoObserver = null;

function disconnectObserver() {
    photoObserver?.disconnect();
    photoObserver = null;
}

async function loadThumbnail(
    image,
    placeholder,
    photo
) {
    const clientId = currentClientId;
    const version = loadVersion;

    try {
        const url = await getPrivatePhotoUrl(photo);

        if (
            !isCurrentContext(clientId, version) ||
            !image.isConnected
        ) {
            return;
        }

        image.src = url;
        image.hidden = false;
        placeholder.hidden = true;

        image.onerror = () => {
            image.hidden = true;
            placeholder.hidden = false;

            placeholder.textContent =
                "Fotografija nije dostupna.";
        };

    } catch {
        if (
            isCurrentContext(clientId, version) &&
            placeholder.isConnected
        ) {
            placeholder.textContent =
                "Fotografija nije dostupna.";
        }
    }
}

function observeThumbnail(
    image,
    placeholder,
    photo
) {
    if (!("IntersectionObserver" in window)) {
        queueMicrotask(() => {
            void loadThumbnail(
                image,
                placeholder,
                photo
            );
        });

        return;
    }

    if (!photoObserver) {
        photoObserver = new IntersectionObserver(
            entries => {
                for (const entry of entries) {
                    if (!entry.isIntersecting) {
                        continue;
                    }

                    const element = entry.target;

                    photoObserver?.unobserve(
                        element
                    );

                    element.loadPrivatePhoto?.();
                }
            },
            {
                rootMargin: "150px"
            }
        );
    }

    image.parentElement.loadPrivatePhoto = () => {
        void loadThumbnail(
            image,
            placeholder,
            photo
        );
    };

    photoObserver.observe(
        image.parentElement
    );
}


/* ==================================================
   CREATE PHOTO CARD
   ================================================== */

function createPhotoCard(photo) {
    const card = createElement(
        "article",
        "client-card-photo"
    );

    card.style.minWidth = "0";
    card.style.overflow = "hidden";
    card.style.border = "1px solid var(--border)";
    card.style.borderRadius = "14px";
    card.style.background = "var(--card)";

    const imageButton = createElement(
        "button",
        "client-card-photo-image"
    );

    imageButton.type = "button";

    imageButton.style.width = "100%";
    imageButton.style.aspectRatio = "4 / 5";
    imageButton.style.padding = "0";
    imageButton.style.border = "0";
    imageButton.style.background = "#0c1920";
    imageButton.style.cursor = "zoom-in";

    imageButton.setAttribute(
        "aria-label",
        "Otvori fotografiju"
    );

    const placeholder = createElement(
        "div",
        "client-card-photo-placeholder",
        "Učitavanje fotografije..."
    );

    placeholder.style.padding = "20px";

    const image = createElement("img");

    image.alt =
        `${photoTypes[photo.photo_type] || "Fotografija"} — ${
            formatDate(photo.photo_date)
        }`;

    image.hidden = true;

    image.style.width = "100%";
    image.style.height = "100%";
    image.style.objectFit = "contain";

    imageButton.append(
        placeholder,
        image
    );

    imageButton.addEventListener("click", () => {
        void viewPhoto(photo);
    });

    const body = createElement(
        "div",
        "client-card-photo-body"
    );

    body.style.padding = "14px";

    const header = createElement(
        "div",
        "client-card-measurement-header"
    );

    const info = createElement("div");

    info.append(
        createElement(
            "strong",
            "",
            photoTypes[photo.photo_type] ||
                "Ostalo"
        ),

        createElement(
            "p",
            "client-card-measurement-notes",
            formatDate(photo.photo_date)
        )
    );

    header.append(info);

    if (canManagePhotos()) {
        const actions = createElement(
            "div",
            "client-card-item-actions"
        );

        actions.append(
            createActionButton(
                "pencil",
                "Izmeni podatke fotografije",
                () => openPhotoModal(photo)
            ),

            createActionButton(
                "trash-2",
                "Obriši fotografiju",
                () => deletePhoto(photo),
                true
            )
        );

        header.append(actions);
    }

    body.append(header);

    if (photo.notes) {
        const note = createElement(
            "p",
            "client-card-measurement-notes",
            photo.notes
        );

        note.style.whiteSpace = "pre-wrap";
        note.style.overflowWrap = "anywhere";

        body.append(note);
    }

    const comparisonActions = createElement(
        "div",
        "client-card-photo-actions"
    );

    comparisonActions.style.display = "flex";
    comparisonActions.style.gap = "8px";
    comparisonActions.style.marginTop = "12px";
    comparisonActions.style.flexWrap = "wrap";

    comparisonActions.append(
        createCompareButton(
            photo,
            "before",
            beforeId === photo.id
                ? "✓ PRE"
                : "PRE"
        ),

        createCompareButton(
            photo,
            "after",
            afterId === photo.id
                ? "✓ POSLE"
                : "POSLE"
        )
    );

    body.append(comparisonActions);

    card.append(
        imageButton,
        body
    );

    observeThumbnail(
        image,
        placeholder,
        photo
    );

    return card;
}


/* ==================================================
   RENDER PHOTO GALLERY
   ================================================== */

function renderPhotos() {
    const gallery = getElement(
        "cardProgressPhotosList"
    );

    if (!gallery) return;

    disconnectObserver();

    gallery.replaceChildren();

    const filtered = getFilteredPhotos();

    const count = getElement(
        "cardPhotosCount"
    );

    if (count) {
        count.textContent =
            `Prikazano ${filtered.length} od ${photos.length}`;
    }

    updateComparisonButton();

    if (photos.length === 0) {
        showGalleryMessage(
            "Još nema fotografija",
            "Dodaj prvu fotografiju za praćenje napretka."
        );

        return;
    }

    if (filtered.length === 0) {
        showGalleryMessage(
            "Nema rezultata",
            "Izaberi drugu kategoriju fotografija.",
            "search"
        );

        return;
    }

    const grid = createElement(
        "div",
        "client-card-photos-grid"
    );

    grid.style.display = "grid";

    grid.style.gridTemplateColumns =
        "repeat(auto-fit, minmax(min(100%, 220px), 1fr))";

    grid.style.gap = "16px";

    gallery.append(grid);

    for (const photo of filtered) {
        grid.append(
            createPhotoCard(photo)
        );
    }

    refreshIcons();
}


/* ==================================================
   LOAD CLIENT PHOTOS
   ================================================== */

export async function loadClientPhotos(clientId) {
    if (
        !isInitialized ||
        isSaving ||
        getSelectedClient()?.id !== clientId
    ) {
        return false;
    }

    const version = ++loadVersion;

    const clientChanged =
        currentClientId !== clientId;

    currentClientId = clientId;

    closeViewer();
    closePhotoModal(true);

    disconnectObserver();
    clearPhotoUrls();

    photos = [];

    if (clientChanged) {
        beforeId = null;
        afterId = null;

        const filter = getElement(
            "cardPhotoTypeFilter"
        );

        if (filter) {
            filter.value = "all";
        }
    }

    const addButton = getElement(
        "addProgressPhotoButton"
    );

    if (addButton) {
        addButton.disabled = true;
    }

    const count = getElement("cardPhotosCount");

    if (count) {
        count.textContent = "";
    }

    updateComparisonButton();

    showGalleryMessage(
        "Učitavanje fotografija",
        "Sačekaj trenutak..."
    );

    try {
        const rows = await fetchPhotos(clientId);

        if (!isCurrentContext(clientId, version)) {
            return false;
        }

        photos = rows.filter(
            photo =>
                photo.client_id === clientId &&
                photo.storage_path ===
                    getExpectedPath(photo)
        );

        if (
            !photos.some(
                photo => photo.id === beforeId
            )
        ) {
            beforeId = null;
        }

        if (
            !photos.some(
                photo => photo.id === afterId
            )
        ) {
            afterId = null;
        }

        renderPhotos();

        if (addButton) {
            addButton.disabled =
                !canManagePhotos();
        }

        return true;

    } catch (error) {
        if (!isCurrentContext(clientId, version)) {
            return false;
        }

        showGalleryMessage(
            "Greška pri učitavanju",
            error.message ||
                "Galerija trenutno nije dostupna.",
            "alert-circle"
        );

        return false;
    }
}


/* ==================================================
   KEYBOARD ACCESSIBILITY
   ================================================== */

function trapModalFocus(event, container) {
    if (event.key !== "Tab") return;

    const focusable = Array.from(
        container.querySelectorAll(
            "button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled])"
        )
    ).filter(
        element =>
            element.getClientRects().length > 0
    );

    if (focusable.length === 0) {
        event.preventDefault();
        return;
    }

    const first = focusable[0];

    const last =
        focusable[focusable.length - 1];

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


/* ==================================================
   MODAL EVENTS
   ================================================== */

function initializeModalEvents() {
    getElement("progressPhotoForm")
        .addEventListener(
            "submit",
            savePhoto
        );

    getElement("progressPhotoFile")
        .addEventListener(
            "change",
            handleFileSelection
        );

    getElement("closeProgressPhotoModal")
        .addEventListener(
            "click",
            () => closePhotoModal()
        );

    getElement("cancelProgressPhotoButton")
        .addEventListener(
            "click",
            () => closePhotoModal()
        );

    modal.addEventListener("click", event => {
        if (event.target === modal) {
            closePhotoModal();
        }
    });

    modal.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            event.preventDefault();

            closePhotoModal();

            return;
        }

        trapModalFocus(event, modal);
    });
}


/* ==================================================
   RESET MODULE
   ================================================== */

export function resetClientPhotos() {
    loadVersion++;

    currentClientId = null;

    photos = [];

    beforeId = null;
    afterId = null;

    setSavingState(false);

    closePhotoModal(true);
    closeViewer();

    disconnectObserver();

    clearPreview();
    clearPhotoUrls();

    const addButton = getElement(
        "addProgressPhotoButton"
    );

    if (addButton) {
        addButton.disabled = true;
    }

    const filter = getElement(
        "cardPhotoTypeFilter"
    );

    if (filter) {
        filter.value = "all";
    }

    const count = getElement(
        "cardPhotosCount"
    );

    if (count) {
        count.textContent = "";
    }

    getElement(
        "cardProgressPhotosList"
    )?.replaceChildren();

    updateComparisonButton();
}

export function isClientPhotoSaving() {
    return isSaving;
}


/* ==================================================
   INITIALIZE MODULE
   ================================================== */

export function initializeTrainerClientPhotos() {
    if (isInitialized) {
        return true;
    }

    const requiredElements = [
        "page-client-card",
        "addProgressPhotoButton",
        "cardProgressPhotosList",
        "cardPhotoTypeFilter",
        "comparePhotosButton"
    ];

    const missing = requiredElements.filter(
        id => !getElement(id)
    );

    if (missing.length > 0) {
        console.error(
            "Client photos initialization failed:",
            missing
        );

        return false;
    }

    createPhotoModal();
    createViewer();

    getElement("addProgressPhotoButton")
        .addEventListener("click", () => {
            void openPhotoModal();
        });

    getElement("cardPhotoTypeFilter")
        .addEventListener("change", () => {
            if (
                currentClientId &&
                getSelectedClient()?.id === currentClientId
            ) {
                renderPhotos();
            }
        });

    getElement("comparePhotosButton")
        .addEventListener(
            "click",
            comparePhotos
        );

    window.addEventListener("pagehide", () => {
        resetClientPhotos();
    });

    isInitialized = true;

    return true;
}
