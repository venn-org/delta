import "server-only";
import { readFileSync } from "node:fs";
import path from "node:path";
import { marked } from "marked";
import { INSTAGRAM_HANDLE, INSTAGRAM_URL, SUPPORT_EMAIL } from "@venn/shared";

export type LegalSlug = "terms" | "privacy";

export type LegalDoc = {
  title: string;
  subtitle: string;
  sections: { title: string; html: string }[];
};

const TOKENS: Record<string, string> = {
  SUPPORT_EMAIL,
  INSTAGRAM_HANDLE,
  INSTAGRAM_URL,
};

/**
 * Reads content/legal/<slug>.md. Called from statically rendered pages, so
 * the read happens at build time and the result ships as prerendered HTML —
 * the .md files never need to be in the serverless bundle.
 */
export function getLegalDoc(slug: LegalSlug): LegalDoc {
  const file = path.join(process.cwd(), "content", "legal", `${slug}.md`);
  let raw = readFileSync(file, "utf8").replace(/\r\n/g, "\n");
  raw = raw.replace(/<!--[\s\S]*?-->/g, "").trimStart();
  raw = raw.replace(/\{\{(\w+)\}\}/g, (m, k: string) => TOKENS[k] ?? m);

  const meta: Record<string, string> = {};
  const fm = raw.match(/^---\n([\s\S]*?)\n---\n?/);
  if (fm) {
    for (const line of fm[1].split("\n")) {
      const i = line.indexOf(":");
      if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim();
    }
    raw = raw.slice(fm[0].length);
  }

  const sections = raw
    .split(/^## /m)
    .slice(1)
    .map((chunk) => {
      const nl = chunk.indexOf("\n");
      const title = (nl === -1 ? chunk : chunk.slice(0, nl)).trim();
      const body = nl === -1 ? "" : chunk.slice(nl + 1);
      return { title, html: marked.parse(body.trim(), { async: false }) };
    });

  const subtitle =
    meta.subtitle ??
    [meta.status, meta.updated && `last updated ${meta.updated}`]
      .filter(Boolean)
      .join(" · ");

  return { title: meta.title ?? slug, subtitle, sections };
}
