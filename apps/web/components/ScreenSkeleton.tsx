/**
 * Placeholder for a screen whose data is still on its way.
 *
 * Used by the `loading.tsx` of the (tabs) and (stack) groups. Those screens
 * read the session, so they cannot be prerendered — without a fallback, a tap
 * on a tab or a match card left the old screen frozen until the server had
 * finished. This is static, so Next includes it in the prefetched shell and
 * shows it the moment a link is tapped.
 *
 * Deliberately generic: a header and a few cards. It only has to say "this is
 * loading" in the app's own shapes, not predict the exact layout.
 */
export function ScreenSkeleton({ cards = 3 }: { cards?: number }) {
  return (
    <div
      role="status"
      aria-label="Loading"
      className="flex animate-pulse flex-col gap-3.5 px-gutter py-5"
    >
      <span className="h-5 w-24 rounded-[6px] bg-mist" />
      <span className="mt-2 h-8 w-3/4 rounded-[8px] bg-mist" />
      <span className="h-4 w-2/3 rounded-[6px] bg-mist" />

      {Array.from({ length: cards }, (_, i) => (
        <div key={i} className="flex flex-col gap-3 rounded-card bg-paper p-4 shadow-card">
          <div className="flex items-center gap-3">
            <span className="h-11 w-11 flex-none rounded-full bg-mist" />
            <div className="flex flex-1 flex-col gap-1.5">
              <span className="h-4 w-[90px] rounded-[6px] bg-mist" />
              <span className="h-3 w-[130px] rounded-[6px] bg-canvas" />
            </div>
          </div>
          <span className="h-3 w-full rounded-[6px] bg-canvas" />
        </div>
      ))}
    </div>
  );
}
