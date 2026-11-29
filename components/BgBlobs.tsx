import { cn } from "@/lib/cn";

/**
 * The two drifting blue/violet blurred circles behind every app screen.
 *
 * Drawn as radial gradients (`venn-glow`), not `filter: blur()`: a blur
 * filter is the most reliable way to tank frame rate on mid-range Android,
 * and this sits behind scrolling content (docs/ARCHITECTURE.md §12.3). A
 * gradient gives the same soft disc for the cost of a plain fill. It sits at
 * z-0, under the page's `relative z-10` content, so it never has to be
 * composited over the cards. Verify on a real budget device, not an emulator.
 */
export function BgBlobs({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-0 z-0 overflow-hidden",
        className,
      )}
    >
      <div
        className="venn-blob-a absolute rounded-full venn-glow text-blue opacity-[0.09] will-change-transform"
        style={{ width: 429, height: 429, left: -175, top: -156 }}
      />
      <div
        className="venn-blob-b absolute rounded-full venn-glow text-violet opacity-[0.09] will-change-transform"
        style={{ width: 390, height: 390, right: -160, bottom: -140 }}
      />
    </div>
  );
}
