import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// DESIGN.md §8 접근성: 글자·바탕 짝은 모두 WCAG AA(4.5:1) 이상이어야 해요.
const css = readFileSync(new URL("./tokens.css", import.meta.url), "utf8");
const DARK = "@media (prefers-color-scheme: dark)";

function colors(selector: string, from: number): Record<string, string> {
  const start = css.indexOf(`${selector} {`, from);
  if (start < 0) throw new Error(`no block: ${selector}`);
  const body = css.slice(start, css.indexOf("}", start));
  return Object.fromEntries([...body.matchAll(/(--[a-z-]+):\s*(#[0-9A-Fa-f]{6})\b/g)].map((m) => [m[1], m[2]]));
}

function own(selector: string, dark: boolean): Record<string, string> {
  const light = colors(selector, 0);
  return dark ? { ...light, ...colors(selector, css.indexOf(DARK)) } : light;
}

// `.proof` sits inside the page, so it inherits every :root token it does not remap.
function tokens(selector: string, dark: boolean): Record<string, string> {
  return selector === ":root" ? own(":root", dark) : { ...own(":root", dark), ...own(selector, dark) };
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function ratio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const SHARED: Array<[string, string]> = [
  ["--text", "--bg"], ["--text-body", "--bg"], ["--text-sub", "--bg"],
  ["--text", "--card"], ["--text-sub", "--card"], ["--text-sub", "--tint"],
  ["--link", "--bg"], ["--link", "--card"], ["--on-primary", "--primary"],
  ["--ok", "--ok-bg"], ["--wait", "--wait-bg"], ["--err", "--err-bg"],
];
const BASE_ONLY: Array<[string, string]> = [
  ["--on-night", "--night"], ["--on-night-sub", "--night"], ["--night-accent", "--night"], ["--on-night", "--night-pill"],
];

const CASES: Array<[string, string, boolean, Array<[string, string]>]> = [
  ["기본(B) 밝게", ":root", false, [...SHARED, ...BASE_ONLY]],
  ["기본(B) 어둡게", ":root", true, [...SHARED, ...BASE_ONLY]],
  ["증명(C) 밝게", ".proof", false, SHARED],
  ["증명(C) 어둡게", ".proof", true, SHARED],
];

describe("디자인 토큰 대비", () => {
  for (const [name, selector, dark, pairs] of CASES) {
    it(`${name}: 글자와 바탕이 4.5:1 이상`, () => {
      const t = tokens(selector, dark);
      for (const [fg, bg] of pairs) {
        expect(t[fg], `${fg} 정의`).toBeDefined();
        expect(t[bg], `${bg} 정의`).toBeDefined();
        expect(ratio(t[fg], t[bg]), `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
      }
    });
  }

  it("증명 모드는 색만이 아니라 모양도 바꿔요", () => {
    const start = css.indexOf(".proof {");
    const proof = css.slice(start, css.indexOf("}", start));
    for (const name of ["--weight-heading", "--radius-card", "--radius-button"]) expect(proof).toContain(name);
  });
});
