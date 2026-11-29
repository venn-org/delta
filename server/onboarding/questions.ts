import "server-only";
import { cacheLife } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import type { AreaMeta, Question, QuestionOption } from "@/lib/answers";

/** Scale questions render 1–5 with these rungs. */
const SCALE_LABELS = ["Messy", "Chill", "Fine", "Pretty tidy", "Spotless"];

/**
 * Loads the live question set for the onboarding chat.
 *
 * Read as `anon`: `questions` and `areas` both grant SELECT to it, which is
 * what the chat runs as before signup (§6.5). The result is the same for
 * every visitor, so it is cached across requests rather than re-read by every
 * guard and match-detail render. The cost is that a change made straight in
 * the database (a question edit, flipping `areas.is_live`) can take up to an
 * hour to appear — a deploy clears it immediately.
 *
 * `area_multi` questions carry no options of their own — the choices are the
 * live coverage areas, so launching a new neighbourhood is an UPDATE to
 * `areas.is_live` and nothing else (§4.4).
 */
export async function loadQuestions(): Promise<Question[]> {
  "use cache";
  cacheLife("hours");

  const supabase = createPublicClient();

  const [{ data: rows, error }, { data: areas }, interest] = await Promise.all([
    supabase
      .from("questions")
      .select(
        "key, sort_order, prompt, helper, ack, placeholder, answer_kind, comparator, options, ordinal_min, ordinal_max, asked_of",
      )
      .eq("is_active", true)
      .order("sort_order"),
    // City rows stay live for legacy answers but are never offered.
    supabase
      .from("areas")
      .select("slug, name, city, kind, lat, lng, subtitle")
      .eq("is_live", true)
      .neq("kind", "city")
      .order("name"),
    // Only areas with enough people looking come back (>= 10). A failure here
    // just hides the "N people looking" line.
    supabase.rpc("get_area_interest"),
  ]);

  if (error) throw new Error(`Could not load questions: ${error.message}`);
  if (!rows) return [];

  const lookingBySlug = new Map<string, number>();
  if (!interest.error) {
    for (const r of (interest.data ?? []) as { slug: string; looking: number }[]) {
      lookingBySlug.set(r.slug, Number(r.looking));
    }
  }

  const areaOptions: QuestionOption[] = (areas ?? []).map((a) => ({
    value: a.slug,
    label: a.name,
    area: {
      kind: a.kind as AreaMeta["kind"],
      city: a.city,
      lat: a.lat === null ? null : Number(a.lat),
      lng: a.lng === null ? null : Number(a.lng),
      subtitle: a.subtitle ?? null,
      looking: lookingBySlug.get(a.slug) ?? null,
    },
  }));

  return rows.map((row) => {
    let options: QuestionOption[];

    if (row.answer_kind === "area_multi") {
      options = areaOptions;
    } else if (row.answer_kind === "scale") {
      const min = Number(row.ordinal_min ?? 1);
      const max = Number(row.ordinal_max ?? 5);
      options = Array.from({ length: max - min + 1 }, (_, i) => ({
        value: String(min + i),
        label: SCALE_LABELS[i] ?? String(min + i),
        ordinal: min + i,
      }));
    } else {
      options = ((row.options as QuestionOption[] | null) ?? []).map((o) => ({
        value: o.value,
        label: o.label,
        emoji: o.emoji,
        helper: o.helper,
        ordinal: o.ordinal,
      }));
    }

    return {
      key: row.key,
      sortOrder: row.sort_order,
      prompt: row.prompt,
      helper: row.helper,
      ack: row.ack,
      placeholder: row.placeholder,
      answerKind: row.answer_kind,
      comparator: row.comparator,
      options,
      ordinalMin: row.ordinal_min === null ? null : Number(row.ordinal_min),
      ordinalMax: row.ordinal_max === null ? null : Number(row.ordinal_max),
      askedOf: row.asked_of ?? ["seeker", "haver"],
    } satisfies Question;
  });
}

/**
 * The questions actually asked of this user.
 *
 * `role` is answered first and decides the rest: a flat owner gets the
 * Flat-details step, a seeker does not.
 */
export function questionsForRole(
  all: Question[],
  role: "seeker" | "haver" | null,
): Question[] {
  if (!role) return all.filter((q) => q.key === "role");
  return all.filter((q) => q.key === "role" || q.askedOf.includes(role));
}
