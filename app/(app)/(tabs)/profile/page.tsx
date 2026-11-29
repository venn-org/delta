import Link from "next/link";
import { BgBlobs } from "@/components/BgBlobs";
import { Avatar } from "@/components/Avatar";
import { getProfileSummary } from "@/server/profile";
import { requireStage } from "@/server/auth";
import { signOutAction } from "./actions";
import type { ReactNode } from "react";

/**
 * /profile — the account screen (design_elements/Settings.dc.html).
 *
 * Two kinds of row live here and they are deliberately told apart:
 *
 *   - A row backed by an answer shows that answer and opens it for editing.
 *     "Looking in" and "Budget" are the `locality` and `budget` answers.
 *   - A row whose destination does not exist yet is inert and says "Soon".
 *     The design draws a chevron on every row, but a chevron that navigates
 *     nowhere is a worse answer than a row that admits it is not ready.
 *
 * The design also has "Move-in" and "Show me" rows. There is no move-in
 * question and no gender PREFERENCE (gender itself is on the profile, but the
 * scorer does not filter on it), so those rows are absent rather than faked — an empty row would imply a setting the
 * user could go and change.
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

  const {
    name,
    age,
    gender,
    work,
    idealSunday,
    homeArea,
    isVerified,
    role,
    lookingIn,
    budget,
  } = summary;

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

        {/* --- Identity ------------------------------------------------- */}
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

        {/* --- About you ------------------------------------------------- */}
        {/* What a match sees on your card. Every row opens the edit form. */}
        <Group label="// About you">
          <Row label="Age" value={age?.toString() ?? null} href="/profile/edit" />
          <Row label="Gender" value={gender} href="/profile/edit" />
          <Row label="Work" value={work} href="/profile/edit" />
          <Row label="Ideal Sunday" value={idealSunday} href="/profile/edit" />
        </Group>

        {/* --- What we match you on ------------------------------------- */}
        <Group label="// What we match you on">
          <Row
            label="Looking in"
            value={lookingIn.length > 0 ? lookingIn.join(", ") : null}
            href="/profile/answers/locality"
          />
          <Row label="Budget" value={budget} href="/profile/answers/budget" />
          <Row label="Your answers" href="/profile/answers" />
          <Row label="Get verified" value={isVerified ? "Verified" : null} soon={!isVerified} />
        </Group>

        {/* --- Account -------------------------------------------------- */}
        <Group label="// Account">
          <Row label="Notifications" soon />
          <Row label="Pause my profile" soon />
          <Row label="Privacy & safety" href="/privacy" />
          <Row label="Terms & conditions" href="/terms" />
          <Row label="Contact us" href="/contact" />
        </Group>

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

/** A titled white card whose children are hairline-separated rows. */
function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section className="venn-rise flex flex-col gap-2">
      <p className="font-mono text-[11px] tracking-[0.12em] text-slate uppercase">
        {label}
      </p>
      {/* The divider is on each row but the first, so the card edges stay clean. */}
      <div className="overflow-hidden rounded-card bg-white px-4 shadow-card">
        {children}
      </div>
    </section>
  );
}

/**
 * Label on the left, value on the right.
 *
 * `soon` and `value` are not mutually exclusive: "Get verified" shows
 * "Verified" once they are, and is a stub only while they are not. A row
 * with `href` navigates and draws a chevron; one without stays inert.
 */
function Row({
  label,
  value,
  soon = false,
  href,
}: {
  label: string;
  value?: string | null;
  soon?: boolean;
  href?: string;
}) {
  const classes =
    "flex min-h-[52px] items-center justify-between gap-3 border-t border-mist/60 py-3.5 first:border-t-0";
  const right = value ?? (soon ? <span className="text-slate/60">Soon</span> : href ? null : "—");

  const content = (
    <>
      <span className="flex-none text-[15px] text-ink">{label}</span>
      <span className="flex min-w-0 items-center gap-1.5 text-[14px] text-slate">
        {right != null && <span className="truncate text-right">{right}</span>}
        {href && <ChevronIcon />}
      </span>
    </>
  );

  if (!href) return <div className={classes}>{content}</div>;
  return (
    <Link href={href} className={`${classes} no-underline active:opacity-85`}>
      {content}
    </Link>
  );
}

function ChevronIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="flex-none">
      <path d="M9 18l6-6-6-6" />
    </svg>
  );
}
