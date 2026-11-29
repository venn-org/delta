"use client";

import { useEffect, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * Renders its children hidden until the element with `targetId` has been
 * scrolled up into the top half of the screen — or past it — and keeps them
 * shown from then on.
 *
 * Used for the unlock bar on /matches: it should arrive once the user is
 * actually among the locked cards, not the moment the "Locked" divider peeks
 * in under the two free ones (which, on most phones, is on first paint).
 *
 * The observer's root is the nearest scrolling ancestor, not the browser
 * viewport. Inside the desktop PhoneFrame the screen scrolls within the bezel,
 * and measuring "top half" against the whole window would trigger far too
 * early.
 */
export function RevealOnReach({
  targetId,
  className,
  children,
}: {
  targetId: string;
  className?: string;
  children: ReactNode;
}) {
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const target = document.getElementById(targetId);
    if (!target) return;
    const root = scrollParent(target);
    const observer = new IntersectionObserver(
      ([entry]) => {
        const rootTop = entry.rootBounds?.top ?? 0;
        // Above the root counts too: a reload restored below the divider.
        if (entry.isIntersecting || entry.boundingClientRect.bottom < rootTop) {
          setShown(true);
          observer.disconnect();
        }
      },
      // Shrink the root's bottom half away: "intersecting" now means the
      // target is in the upper 50% of the scroll area.
      { root, rootMargin: "0px 0px -50% 0px" },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [targetId]);

  return (
    <div
      className={cn(
        "transition-[opacity,transform] duration-300 ease-[cubic-bezier(.2,.8,.2,1)]",
        shown ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0",
        className,
      )}
      aria-hidden={!shown}
      inert={!shown}
    >
      {children}
    </div>
  );
}

/** Nearest ancestor that scrolls vertically, or null for the viewport. */
function scrollParent(el: HTMLElement): HTMLElement | null {
  for (let node = el.parentElement; node; node = node.parentElement) {
    const { overflowY } = getComputedStyle(node);
    if (overflowY === "auto" || overflowY === "scroll") return node;
  }
  return null;
}
