// After `astro build`: the public pages (M7) must not show banned words (CLAUDE.md rule 8, founder G1).
// /how may name the chain once, inside its folded technical lines (<details class="tech">).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const BANNED = /비트코인|코인|점수|등급|우리|저희|당신/g;
const TECH = /<details class="tech">[\s\S]*?<\/details>/;
const PAGES: Record<string, string> = { "/": "index.html", "/demo": "demo/index.html", "/how": "how/index.html", "/verify": "verify/index.html" };

export function visibleText(html: string): string {
  return html.replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

/** Banned words found on `path`, in order, each word once. */
export function bannedIn(path: string, html: string): string[] {
  const body = path === "/how" ? html.replace(TECH, " ") : html;
  return [...new Set(visibleText(body).match(BANNED) ?? [])];
}

function main() {
  const dist = fileURLToPath(new URL("../dist/", import.meta.url));
  const found = Object.entries(PAGES).flatMap(([path, file]) => bannedIn(path, readFileSync(join(dist, file), "utf8")).map((w) => `${path}: ${w}`));
  if (found.length > 0) {
    console.error(`금지어가 공개 페이지에 있어요:\n${found.join("\n")}`);
    process.exit(1);
  }
  console.log(`banned-words: ${Object.keys(PAGES).length} public pages clean`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) main();
