// Public client configuration only. The anon key is designed for browser use with strict RLS.
// NEVER put a Supabase service_role key or OAuth client secret in this file.
window.NEXORA_CONFIG = {
  supabaseUrl: "YOUR_SUPABASE_PROJECT_URL",
  supabaseAnonKey: "YOUR_SUPABASE_ANON_KEY"
};
