"use client";

import { useId, useMemo, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/Button";
import { cn } from "@/lib/cn";
import { haversineKm } from "@venn/shared";
import { MAX_AREAS, type AnswerValue, type QuestionOption } from "@venn/shared";

type AreaOption = QuestionOption & { area: NonNullable<QuestionOption["area"]> };

const NEAR_CAP = 12;
const RESULT_CAP = 8;
const COMMUTE_RADIUS_KM = 5;
const STATION_RADIUS_KM = 2;
const LANDMARK_RADIUS_KM = 3;
const SERVICE_RADIUS_KM = 25;

type Row =
  | { type: "locate" }
  | { type: "area"; option: AreaOption; km: number | null };

interface Near {
  title: string;
  anchor: AreaOption;
}

/**
 * Location question: pick up to `max` neighbourhoods.
 *
 * Stations and landmarks are search helpers only — choosing one re-ranks the
 * neighbourhoods by distance and never lands in the answer. The commute row
 * works the same way and is deliberately never stored or sent anywhere.
 */
export function LocationPicker({
  options,
  initial,
  onAnswer,
  disabled,
  max = MAX_AREAS,
  showCommute = max > 1,
  doneLabel = "Use this area",
  bare = false,
}: {
  options: QuestionOption[];
  initial?: AnswerValue | null;
  onAnswer: (value: AnswerValue) => void;
  disabled?: boolean;
  max?: number;
  showCommute?: boolean;
  doneLabel?: string;
  /** Drops the sheet styling when embedded inside another card. */
  bare?: boolean;
}) {
  const uid = useId();
  const inputId = `${uid}-input`;
  const listId = `${uid}-list`;
  const inputRef = useRef<HTMLInputElement>(null);

  const all = useMemo(
    () => options.filter((o): o is AreaOption => !!o.area),
    [options],
  );
  const hoods = useMemo(
    () => all.filter((o) => o.area.kind === "neighbourhood"),
    [all],
  );
  const byValue = useMemo(() => new Map(hoods.map((o) => [o.value, o])), [hoods]);

  // Legacy answers (a bare city slug) are not offered any more, so they simply
  // drop out of the initial selection.
  const [picks, setPicks] = useState<string[]>(() =>
    initial && "areas" in initial
      ? initial.areas.filter((s) => byValue.has(s)).slice(0, max)
      : [],
  );
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [near, setNear] = useState<Near | null>(null);
  const [geoRows, setGeoRows] = useState<{ option: AreaOption; km: number }[] | null>(null);
  const [geoBusy, setGeoBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [commute, setCommute] = useState<AreaOption | null>(null);
  const [target, setTarget] = useState<"areas" | "commute">("areas");

  const single = max === 1;
  const full = !single && picks.length >= max;
  const cityLock = picks.length > 0 ? (byValue.get(picks[0])?.area.city ?? null) : null;
  const cities = useMemo(
    () => [...new Set(hoods.map((o) => o.area.city))].sort(),
    [hoods],
  );

  const rows: Row[] = useMemo(() => {
    const q = query.trim().toLowerCase();
    const taken = new Set(picks);
    const inCity = (o: AreaOption) => !cityLock || o.area.city === cityLock;

    const nearRows = (anchor: AreaOption, radius: number): Row[] => {
      if (anchor.area.lat === null || anchor.area.lng === null) return [];
      const a = { lat: anchor.area.lat, lng: anchor.area.lng };
      return hoods
        .filter((o) => !taken.has(o.value) && inCity(o))
        .flatMap((o) =>
          o.area.lat === null || o.area.lng === null
            ? []
            : [{ option: o, km: haversineKm(a, { lat: o.area.lat, lng: o.area.lng }) }],
        )
        .filter((r) => r.km <= radius)
        .sort((x, y) => x.km - y.km)
        .slice(0, NEAR_CAP)
        .map((r) => ({ type: "area" as const, option: r.option, km: r.km }));
    };

    const search = (pool: AreaOption[]): Row[] => {
      const scored: { option: AreaOption; score: number }[] = [];
      for (const o of pool) {
        const name = o.label.toLowerCase();
        let score = -1;
        if (name.startsWith(q)) score = 0;
        else if (name.includes(q)) score = 1;
        else if (
          (o.area.subtitle ?? "").toLowerCase().includes(q) ||
          o.area.city.toLowerCase().includes(q)
        )
          score = 2;
        if (score >= 0) scored.push({ option: o, score });
      }
      return scored
        .sort((x, y) => x.score - y.score || x.option.label.localeCompare(y.option.label))
        .slice(0, RESULT_CAP)
        .map((s) => ({ type: "area" as const, option: s.option, km: null }));
    };

    if (target === "commute") {
      return q ? search(all) : [];
    }
    if (q) {
      return search(all.filter((o) => !taken.has(o.value) && inCity(o)));
    }
    if (geoRows) {
      return geoRows
        .filter((r) => !taken.has(r.option.value) && inCity(r.option))
        .map((r) => ({ type: "area" as const, option: r.option, km: r.km }));
    }
    if (near) {
      return nearRows(
        near.anchor,
        near.anchor.area.kind === "landmark" ? LANDMARK_RADIUS_KM : STATION_RADIUS_KM,
      );
    }
    if (commute) return nearRows(commute, COMMUTE_RADIUS_KM);
    return [{ type: "locate" }];
  }, [all, hoods, picks, cityLock, query, geoRows, near, commute, target]);

  const header =
    target === "areas" && !query.trim()
      ? geoRows
        ? "Nearest to you"
        : near
          ? near.title
          : commute
            ? `Within ${COMMUTE_RADIUS_KM} km of ${commute.label}`
            : null
      : null;

  const safeActive = Math.min(active, Math.max(rows.length - 1, 0));
  const optionId = (i: number) => `${uid}-opt-${i}`;

  function resetView() {
    setQuery("");
    setActive(0);
    setNear(null);
    setGeoRows(null);
    setMessage(null);
  }

  function addPick(o: AreaOption) {
    if (single) {
      setPicks([o.value]);
    } else if (!full && !picks.includes(o.value)) {
      setPicks((p) => [...p, o.value]);
    }
    setQuery("");
    setActive(0);
    setMessage(null);
  }

  function chooseCommute(o: AreaOption) {
    setCommute(o);
    setTarget("areas");
    resetView();
  }

  function locate() {
    setMessage(null);
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setMessage("Location isn't available on this device. Search for an area instead.");
      return;
    }
    // Browsers only offer location on https (or localhost). Elsewhere — e.g.
    // the dev server opened on a phone via http://192.168… — they refuse
    // without a prompt, which would otherwise read as "permission is off".
    if (!window.isSecureContext) {
      setMessage("Location only works over a secure (https) connection. Search for an area instead.");
      return;
    }
    setGeoBusy(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeoBusy(false);
        const here = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        const ranked = hoods
          .flatMap((o) =>
            o.area.lat === null || o.area.lng === null
              ? []
              : [{ option: o, km: haversineKm(here, { lat: o.area.lat, lng: o.area.lng }) }],
          )
          .sort((a, b) => a.km - b.km);
        if (ranked.length === 0 || ranked[0].km > SERVICE_RADIUS_KM) {
          setGeoRows(null);
          setMessage(
            `We're not in your area yet. Venn is live in ${joinList(cities)}.`,
          );
          return;
        }
        setNear(null);
        setQuery("");
        setGeoRows(ranked.slice(0, 5));
        setActive(0);
      },
      (err) => {
        setGeoBusy(false);
        setMessage(
          err.code === err.PERMISSION_DENIED
            ? "Location permission is off. Allow it in your browser, or search for an area."
            : err.code === err.TIMEOUT
              ? "Finding you took too long. Try again, or search for an area."
              : "We couldn't find your location. Search for an area instead.",
        );
      },
      { timeout: 10_000, maximumAge: 60_000 },
    );
  }

  function activate(row: Row) {
    if (row.type === "locate") {
      locate();
      return;
    }
    const o = row.option;
    if (target === "commute") {
      chooseCommute(o);
      return;
    }
    if (o.area.kind === "neighbourhood") {
      if (!single && full) return;
      addPick(o);
      return;
    }
    // Station / landmark: a search helper, never an answer.
    setGeoRows(null);
    setMessage(null);
    setQuery("");
    setActive(0);
    setNear({ title: `Near ${o.label}`, anchor: o });
    inputRef.current?.focus();
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (rows.length) setActive((safeActive + 1) % rows.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (rows.length) setActive((safeActive - 1 + rows.length) % rows.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const row = rows[safeActive];
      if (row) activate(row);
    } else if (e.key === "Escape" && query) {
      setQuery("");
    }
  }

  const done = picks.length;
  const hint = full
    ? `That's ${max} — remove one to add another.`
    : cityLock && target === "areas"
      ? `Showing areas in ${cityLock}`
      : null;

  return (
    <div
      className={cn(
        "flex w-full flex-col gap-3",
        !bare && "rounded-t-sheet bg-paper p-4 shadow-lift",
      )}
    >
      <div className="flex flex-wrap items-center gap-2" aria-label="Selected areas" role="group">
        {picks.map((slug) => {
          const label = byValue.get(slug)?.label ?? slug;
          return (
            <span
              key={slug}
              className="inline-flex items-center gap-1.5 rounded-pill bg-[#EBEFFF] py-1.5 pr-1.5 pl-3 text-sm font-semibold text-[#2443CC]"
            >
              {label}
              <button
                type="button"
                aria-label={`Remove ${label}`}
                disabled={disabled}
                onClick={() => setPicks((p) => p.filter((s) => s !== slug))}
                className="relative flex size-7 items-center justify-center rounded-full text-[#2443CC] before:absolute before:-inset-2 focus-visible:outline-2 focus-visible:outline-blue"
              >
                <Icon d="M6 6l12 12M18 6L6 18" size={14} sw={2.4} />
              </button>
            </span>
          );
        })}
        {!single && (
          <span className="px-1 font-mono text-[11px] tracking-[0.08em] text-slate">
            {picks.length} / {max}
          </span>
        )}
      </div>

      <div className="overflow-hidden rounded-[18px] border-2 border-blue bg-white">
        <div className="flex items-center gap-2.5 pr-3 pl-3.5">
          <Icon d="M20 20l-4-4" size={18} color="text-slate">
            <circle cx="11" cy="11" r="7" />
          </Icon>
          <label htmlFor={inputId} className="sr-only">
            {target === "commute"
              ? "Search for where you commute to"
              : "Search area, station or landmark"}
          </label>
          <input
            ref={inputRef}
            id={inputId}
            role="combobox"
            aria-expanded={rows.length > 0}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={rows.length ? optionId(safeActive) : undefined}
            autoComplete="off"
            value={query}
            disabled={disabled}
            placeholder="Area, station or landmark"
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
              setGeoRows(null);
              setMessage(null);
            }}
            onKeyDown={onKeyDown}
            className="min-h-12 min-w-0 flex-1 border-0 bg-transparent py-3 text-ink outline-none placeholder:text-slate"
          />
          {query && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => {
                setQuery("");
                inputRef.current?.focus();
              }}
              className="relative flex size-8 items-center justify-center rounded-full bg-canvas text-slate before:absolute before:-inset-1.5"
            >
              <Icon d="M6 6l12 12M18 6L6 18" size={12} sw={2.6} />
            </button>
          )}
        </div>

        <div role="status" aria-live="polite" className="empty:hidden">
          {geoBusy && (
            <p className="border-t border-mist px-3.5 py-3 text-[13.5px] text-slate">
              Finding your location…
            </p>
          )}
          {message && (
            <p className="border-t border-mist px-3.5 py-3 text-[13.5px] text-friction">
              {message}
            </p>
          )}
        </div>

        {(header || (near && target === "areas")) && (
          <div className="flex items-center justify-between gap-2 border-t border-mist bg-canvas px-3.5 py-1.5">
            <span className="font-mono text-[11px] tracking-[0.08em] text-slate uppercase">
              {header}
            </span>
            {(near || geoRows) && (
              <button
                type="button"
                onClick={resetView}
                className="min-h-9 text-[13px] font-semibold text-blue"
              >
                Back to search
              </button>
            )}
          </div>
        )}

        <div
          id={listId}
          role="listbox"
          aria-label="Suggestions"
          className={cn("border-t border-mist", rows.length === 0 && "hidden")}
        >
          {rows.map((row, i) => (
            <div
              key={row.type === "locate" ? "locate" : row.option.value}
              id={optionId(i)}
              role="option"
              aria-selected={i === safeActive}
              aria-disabled={row.type === "area" && target === "areas" && row.option.area.kind === "neighbourhood" && !single && full ? true : undefined}
              onMouseDown={(e) => e.preventDefault()}
              onMouseEnter={() => setActive(i)}
              onClick={() => activate(row)}
              className={cn(
                "flex min-h-11 w-full cursor-pointer items-center gap-3 border-b border-canvas px-3.5 py-2.5 text-left last:border-b-0",
                "motion-reduce:transition-none",
                i === safeActive ? "bg-[#F6F8FF]" : "bg-white",
                row.type === "locate" ? "font-semibold text-blue" : "text-ink",
                row.type === "area" &&
                  target === "areas" &&
                  row.option.area.kind === "neighbourhood" &&
                  !single &&
                  full &&
                  "cursor-not-allowed opacity-50",
              )}
            >
              {row.type === "locate" ? (
                <>
                  <Icon d="M12 2v3M12 19v3M2 12h3M19 12h3" size={18}>
                    <circle cx="12" cy="12" r="3" />
                    <circle cx="12" cy="12" r="8" />
                  </Icon>
                  Use my current location
                </>
              ) : (
                <AreaRow row={row} query={query.trim()} />
              )}
            </div>
          ))}
        </div>

        {target === "commute" && query.trim() && rows.length === 0 && (
          <p className="border-t border-mist px-3.5 py-3 text-[13.5px] text-slate">
            Nothing matches. Try a station or landmark.
          </p>
        )}
        {target === "areas" && query.trim() && rows.length === 0 && (
          <p className="border-t border-mist px-3.5 py-3 text-[13.5px] text-slate">
            No areas match
            {cityLock ? ` in ${cityLock}` : ""}.
          </p>
        )}
      </div>

      {hint && (
        <p aria-live="polite" className="-mt-1 px-1 text-[13px] text-slate">
          {hint}
        </p>
      )}

      {showCommute && (
        <CommuteRow
          commute={commute}
          searching={target === "commute"}
          disabled={disabled}
          onAdd={() => {
            setTarget("commute");
            resetView();
            inputRef.current?.focus();
          }}
          onCancel={() => {
            setTarget("areas");
            resetView();
          }}
          onRemove={() => {
            setCommute(null);
            resetView();
          }}
        />
      )}

      <Button
        block
        disabled={disabled || done === 0}
        onClick={() => onAnswer({ areas: picks })}
        className="min-h-[52px]"
      >
        {single
          ? done === 0
            ? "Pick an area"
            : doneLabel
          : done === 0
            ? "Pick an area"
            : `Done · ${done} ${done === 1 ? "area" : "areas"}`}
      </Button>
    </div>
  );
}

