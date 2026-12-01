import "../global.css";

import { useFonts } from "expo-font";
import { ErrorBoundary, Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";

import { initSentry, wrapRoot } from "@/lib/sentry";
import { registerAuthRefresh } from "@/lib/supabase";
import { fonts } from "@/theme/fonts";

export { ErrorBoundary };

initSentry();
// Hold the splash until the fonts are in, so text never flashes in the
// system font.
SplashScreen.preventAutoHideAsync();

function RootLayout() {
  const [loaded, error] = useFonts(fonts);

  useEffect(() => registerAuthRefresh(), []);

  useEffect(() => {
    if (error) throw error;
  }, [error]);

  useEffect(() => {
    if (loaded) SplashScreen.hideAsync();
  }, [loaded]);

  if (!loaded) return null;

  return <Stack screenOptions={{ headerShown: false }} />;
}

export default wrapRoot(RootLayout);
