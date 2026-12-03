// =============================================
// RD COACHING
// SUPABASE CONNECTION
// Smart Design Hub
// =============================================

import {
    createClient
} from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

import {
    CONFIG
} from "./config.js";


export const supabase = createClient(

    CONFIG.SUPABASE_URL,

    CONFIG.SUPABASE_KEY,

    {

        auth: {

            persistSession: true,

            autoRefreshToken: true,

            detectSessionInUrl: true,

            storageKey: "rd-coaching-auth"

        }

    }

);