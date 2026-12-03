// =============================================
// RĐ COACHING - UI HELPERS
// =============================================

export function refreshIcons() {

    window.lucide?.createIcons();

}


export function getInitials(firstName, lastName) {

    const first =
        String(firstName || "").trim().charAt(0);

    const last =
        String(lastName || "").trim().charAt(0);

    return (
        `${first}${last}`.toUpperCase() || "U"
    );

}


export function setText(id, value) {

    const element =
        document.getElementById(id);

    if (element) {

        element.textContent = value;

    }

}


export function showDashboardMessage(message) {

    const element =
        document.getElementById("dashboardMessage");

    if (!element) return;

    element.textContent = message;

    element.style.color = "var(--color-danger)";

    element.style.marginTop = "20px";

    element.hidden = false;

}