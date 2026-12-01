import Link from "next/link";
import { BgBlobs } from "@/components/BgBlobs";
import { Avatar } from "@/components/Avatar";
import { SettingsGroup, SettingsRow } from "@/components/profile/SettingsList";
import { getProfileSummary } from "@/server/profile";
import { requireStage } from "@/server/auth";
import { signOutAction } from "./actions";

/**
 * /profile — the account screen (design_elements/Settings.dc.html).
 *
 * Generic settings only. Everything ABOUT the person — the identity fields
 * and what we match them on — lives behind the identity card, on
 * /profile/edit, so there is one place to change your profile rather than
 * rows here that all lead to the same form.
 *
 * A row whose destination does not exist yet is inert and says "Soon". The
 * design draws a chevron on every row, but a chevron that navigates nowhere
 * is a worse answer than a row that admits it is not ready.
 *
 * Nothing private is read: no phone, no email (§4.1).
 */
export const instant = false;

export default async function ProfilePage() {
  await requireStage("app");

  const summary = await getProfileSummary();

  // requireStage("app") already guarantees an active profile, so this is for
  // the type checker rather than a case that happens.
  if (!summary) return null;

  const { name, age, work, homeArea, isVerified, role } = summary;

  const subtitle =
    [work, homeArea].filter(Boolean).join(" · ") ||
    (role === "haver" ? "Has a place" : "Looking for a place");

  return (
    <div className="relative min-h-full bg-canvas">
      <BgBlobs />

      <div className="relative z-10 flex flex-col gap-4 px-gutter pt-4 pb-6">
        <h1 className="mt-2 font-display text-[26px] leading-tight font-bold tracking-[-0.03em] text-ink">
          Profile
        </h1>

        {/* --- Identity: the one way into editing your profile ----------- */}
        <Link
          href="/profile/edit"
          aria-label="Edit profile"
          className="venn-rise flex items-center gap-3.5 rounded-card bg-white p-4 no-underline shadow-card transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-lift"
        >
          <Avatar name={name} size="lg" />
          <div className="min-w-0 flex-1">
            <h2 className="flex items-center gap-1.5 truncate font-display text-[20px] leading-tight font-bold tracking-[-0.03em] text-ink">
              {age != null ? `${name}, ${age}` : name}
              {isVerified && <VerifiedBadge />}
            </h2>
            <p className="truncate text-[14px] text-slate">{subtitle}</p>
          </div>
          <span className="flex-none text-[14px] font-semibold text-blue">Edit</span>
        </Link>

        {/* --- Settings -------------------------------------------------- */}
        <SettingsGroup label="// Settings">
          <SettingsRow label="Notifications" soon />
          <SettingsRow label="Pause my profile" soon />
          <SettingsRow label="Privacy & safety" href="/privacy" />
          <SettingsRow label="Terms & conditions" href="/terms" />
          <SettingsRow label="Contact us" href="/contact" />
        </SettingsGroup>

        <form action={signOutAction}>
          <button
            type="submit"
            className="w-full cursor-pointer rounded-card bg-white px-4 py-3.5 text-left text-[15px] font-semibold text-danger shadow-card transition-opacity active:opacity-85"
          >
            Sign out
          </button>
        </form>
      </div>
    </div>
  );
}

function VerifiedBadge() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="#335CFF"
      aria-label="Verified"
      role="img"
      className="flex-none"
    >
      <path d="M12 2l2.4 1.8 3-.2.9 2.9 2.5 1.7-1.2 2.8 1.2 2.8-2.5 1.7-.9 2.9-3-.2L12 22l-2.4-1.8-3 .2-.9-2.9L3.2 15.8 4.4 13 3.2 10.2l2.5-1.7.9-2.9 3 .2z" />
      <path d="M10.6 14.6l-2.2-2.2 1.1-1.1 1.1 1.1 3.9-3.9 1.1 1.1z" fill="#fff" />
    </svg>
  );
}
