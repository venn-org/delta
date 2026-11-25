import { cn } from "@/lib/cn";

type Kind = "match" | "friction" | "more";

function CheckIcon() {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5 12l5 5 9-10" />
    </svg>
  );
}

function AlertIcon() {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 4l9 16H3z" />
      <path d="M12 10v4" />
      <path d="M12 17v.5" />
    </svg>
  );
}

function SparkleIcon() {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" />
    </svg>
  );
}

/**
 * Reason symbols, by the icon name the database attaches to each reason
 * (migration 0017). Paths are 24×24 strokes in the same style as the tick.
 * An unknown or missing name falls back to the tick, so a new icon name in
 * the data degrades gracefully until it is drawn here.
 */
const REASON_PATHS: Record<string, React.ReactNode> = {
  moon: <path d="M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z" />,
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  sparkles: <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z" />,
  users: (
    <>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20c.8-3.8 3.4-5.5 6.5-5.5s5.7 1.7 6.5 5.5" />
      <path d="M16 4.5a3.5 3.5 0 010 7M18 14.8c2 .6 3.2 2.3 3.5 5.2" />
    </>
  ),
  utensils: <path d="M6 3v8a2 2 0 002 2v8M10 3v8a2 2 0 01-2 2M8 3v6M17 21V3c-2 1.5-3 4-3 7s1 4 3 4" />,
  glass: <path d="M7 3h10l-1 8a4 4 0 01-8 0zM12 15v6M8.5 21h7M7.5 7h9" />,
  "no-smoking": (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M5.6 5.6l12.8 12.8M7 13h6M16 13h1" />
    </>
  ),
  building: <path d="M4 21V5a1 1 0 011-1h9a1 1 0 011 1v16M15 9h4a1 1 0 011 1v11M2.5 21h19M8 8h3M8 12h3M8 16h3" />,
  briefcase: (
    <>
      <rect x="3" y="7" width="18" height="13" rx="2" />
      <path d="M9 7V5a2 2 0 012-2h2a2 2 0 012 2v2M3 13h18" />
    </>
  ),
  home: <path d="M3 11l9-7 9 7M5 9.5V20h5v-6h4v6h5V9.5" />,
  rupee: <path d="M6 4h12M6 9h12M9 4c3.5 0 5.5 2 5.5 5S12.5 14 9 14H7l8 7" />,
  "map-pin": (
    <>
      <path d="M12 21s-7-6-7-11a7 7 0 0114 0c0 5-7 11-7 11z" />
      <circle cx="12" cy="10" r="2.5" />
    </>
  ),
  paw: (
    <>
      <circle cx="7" cy="10" r="1.8" />
      <circle cx="10.5" cy="6" r="1.8" />
      <circle cx="15" cy="6.5" r="1.8" />
      <circle cx="18" cy="10.5" r="1.8" />
      <path d="M12.5 12c-3 0-5.5 3.5-5.5 6 0 1.7 1.3 2.5 3 2.2 1-.2 1.8-.6 2.5-.6s1.5.4 2.5.6c1.7.3 3-.5 3-2.2 0-2.5-2.5-6-5.5-6z" />
    </>
  ),
};

function ReasonIcon({ name }: { name: string }) {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {REASON_PATHS[name]}
    </svg>
  );
}

const styles: Record<Kind, string> = {
  match: "bg-match-bg text-match",
  friction: "bg-friction-bg text-friction",
  more: "bg-canvas text-slate",
};

const icons: Record<Kind, () => React.JSX.Element> = {
  match: CheckIcon,
  friction: AlertIcon,
  more: SparkleIcon,
};

/**
 * "Why you match" and "heads-up" tags, plus the neutral "+N more reasons"
 * chip on a locked card.
 *
 * Both kinds are produced by the scorer, not written by hand: a dimension
 * scoring >= 0.85 becomes a match tag, and one scoring <= 0.4 on a
 * friction-sensitive question becomes a friction tag
 * (docs/ARCHITECTURE.md §5.1).
 */
export function Tag({
  kind,
  icon,
  children,
  className,
}: {
  kind: Kind;
  /** For a match tag: the reason's icon name. Falls back to the tick. */
  icon?: string | null;
  children: React.ReactNode;
  className?: string;
}) {
  const Fallback = icons[kind];
  const glyph =
    kind === "match" && icon && icon in REASON_PATHS ? (
      <ReasonIcon name={icon} />
    ) : (
      <Fallback />
    );
  return (
    <span
      className={cn(
        "inline-flex items-center gap-[5px] rounded-pill px-2.5 py-[5px]",
        "text-[12.5px] font-semibold",
        styles[kind],
        className,
      )}
    >
      {glyph}
      {children}
    </span>
  );
}