function AreaRow({
  row,
  query,
}: {
  row: Extract<Row, { type: "area" }>;
  query: string;
}) {
  const { option: o, km } = row;
  const kind = o.area.kind;
  let sub: string;
  if (kind === "station") sub = `Station · shows areas within ${STATION_RADIUS_KM} km`;
  else if (kind === "landmark")
    sub = `Landmark · shows areas within ${LANDMARK_RADIUS_KM} km`;
  else {
    const parts: string[] = [];
    if (o.area.subtitle) parts.push(o.area.subtitle);
    if (km !== null) parts.push(`${km < 10 ? km.toFixed(1) : Math.round(km)} km away`);
    if (o.area.looking !== null) parts.push(`${o.area.looking} people looking here`);
    sub = parts.join(" · ");
  }

  return (
    <>
      {kind === "station" ? (
        <Icon d="M8 21l2-4M16 21l-2-4M6 11h12" size={18} color="text-slate">
          <rect x="6" y="3" width="12" height="14" rx="3" />
        </Icon>
      ) : kind === "landmark" ? (
        <Icon d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" size={18} color="text-slate">
          <rect x="3" y="7" width="18" height="13" rx="2" />
        </Icon>
      ) : (
        <Icon d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" size={18} color="text-slate">
          <circle cx="12" cy="9.5" r="2.5" />
        </Icon>
      )}
      <span className="min-w-0 flex-1">
        <span className="block">{highlight(o.label, query)}</span>
        {sub && <span className="block text-[12.5px] text-slate">{sub}</span>}
      </span>
    </>
  );
}

