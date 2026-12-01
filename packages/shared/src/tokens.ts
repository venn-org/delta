/**
 * Design tokens for non-CSS consumers (the Expo app). The web source of truth
 * is the `@theme` block in apps/web/app/globals.css; test/tokens.test.ts fails
 * if the two drift. Radii and spacing are px numbers.
 */
export const tokens = {
  color: {
    blue: "#335cff",
    violet: "#8a5bff",
    indigo: "#3a2fd6",
    ink: "#14161b",
    slate: "#5a6072",
    mist: "#e6e8ee",
    canvas: "#f2f3f7",
    paper: "#fcfcfd",
    match: "#15803d",
    matchBg: "#eaf8ef",
    friction: "#9a4a00",
    frictionBg: "#fff3e6",
    danger: "#e5304f",
  },
  radius: { pill: 50, card: 20, row: 16, field: 14, sheet: 24 },
  spacing: { gutter: 20, gutterOnboarding: 28 },
  ease: [0.2, 0.8, 0.2, 1],
} as const;
