import "server-only";
import { cacheLife } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createPublicClient } from "@/lib/supabase/public";
import { GENDER_LABELS, isGender } from "@venn/shared";
import { getCurrentUser } from "@/server/auth/user";

/**
 * What the profile screen shows the user about themselves.
 *
 * Only their OWN row, so there is no redaction to do here — the free-tier
 * rules in `get_match_list` are about looking at other people. RLS still
 * scopes every read below to auth.uid(), so this cannot be pointed at
 * somebody else even by mistake.
 *
 * Nothing from `private_contacts` is read. Phone and email never leave the
 * server (docs/ARCHITECTURE.md §4.1), and the screen has no use for them.
 */

export interface ProfileSummary {
  name: string;
  age: number | null;
  /** Display label, e.g. "Woman". Null when they haven't said. */
  gender: string | null;
  /** "SDE intern, TCS" — occupation and employer joined, either may be absent. */
  work: string | null;
  idealSunday: string | null;
  /** Their own neighbourhood, from profiles.home_area_id. */
  homeArea: string | null;
  isVerified: boolean;
  role: "seeker" | "haver" | null;
  /** Area names from the `locality` answer, in the order they picked them. */
  lookingIn: string[];
  /** Pre-formatted, e.g. "₹18–22k". Null when they never answered. */
  budget: string | null;
}

/** 18000 -> "18k", 7500 -> "7.5k". Rent is read in thousands here. */
function thousands(rupees: number): string {
  const k = rupees / 1000;
  return `${Number.isInteger(k) ? k : k.toFixed(1)}k`;
}

function formatBudget(value: unknown): string | null {
  if (!value || typeof value !== "object") return null;
  const { min, max } = value as Record<string, unknown>;
  if (typeof min !== "number" || typeof max !== "number") return null;
  // An en dash, and the ₹ only once: "₹18–22k", not "₹18k–₹22k".
  if (min === max) return `₹${thousands(min)}`;
  return `₹${thousands(min).replace(/k$/, "")}–${thousands(max)}`;
}

/**
 * Every area's display name by slug. Public reference data (RLS grants it to
 * `anon`), so it is cached across requests and read alongside the profile
 * instead of after it. All areas, not only live ones: someone may have picked
 * an area that has since been switched off, and it should still show.
 */
async function areaNames(): Promise<Record<string, string>> {
  "use cache";
  cacheLife("hours");

  const { data } = await createPublicClient().from("areas").select("slug, name");
  return Object.fromEntries((data ?? []).map((row) => [row.slug, row.name]));
}

function slugsFrom(value: unknown): string[] {
  if (!value || typeof value !== "object") return [];
  const { areas } = value as Record<string, unknown>;
  if (!Array.isArray(areas)) return [];
  return areas.filter((slug): slug is string => typeof slug === "string");
}

export async function getProfileSummary(): Promise<ProfileSummary | null> {
  const supabase = await createClient();
  const user = await getCurrentUser();
  if (!user) return null;

  const [{ data: profile }, { data: answers }, names] = await Promise.all([
    supabase
      .from("profiles")
      .select("display_name, age, gender, occupation, employer, ideal_sunday, role, is_verified, areas(name)")
      .eq("id", user.id)
      .single(),
    supabase
      .from("answers")
      .select("question_key, value")
      .eq("user_id", user.id)
      .in("question_key", ["locality", "budget"]),
    areaNames(),
  ]);

  if (!profile) return null;

  const byKey = new Map((answers ?? []).map((row) => [row.question_key, row.value]));

  // Slugs come back in pick order; `areas` does not preserve that, so the
  // names are re-sorted to match rather than left in whatever order the
  // database felt like returning.
  const lookingIn = slugsFrom(byKey.get("locality")).flatMap((slug) => {
    const name = names[slug];
    return name ? [name] : [];
  });

  const work =
    [profile.occupation, profile.employer].filter(Boolean).join(", ") || null;

  return {
    name: profile.display_name?.trim() || "You",
    age: profile.age,
    gender: isGender(profile.gender) ? GENDER_LABELS[profile.gender] : null,
    work,
    idealSunday: profile.ideal_sunday,
    homeArea: profile.areas?.name ?? null,
    isVerified: profile.is_verified,
    role: profile.role,
    lookingIn,
    budget: formatBudget(byKey.get("budget")),
  };
}