function CommuteRow({
  commute,
  searching,
  disabled,
  onAdd,
  onCancel,
  onRemove,
}: {
  commute: AreaOption | null;
  searching: boolean;
  disabled?: boolean;
  onAdd: () => void;
  onCancel: () => void;
  onRemove: () => void;
}) {
  const pill =
    "min-h-11 rounded-pill bg-canvas px-3.5 text-[13.5px] font-semibold text-ink transition-opacity active:opacity-85 disabled:opacity-50";
  return (
    <div className="flex items-center gap-2.5 rounded-field border border-dashed border-[#C9CDD8] bg-white py-1.5 pr-1.5 pl-3.5">
      <Icon d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" size={18} color="text-slate">
        <rect x="3" y="7" width="18" height="13" rx="2" />
      </Icon>
      <span className="min-w-0 flex-1 text-sm text-slate">
        {searching ? (
          "Search where you commute to"
        ) : commute ? (
          <>
            Commute: <strong className="font-semibold text-ink">{commute.label}</strong>
          </>
        ) : (
          <>
            Commute to office / college <span className="text-[#8A90A0]">(optional)</span>
          </>
        )}
      </span>
      {searching ? (
        <button type="button" className={pill} onClick={onCancel}>
          Cancel
        </button>
      ) : commute ? (
        <>
          <button type="button" className={pill} disabled={disabled} onClick={onAdd}>
            Change
          </button>
          <button
            type="button"
            className={pill}
            disabled={disabled}
            aria-label={`Remove commute ${commute.label}`}
            onClick={onRemove}
          >
            Remove
          </button>
        </>
      ) : (
        <button type="button" className={pill} disabled={disabled} onClick={onAdd}>
          Add
        </button>
      )}
    </div>
  );
}

function highlight(label: string, query: string): ReactNode {
  if (!query) return label;
  const i = label.toLowerCase().indexOf(query.toLowerCase());
  if (i < 0) return label;
  return (
    <>
      {label.slice(0, i)}
      <strong className="font-bold">{label.slice(i, i + query.length)}</strong>
      {label.slice(i + query.length)}
    </>
  );
}

function joinList(items: string[]): string {
  if (items.length <= 1) return items[0] ?? "a few cities";
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

function Icon({
  d,
  size,
  sw = 2,
  color,
  children,
}: {
  d: string;
  size: number;
  sw?: number;
  color?: string;
  children?: ReactNode;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={sw}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn("shrink-0", color)}
    >
      <path d={d} />
      {children}
    </svg>
  );
}
