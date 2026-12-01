import { createClient } from "@supabase/supabase-js";
import type { Database, VennClient } from "@venn/shared";
import { AppState, type AppStateStatus } from "react-native";

import { secureStorage } from "./secure-storage";

let client: VennClient | undefined;

/**
 * The app's one Supabase client, signed in as the device's user. Only the
 * public anon key ships in the app; RLS is the authorization boundary.
 */
export function createMobileClient(): VennClient {
  if (client) return client;

  // Static `process.env.EXPO_PUBLIC_*` reads: Metro inlines them at build time.
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    throw new Error(
      "EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY must be set (see apps/mobile/.env.example).",
    );
  }

  client = createClient<Database>(url, anonKey, {
    auth: {
      storage: secureStorage,
      autoRefreshToken: true,
      persistSession: true,
      // No browser URL to read a session from; deep links are handled explicitly.
      detectSessionInUrl: false,
    },
  });
  return client;
}

/**
 * Supabase's refresh timer only runs while the app is in the foreground, so a
 * session that expired while backgrounded is refreshed on resume. Call once
 * from the root layout; the return value unregisters.
 */
export function registerAuthRefresh(): () => void {
  const { auth } = createMobileClient();
  const apply = (state: AppStateStatus) => {
    if (state === "active") {
      auth.startAutoRefresh();
    } else {
      auth.stopAutoRefresh();
    }
  };

  // The app is usually already active at registration, which fires no event.
  if (AppState.currentState === "active") auth.startAutoRefresh();

  const subscription = AppState.addEventListener("change", apply);
  return () => subscription.remove();
}
