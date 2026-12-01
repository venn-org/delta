import path from "node:path";
import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";

const nextConfig: NextConfig = {
  transpilePackages: ["@venn/shared"],
  cacheComponents: true,
  partialPrefetching: true,

  turbopack: {
    // Pins the root to the monorepo root (two levels up), not this app. pnpm
    // hoists workspace packages (packages/*) outside apps/web, and Turbopack
    // can only resolve files inside its root. Also stops it walking further up
    // and picking up a stray lockfile outside the repo.
    root: path.join(__dirname, "../.."),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },

  /**
   * Response headers, applied to every route.
   *
   * Deliberately NOT here: HSTS. Vercel already redirects HTTP to HTTPS, and
   * a max-age sent before the custom domain is settled commits every browser
   * that saw it. Worth adding once app.vennflat.site is final.
   *
   * Indexing is refused in app/robots.ts, not here, so one file answers
   * "are we public yet?".
   */
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          // Nothing in the app is meant to be framed, and a sign-in form in
          // somebody else's iframe is a clickjacking target.
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          // Send the origin to other sites, never the path. A match detail URL
          // carries another user's id in it.
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          // Location is allowed for our own pages only: the onboarding
          // location picker offers "Use my current location". With
          // `geolocation=()` the browser rejects the request as
          // PERMISSION_DENIED without ever showing the prompt. No route uses
          // the camera or microphone yet; verification selfies (phase 6) will
          // need camera, so this gets revisited then.
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(self)",
          },
        ],
      },
    ];
  },
};

export default withSentryConfig(nextConfig, {
  org: "vennflat",
  project: "venn-delta",
  // Source map upload needs this at build time. Set it in Vercel, never commit it.
  authToken: process.env.SENTRY_AUTH_TOKEN,
  widenClientFileUpload: true,
  // Only print source map upload logs in CI.
  silent: !process.env.CI,
});
