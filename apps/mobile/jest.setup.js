// Placeholders of the right shape so lib/supabase.ts can build a client in
// tests. Nothing in the suite talks to a real Supabase.
process.env.EXPO_PUBLIC_SUPABASE_URL = "http://127.0.0.1:54421";
process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = "test-placeholder-anon-key";
