// =============================================
// RD COACHING
// CENTRALNA KONFIGURACIJA
// Smart Design Hub
// =============================================

export const CONFIG = Object.freeze({

    APP_NAME: "RĐ Coaching",

    APP_VERSION: "1.0.0",

    BRAND_NAME: "Đorđe Rodić",

    DEVELOPER: "Smart Design Hub",

    LANGUAGE: "sr-Latn",

    CURRENCY: "RSD",

    TIMEZONE: "Europe/Belgrade",

    SUPABASE_URL:
        "https://ahlmjskpulzbwpdgnqtt.supabase.co",

    SUPABASE_KEY:
        "sb_publishable_9opIOyLEtNG2P67eR3oeUg_h_pkhodA",

    ROLES: Object.freeze({

        SUPER_ADMIN: "super_admin",

        TRAINER: "trainer",

        CLIENT: "client"

    }),

    ACCOUNT_STATUS: Object.freeze({

        PENDING: "pending",

        ACTIVE: "active",

        INACTIVE: "inactive",

        ARCHIVED: "archived"

    })

});