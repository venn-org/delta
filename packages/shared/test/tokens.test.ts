import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { tokens } from "../src/index";

const here = dirname(fileURLToPath(import.meta.url));
const css = readFileSync(resolve(here, "../../../apps/web/app/globals.css"), "utf8");

const themeBlock = /@theme\s*\{([\s\S]*?)\n\}/.exec(css)?.[1] ?? "";
const camel = (s: string) => s.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());

function entries(prefix: string) {
  return [...themeBlock.matchAll(new RegExp(`--${prefix}-([a-z-]+):\s*([^;]+);`, "g"))].map(
    (m) => [camel(m[1]), m[2].trim()] as const,
  );
}

describe("tokens parity with globals.css", () => {
  const colors = entries("color");
  const radii = entries("radius");

  it("finds the theme entries", () => {
    expect(colors.length).toBeGreaterThan(0);
    expect(radii.length).toBeGreaterThan(0);
  });

  it("has no extra token keys beyond CSS", () => {
    expect(Object.keys(tokens.color).sort()).toEqual(colors.map(([k]) => k).sort());
    expect(Object.keys(tokens.radius).sort()).toEqual(radii.map(([k]) => k).sort());
  });

  for (const [key, value] of colors) {
    it(`color ${key}`, () => {
      expect((tokens.color as Record<string, string>)[key]?.toLowerCase()).toBe(value.toLowerCase());
    });
  }
  for (const [key, value] of radii) {
    it(`radius ${key}`, () => {
      expect((tokens.radius as Record<string, number>)[key]).toBe(parseFloat(value));
      expect(value.endsWith("px")).toBe(true);
    });
  }

  it("matches spacing and easing", () => {
    expect(tokens.spacing).toEqual({ gutter: 20, gutterOnboarding: 28 });
    expect(themeBlock).toContain("--spacing-gutter: 20px");
    expect(themeBlock).toContain("--spacing-gutter-onboarding: 28px");
    expect(themeBlock).toContain("--ease-venn: cubic-bezier(0.2, 0.8, 0.2, 1)");
    expect([...tokens.ease]).toEqual([0.2, 0.8, 0.2, 1]);
  });
});
