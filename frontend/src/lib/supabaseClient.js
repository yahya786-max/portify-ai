import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.REACT_APP_SUPABASE_URL;
const supabaseKey = process.env.REACT_APP_SUPABASE_ANON_KEY;

// Keep public pages renderable even if deployment variables have not been added yet.
export const supabaseConfigured = Boolean(supabaseUrl && supabaseKey);
export const supabase = supabaseConfigured
  ? createClient(supabaseUrl, supabaseKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "pkce" },
    })
  : {
      auth: {
        getSession: async () => ({ data: { session: null }, error: null }),
        onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
        signOut: async () => ({ error: null }),
        signInWithPassword: async () => ({ data: {}, error: new Error("Supabase is not configured. Add the Supabase URL and publishable key to the deployment settings.") }),
        signUp: async () => ({ data: {}, error: new Error("Supabase is not configured. Add the Supabase URL and publishable key to the deployment settings.") }),
        resetPasswordForEmail: async () => ({ error: new Error("Supabase is not configured.") }),
        updateUser: async () => ({ error: new Error("Supabase is not configured.") }),
      },
    };
