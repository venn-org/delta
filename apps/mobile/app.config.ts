import type { ExpoConfig } from "expo/config";
import { tokens } from "@venn/shared/tokens";

const config: ExpoConfig = {
  name: "Venn",
  slug: "venn",
  version: "0.1.0",
  orientation: "portrait",
  icon: "./assets/images/icon.png",
  scheme: "venn",
  platforms: ["android", "ios"],
  userInterfaceStyle: "light",
  android: {
    package: "site.vennflat.app",
    adaptiveIcon: {
      foregroundImage: "./assets/images/adaptive-icon.png",
      backgroundColor: tokens.color.canvas,
    },
    predictiveBackGestureEnabled: false,
  },
  plugins: [
    "expo-router",
    "expo-font",
    "expo-secure-store",
    [
      "expo-splash-screen",
      {
        image: "./assets/images/splash-icon.png",
        imageWidth: 160,
        resizeMode: "contain",
        backgroundColor: tokens.color.canvas,
      },
    ],
    [
      "@sentry/react-native/expo",
      {
        organization: "vennflat",
        project: "venn-mobile",
        // The auth token is read from SENTRY_AUTH_TOKEN at build time and is
        // never written into this file.
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
  },
};

export default config;
