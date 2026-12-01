import { ScreenSkeleton } from "@/components/ScreenSkeleton";

/** Shown while a pushed screen (match detail, profile sub-pages) loads. */
export default function StackLoading() {
  return <ScreenSkeleton cards={2} />;
}
