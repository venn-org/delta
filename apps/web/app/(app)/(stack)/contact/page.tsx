import { SubpageHeader } from "@/components/SubpageHeader";
import { INSTAGRAM_HANDLE, INSTAGRAM_URL, SUPPORT_EMAIL } from "@venn/shared";

/**
 * /contact — How to reach Venn. Public: no sign-in needed.
 * Email and Instagram come from lib/site.ts so they stay in one place.
 */
export default function ContactPage() {
  return (
    <div className="relative min-h-full bg-canvas">
      <SubpageHeader
        backHref="/profile"
        backLabel="Back to profile"
        title="Contact us"
        subtitle="Questions, feedback or something not working? We read everything."
      />

      <div className="flex flex-col gap-3 px-gutter pt-2 pb-8">
        <div className="rounded-card bg-white px-4 shadow-card">
          <a
            href={`mailto:${SUPPORT_EMAIL}`}
            className="flex min-h-[52px] items-center justify-between gap-3 border-t border-mist/60 py-3.5 first:border-t-0"
          >
            <span className="text-[15px] text-ink">Email</span>
            <span className="min-w-0 truncate text-[14px] text-slate">{SUPPORT_EMAIL}</span>
          </a>
          <a
            href={INSTAGRAM_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-[52px] items-center justify-between gap-3 border-t border-mist/60 py-3.5 first:border-t-0"
          >
            <span className="text-[15px] text-ink">Instagram</span>
            <span className="min-w-0 truncate text-[14px] text-slate">@{INSTAGRAM_HANDLE}</span>
          </a>
        </div>
      </div>
    </div>
  );
}
