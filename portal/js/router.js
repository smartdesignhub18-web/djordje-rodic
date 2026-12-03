// =============================================
// RD COACHING - ROUTER
// =============================================

import { CONFIG } from "./config.js";


export function getDashboardUrl(role) {

    switch (role) {

        case CONFIG.ROLES.SUPER_ADMIN:
            return "./admin.html";

        case CONFIG.ROLES.TRAINER:
            return "./trainer.html";

        case CONFIG.ROLES.CLIENT:
            return "./client.html";

        default:
            return null;

    }

}


export function redirectByRole(role) {

    const url = getDashboardUrl(role);

    if (!url) {

        throw new Error(
            "Nepoznata korisnička uloga."
        );

    }

    window.location.replace(url);

}