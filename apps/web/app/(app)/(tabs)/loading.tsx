import { ScreenSkeleton } from "@/components/ScreenSkeleton";

/**
 * Shown while a tab's data streams in. It renders inside the (tabs) layout,
 * so the TabBar stays put and the tap is answered at once.
 */
export default function TabsLoading() {
  return <ScreenSkeleton />;
}
