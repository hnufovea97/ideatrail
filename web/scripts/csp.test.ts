import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { GITHUB_API as MIRROR_GITHUB_API } from "../src/lib/mirror/github";
import { EXPLORER_ORIGINS as APP_EXPLORERS } from "../src/lib/proof/explorers";
import { connectExtraFor, EXPLORER_ORIGINS, GITHUB_API, headersFile, injectMeta, policyFor } from "./csp";

const hash = (s: string) => `'sha256-${createHash("sha256").update(s, "utf8").digest("base64")}'`;
const html = `<!doctype html><html><head><meta charset="utf-8"><style>astro-island{display:contents}</style>` +
  `<script type="module" src="/_astro/a.js"></script><script>customElements.define("x",class{})</script></head><body></body></html>`;

describe("CSP for built pages", () => {
  it("hashes inline scripts and styles only, and allows exactly the API origin", () => {
    const p = policyFor(html, "http://localhost:8787");
    expect(p).toContain(`script-src 'self' ${hash('customElements.define("x",class{})')}`);
    expect(p).toContain(`style-src 'self' ${hash("astro-island{display:contents}")}`);
    expect(p).toContain("connect-src 'self' http://localhost:8787;");
    expect(p).toContain("default-src 'none'");
    expect(p).not.toContain("unsafe-inline");
  });
  it("puts the meta tag right after <meta charset>, before any script", () => {
    const out = injectMeta(html, "default-src 'none'");
    expect(out.indexOf('http-equiv="Content-Security-Policy"')).toBeLessThan(out.indexOf("<script"));
    expect(out.indexOf('<meta charset="utf-8">')).toBeLessThan(out.indexOf("Content-Security-Policy"));
  });
  it("refuses a page without <meta charset> (the policy could land after a script)", () => {
    expect(() => injectMeta("<html><head><script>1</script></head></html>", "x")).toThrow("no_meta_charset");
  });
  it("deploy headers: no framing, own browsing group, passkeys only for this origin, signup pages never cached", () => {
    const h = headersFile("default-src 'none';");
    const block = (path: string) => h.split("\n\n").find((b) => b.split("\n")[0] === path) ?? "";
    const all = block("/*");
    expect(all).toContain("  Content-Security-Policy: default-src 'none'; frame-ancestors 'none';");
    expect(all).toContain("  X-Frame-Options: DENY");
    expect(all).toContain("  Cross-Origin-Opener-Policy: same-origin");
    expect(all).toContain("  Permissions-Policy: publickey-credentials-create=(self), publickey-credentials-get=(self)");
    expect(all).toContain("  X-Content-Type-Options: nosniff");
    expect(all).toContain("  Referrer-Policy: no-referrer");
    for (const p of ["/start", "/start/", "/connect", "/connect/", "/home", "/home/"]) expect(block(p)).toContain("  Cache-Control: no-store");
    expect(all).not.toContain("Cache-Control");
  });

  it("GitHub and the two block explorers are reachable from /home only, the same origins the app code uses", () => {
    expect(GITHUB_API).toBe(MIRROR_GITHUB_API);
    expect(EXPLORER_ORIGINS).toEqual(APP_EXPLORERS);
    for (const route of ["/home", "/home/"]) expect(connectExtraFor(route)).toEqual([GITHUB_API, "https://blockstream.info", "https://mempool.space"]);
    for (const route of ["/start", "/connect", "/", "/how", "/demo"]) expect(connectExtraFor(route)).toEqual([]);
    expect(policyFor(html, "http://localhost:8787", connectExtraFor("/home"))).toContain(
      "connect-src 'self' http://localhost:8787 https://api.github.com https://blockstream.info https://mempool.space;");
  });
  it("/verify reaches the two block explorers only — never GitHub (7.3, spec §3.1.10)", () => {
    for (const route of ["/verify", "/verify/"]) expect(connectExtraFor(route)).toEqual(["https://blockstream.info", "https://mempool.space"]);
    const h = headersFile("connect-src 'self';", "connect-src 'self' https://api.github.com;", "connect-src 'self' https://blockstream.info;");
    const block = (path: string) => h.split("\n\n").find((b) => b.split("\n")[0] === path) ?? "";
    for (const p of ["/verify", "/verify/"]) {
      expect(block(p)).toContain("  ! Content-Security-Policy");
      expect(block(p)).toContain("  Content-Security-Policy: connect-src 'self' https://blockstream.info; frame-ancestors 'none';");
      expect(block(p)).not.toContain("api.github.com");
    }
  });
  it("deploy headers: every path without GitHub; /home replaces the policy with its own that allows it", () => {
    const h = headersFile("connect-src 'self';", "connect-src 'self' https://api.github.com;");
    const block = (path: string) => h.split("\n\n").find((b) => b.split("\n")[0] === path) ?? "";
    expect(block("/*")).not.toContain("api.github.com");
    for (const p of ["/home", "/home/"]) {
      expect(block(p)).toContain("  ! Content-Security-Policy");
      expect(block(p)).toContain("  Content-Security-Policy: connect-src 'self' https://api.github.com; frame-ancestors 'none';");
      expect(block(p)).toContain("  Cache-Control: no-store");
    }
    expect(block("/start")).not.toContain("Content-Security-Policy");
  });
});
