import "server-only";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/env";

/**
 * Anon key, no session — for public reference data only.
 *
 * Reads exactly what the `anon` role may read under RLS, the same for every
 * visitor. Because it touches no cookies it can run inside `"use cache"`,
 * which the cookie-bound server client cannot.
 */
export function createPublicClient() {
  return createSupabaseClient<Database>(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
