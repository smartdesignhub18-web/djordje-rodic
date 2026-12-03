// =============================================
// RD COACHING - PAGE GUARD
// =============================================

import {
    getCurrentProfile,
    isActiveAccount,
    signOut
} from "./auth.js";

import {
    redirectByRole
} from "./router.js";


export async function requireRole(requiredRole) {

    try {

        const profile =
            await getCurrentProfile();

        if (!profile || !isActiveAccount(profile)) {

            await signOut();

            window.location.replace("./login.html");

            return null;

        }

        if (profile.role !== requiredRole) {

            redirectByRole(profile.role);

            return null;

        }

        return profile;

    } catch (error) {

        console.error("Access error:", error);

        window.location.replace("./login.html");

        return null;

    }

}