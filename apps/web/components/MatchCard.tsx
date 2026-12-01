import Link from "next/link";
import { Avatar } from "./Avatar";
import { MatchPill } from "./MatchPill";
import { Tag } from "./Tag";
import { cn } from "@/lib/cn";
import type { MatchListItem } from "@venn/shared";

function VerifiedBadge() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="#335CFF" aria-label="Verified" role="img">
      <path d="M12 2l2.4 1.8 3-.2.9 2.9 2.5 1.7-1.2 2.8 1.2 2.8-2.5 1.7-.9 2.9-3-.2L12 22l-2.4-1.8-3 .2-.9-2.9L3.2 15.8 4.4 13 3.2 10.2l2.5-1.7.9-2.9 3 .2z" />
      <path d="M10.6 14.6l-2.2-2.2 1.1-1.1 1.1 1.1 3.9-3.9 1.1 1.1z" fill="#fff" />
    </svg>
  );
}

/**
 * Position in the list. `rank` comes from match_results, so it is the
 * scorer's ordering rather than the array index — a card that gets filtered
 * out of the response cannot silently renumber the ones after it.
 */
function Rank({ rank }: { rank: number }) {
  return (
    <span className="flex-none font-mono text-[11px] font-normal tracking-[0.12em] text-slate uppercase">
      #{rank}
    </span>
  );
}

function PinIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 21s-7-6-7-11a7 7 0 0114 0c0 5-7 11-7 11z" />
      <circle cx="12" cy="10" r="2.5" />
    </svg>
  );
}

/**
 * Avatar colours, in list order as Results-locked.dc.html shows them. Keyed
 * by rank rather than by anything about the person, so a locked card's colour
 * carries no information.
 */
const AVATAR_COLORS = ["#335CFF", "#8A5BFF", "#3A2FD6", "#0F766E"];
const avatarColor = (rank: number) =>
  AVATAR_COLORS[(rank - 1) % AVATAR_COLORS.length];

/** ₹18000–22000 → "₹18–22k/mo". */
function formatBudget({ min, max }: { min: number; max: number }) {
  const k = (rupees: number) => Number((rupees / 1000).toFixed(1));
  return min === max ? `₹${k(min)}k/mo` : `₹${k(min)}–${k(max)}k/mo`;
}

/**
 * Match card, locked and unlocked — Results-locked.dc.html.
 *
 * The locked variant is NOT the unlocked one with a blur on top. The server
 * never sends a name, employer, budget, photo or second reason tag for a
 * locked match (docs/ARCHITECTURE.md §6.1), so the blurred avatar and grey
 * bars are placeholders: there is genuinely nothing behind them, and reading
 * the DOM reveals nothing.
 */
export function MatchCard({ match }: { match: MatchListItem }) {
  const {
    candidateId,
    rank,
    score,
    isLocked,
    areaName,
    displayName,
    age,
    occupation,
    employer,
    avatarUrl,
    budget,
    reasons,
    reasonCount,
    frictions,
    isVerified,
  } = match;

  const hiddenReasons = Math.max(0, reasonCount - reasons.length);

  const body = isLocked ? (
    <>
      <div className="flex items-center gap-3">
        {/*
          Decorative only: a coloured disc with a placeholder letter, blurred
          to match the design. The letter comes from the rank, not the person.
        */}
        <span aria-hidden="true" className="flex-none blur-[6px]">
          <Avatar
            name={String.fromCharCode(65 + ((rank * 7) % 26))}
            size="card"
            color={avatarColor(rank)}
          />
        </span>
        <div className="flex-1">
          <span className="flex items-center gap-2">
            <Rank rank={rank} />
            <span aria-hidden="true" className="h-4 w-[90px] rounded-[6px] bg-mist" />
          </span>
          <span aria-hidden="true" className="mt-1.5 block h-3 w-[130px] rounded-[6px] bg-canvas" />
        </div>
        <MatchPill score={score} />
      </div>

      {(reasons.length > 0 || hiddenReasons > 0) && (
        <div className="flex flex-wrap gap-1.5">
          {reasons.map((reason) => (
            <Tag key={reason.key} kind="match" icon={reason.icon}>
              {reason.label}
            </Tag>
          ))}
          {hiddenReasons > 0 && (
            <Tag kind="more">
              +{hiddenReasons} more {hiddenReasons === 1 ? "reason" : "reasons"}
            </Tag>
          )}
        </div>
      )}

      {areaName && (
        <div className="flex items-center gap-1.5 text-[13px] text-slate">
          <PinIcon />
          {areaName}
        </div>
      )}
    </>
  ) : (
    <>
      <div className="flex items-center gap-3">
        <Avatar name={displayName} src={avatarUrl} size="card" color={avatarColor(rank)} />
        <div className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <Rank rank={rank} />
            <span className="truncate font-display text-[20px] font-bold tracking-[-0.03em] text-ink">
              {/* First name, as the design shows it: "Ananya, 24". */}
              {displayName?.trim().split(/\s+/)[0]}
              {age != null && `, ${age}`}
            </span>
            {isVerified && <VerifiedBadge />}
          </span>
          {(occupation || employer) && (
            <span className="block truncate text-[13.5px] text-slate">
              {[occupation, employer].filter(Boolean).join(", ")}
            </span>
          )}
        </div>
        <MatchPill score={score} />
      </div>

      {(areaName || budget) && (
        <div className="flex gap-3.5 text-[13.5px] text-slate">
          {areaName && (
            <span className="flex items-center gap-1">
              <PinIcon />
              {areaName}
            </span>
          )}
          {budget && <span>{formatBudget(budget)}</span>}
        </div>
      )}

      {(reasons.length > 0 || frictions.length > 0) && (
        <div className="flex flex-wrap gap-1.5">
          {reasons.map((reason) => (
            <Tag key={reason.key} kind="match" icon={reason.icon}>
              {reason.label}
            </Tag>
          ))}
          {frictions.map((friction) => (
            <Tag key={friction.key} kind="friction">
              {friction.label}
            </Tag>
          ))}
        </div>
      )}
    </>
  );

  const classes = cn(
    "flex flex-col gap-3 overflow-hidden rounded-card bg-white p-4 no-underline shadow-card",
    "transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-lift",
  );

  // A locked card links to the paywall, never to the detail route — which
  // would 403 anyway, since the server re-checks the entitlement there.
  return (
    <article
      className="venn-rise"
      aria-label={isLocked ? `Locked match #${rank}` : undefined}
    >
      <Link
        href={isLocked ? "/unlock" : `/matches/${candidateId}`}
        className={classes}
      >
        {body}
      </Link>
    </article>
  );
}
