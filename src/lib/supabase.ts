import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = "https://ddbiyxpzhmhigcretuxf.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_NbGyr5mp4Vj2lhWKCnHgEw_hrFaDpY8";

export const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage: window.localStorage,
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true
  }
});
