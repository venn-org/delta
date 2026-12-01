import Link from "next/link";
import { dismissProfileNudgeAction } from "@/app/(app)/(tabs)/matches/actions";

function listFields(fields: string[]): string {
  if (fields.length <= 1) return fields[0] ?? "";
  return `${fields.slice(0, -1).join(", ")} and ${fields[fields.length - 1]}`;
}

/**
 * Dismissible nudge at the top of /matches while profile fields a match sees
 * are still empty. The caller decides whether to render it (missing fields and
 * not dismissed); dismissal is a plain form posting a server action, so it
 * works without client JS.
 */
export function CompleteProfileNudge({ missing }: { missing: string[] }) {
  return (
    <section
      aria-label="Finish your profile"
      className="venn-rise relative rounded-card bg-white p-4 pr-12 shadow-card"
    >
      <form action={dismissProfileNudgeAction} className="absolute top-2 right-2">
        <button
          type="submit"
          aria-label="Dismiss"
          className="flex h-9 w-9 items-center justify-center rounded-full text-[20px] leading-none text-slate transition-colors hover:bg-canvas"
        >
          <span aria-hidden="true">×</span>
        </button>
      </form>

      <p className="font-mono text-[11px] tracking-[0.12em] text-indigo uppercase">
        {"// Finish your profile"}
      </p>
      <h2 className="mt-1.5 font-display text-[17px] leading-tight font-bold tracking-[-0.02em] text-ink">
        Complete your profile for better match chances
      </h2>
      <p className="mt-1 text-[14px] leading-relaxed text-slate">
        Add your {listFields(missing)} so matches know who you are.
      </p>
      <Link
        href="/profile/edit"
        className="mt-3 inline-flex min-h-10 items-center rounded-full bg-blue px-4 text-[14px] font-semibold text-white no-underline"
      >
        Complete profile
      </Link>
    </section>
  );
}
