import { describe, expect, it } from "vitest";
import { PUBLIC_PAGES, absolute, hrefOf, llmsTxt, robotsTxt, sitemapXml } from "./site";

const SITE = "https://example.test";

describe("공개 페이지 목록과 검색 파일", () => {
  it("공개 페이지는 /, /demo, /how, /verify 네 개예요", () => {
    expect(PUBLIC_PAGES.map((p) => p.path)).toEqual(["/", "/demo", "/how", "/verify"]);
    for (const p of PUBLIC_PAGES) {
      expect(p.title.length).toBeGreaterThan(0);
      expect(p.description.length).toBeLessThanOrEqual(160);
    }
  });

  it("절대 주소는 끝 슬래시 하나로 이어요", () => {
    expect(absolute("https://example.test/", "/how")).toBe("https://example.test/how");
    expect(absolute(SITE, "/")).toBe("https://example.test/");
  });

  it("사이트 지도에는 공개 페이지만 있어요", () => {
    const xml = sitemapXml(SITE);
    expect(xml).toContain("<loc>https://example.test/verify/</loc>");
    expect(xml).toContain("<loc>https://example.test/</loc>");
    expect(xml.match(/<loc>/g)).toHaveLength(4);
    expect(xml).not.toContain("/home");
  });

  it("주소는 서버가 넘기는 최종 형태(끝 /)로 적어요 — 넘김(307) 없이 바로 열리게", () => {
    expect(hrefOf("/")).toBe("/");
    expect(hrefOf("/demo")).toBe("/demo/");
  });

  it("robots는 공개 페이지를 열고 앱 화면은 막아요", () => {
    const txt = robotsTxt(SITE);
    for (const app of ["/start", "/connect", "/home", "/v1/"]) expect(txt).toContain(`Disallow: ${app}`);
    expect(txt).toContain("Sitemap: https://example.test/sitemap.xml");
  });

  it("llms.txt는 제목·요약·공개 페이지 링크를 담아요", () => {
    const txt = llmsTxt(SITE);
    expect(txt.startsWith("# Ideatrail\n")).toBe(true);
    expect(txt).toContain("> ");
    for (const p of PUBLIC_PAGES) expect(txt).toContain(`(${absolute(SITE, hrefOf(p.path))})`);
  });
});
