"use server";

import { cookies } from "next/headers";
import { PROFILE_NUDGE_COOKIE } from "@/server/profile/nudge";

/**
 * Hides the "finish your profile" card on /matches for ~30 days. A cookie, not
 * a column: it is a per-device nicety, and the card comes back by itself if the
 * cookie expires while fields are still missing. Submitting the form re-renders
 * the page, which now reads the cookie and omits the card.
 */
export async function dismissProfileNudgeAction(): Promise<void> {
  (await cookies()).set(PROFILE_NUDGE_COOKIE, "1", {
    maxAge: 60 * 60 * 24 * 30,
    path: "/",
    sameSite: "lax",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
  });
}
