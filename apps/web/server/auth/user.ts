import "server-only";
import { cache } from "react";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

/**
 * The signed-in user for this request, or null.
 *
 * `auth.getUser()` is a network call to the Supabase Auth server, not a cookie
 * read. A single page used to make it three times — the guard, then each
 * server read that needed the id — one after another. `cache()` scopes the
 * result to the current request, so every caller after the first gets it for
 * free, and the next request still asks the Auth server fresh.
 *
 * Use this for reads. Code that changes the session (sign-in, sign-out) keeps
 * its own client, because a value cached before the change would be stale.
 */
export const getCurrentUser = cache(async (): Promise<User | null> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
});
