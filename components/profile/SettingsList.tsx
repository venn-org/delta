import Link from "next/link";
import type { ReactNode } from "react";

/**
 * Grouped rows for the profile tab (generic settings) and the edit-profile
 * page (what we match you on).
 */

/** A titled white card whose children are hairline-separated rows. */
export function SettingsGroup({ label, children }: { label: string; children: ReactNode }) {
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
export function SettingsRow({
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
