// NativeWind's Tailwind config. Every value comes from `tokens` in
// @venn/shared (packages/shared/src/tokens.ts), so class names and values
// match the web app's `@theme`: bg-canvas, text-ink, rounded-card, px-gutter.
// Do not add raw hex values here; add them to tokens.ts.
const path = require("node:path");
const { tokens } = require("@venn/shared/tokens");

/** matchBg -> match-bg, to match the web's --color-match-bg. */
const kebab = (key) => key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
const px = (record) =>
  Object.fromEntries(Object.entries(record).map(([k, v]) => [kebab(k), `${v}px`]));

/** @type {import('tailwindcss').Config} */
module.exports = {
  // Absolute, with forward slashes: Windows backslashes break the globs, and
  // `relative` would resolve against the root shim, not this file.
  content: ["../app/**/*.{ts,tsx}", "../components/**/*.{ts,tsx}"].map((glob) =>
    path.resolve(__dirname, glob).split(path.sep).join("/"),
  ),
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: Object.fromEntries(Object.entries(tokens.color).map(([k, v]) => [kebab(k), v])),
      borderRadius: px(tokens.radius),
      spacing: px(tokens.spacing),
      // Android picks a font by file, not by fontWeight, so each weight the
      // web loads is its own family. Names are the ones theme/fonts.ts loads.
      fontFamily: {
        display: ["SpaceGrotesk_600SemiBold"],
        "display-bold": ["SpaceGrotesk_700Bold"],
        ui: ["HankenGrotesk_400Regular"],
        "ui-medium": ["HankenGrotesk_500Medium"],
        "ui-semibold": ["HankenGrotesk_600SemiBold"],
        "ui-bold": ["HankenGrotesk_700Bold"],
        mono: ["SpaceMono_400Regular"],
        "mono-bold": ["SpaceMono_700Bold"],
      },
    },
  },
  plugins: [],
};
