// Sentry's Expo config wraps Expo's default (which already watches the
// monorepo root for workspace packages like @venn/shared), then NativeWind
// compiles global.css with the token-fed Tailwind config.
const { getSentryExpoConfig } = require("@sentry/react-native/metro");
const { withNativeWind } = require("nativewind/metro");

const config = getSentryExpoConfig(__dirname);

module.exports = withNativeWind(config, {
  input: "./global.css",
  // The web root font size, so rem-based classes (mt-2, text-base) match web.
  inlineRem: 16,
});
