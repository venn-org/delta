import "server-only";
import { cookies } from "next/headers";
import type { ProfileSummary } from "./summary";

/** Set (to "1") by the dismiss action on the "finish your profile" card. */
export const PROFILE_NUDGE_COOKIE = "venn_profile_nudge_dismissed";

/** Whether this browser has dismissed the nudge. Read server-side: no flash. */
export async function isProfileNudgeDismissed(): Promise<boolean> {
  return (await cookies()).get(PROFILE_NUDGE_COOKIE)?.value === "1";
}

/**
 * The profile fields a match sees that this user has not filled in, as
 * lowercase phrases for use in a sentence.
 */
export function missingProfileFields(
  summary: Pick<ProfileSummary, "age" | "gender" | "work" | "idealSunday"> | null,
): string[] {
  if (!summary) return [];
  const missing: string[] = [];
  if (summary.age == null) missing.push("age");
  if (!summary.gender) missing.push("gender");
  if (!summary.work) missing.push("work");
  if (!summary.idealSunday) missing.push("ideal Sunday");
  return missing;
}
