import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

/** A Supabase client typed against the Venn schema. */
export type VennClient = SupabaseClient<Database>;
