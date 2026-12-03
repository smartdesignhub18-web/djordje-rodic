// =============================================
// RD COACHING - AUTHENTICATION
// =============================================

import { supabase } from "./supabase.js";
import { CONFIG } from "./config.js";


export async function signIn(email, password) {

    const { data, error } =
        await supabase.auth.signInWithPassword({

            email: email.trim(),
            password

        });

    if (error) {
        throw error;
    }

    return data;

}


export async function signOut() {

    const { error } =
        await supabase.auth.signOut();

    if (error) {
        throw error;
    }

}


export async function getCurrentUser() {

    const { data, error } =
        await supabase.auth.getUser();

    if (error) {
        throw error;
    }

    return data.user;

}


export async function getCurrentProfile() {

    const user = await getCurrentUser();

    if (!user) {
        return null;
    }

    const { data, error } = await supabase
        .from("profiles")
        .select(
            "id, first_name, last_name, role, status, avatar_path"
        )
        .eq("id", user.id)
        .single();

    if (error) {
        throw error;
    }

    return data;

}


export function isActiveAccount(profile) {

    return (
        profile?.status === CONFIG.ACCOUNT_STATUS.ACTIVE
    );

}


export function translateAuthError(error) {

    const message =
        String(error?.message || "").toLowerCase();

    const code = error?.code;

    if (
        code === "invalid_credentials" ||
        message.includes("invalid login credentials")
    ) {
        return "E-mail adresa ili lozinka nisu ispravni.";
    }

    if (
        code === "email_not_confirmed" ||
        message.includes("email not confirmed")
    ) {
        return "Potrebno je da potvrdiš svoju e-mail adresu.";
    }

    if (
        code === "over_request_rate_limit" ||
        message.includes("rate limit") ||
        error?.status === 429
    ) {
        return "Previše pokušaja. Pokušaj ponovo za nekoliko minuta.";
    }

    if (
        message.includes("failed to fetch") ||
        message.includes("network")
    ) {
        return "Proveri internet konekciju i pokušaj ponovo.";
    }

    return "Došlo je do greške. Pokušaj ponovo.";

}