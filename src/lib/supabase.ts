import { createClient } from "@supabase/supabase-js";

// Configurables via .env (voir .env.example). Les valeurs par défaut sont celles du
// projet actuel : la clé « publishable » est faite pour être publique, c'est la RLS qui protège les données.
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || "https://ddbiyxpzhmhigcretuxf.supabase.co";
const SUPABASE_ANON_KEY =
  import.meta.env.VITE_SUPABASE_ANON_KEY || "sb_publishable_NbGyr5mp4Vj2lhWKCnHgEw_hrFaDpY8";

export const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage: window.localStorage,
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true
  }
});
