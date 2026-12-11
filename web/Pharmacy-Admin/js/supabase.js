
// =====================================
// NABTA PHARMACY - SUPABASE
// =====================================

const SUPABASE_URL =
    "https://qnfhectrilqpoolxsrzn.supabase.co";

const SUPABASE_PUBLISHABLE_KEY =
    "sb_publishable_NLF4OGb1VEKH56CEp4y43Q_g-8-R7L8";

window.supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY
);
