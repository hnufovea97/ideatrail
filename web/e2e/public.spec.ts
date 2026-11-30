// M7 public pages: /, /demo, /how, /verify — no sign-in, CSP clean, never the Ideatrail API (7.1–7.4).
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { toB64u } from "@ideatrail/crypto/bytes";
import { serializeTimestamp } from "@ideatrail/crypto/ots";
import { fromHex } from "../src/lib/commit";
import { API, expectClean, watch } from "./helpers/guards";
import { routeExplorers } from "./helpers/home";

const PAGES = ["/", "/demo", "/how", "/verify"] as const;
const vectors = JSON.parse(readFileSync(new URL("../../spec/vectors/commitment.json", import.meta.url), "utf8")) as { vectors: { name: string; nonce_hex: string; content_hex: string; commitment_hex: string }[] };
const hello = vectors.vectors.find((v) => v.name === "hello")!;
const HEIGHT = 975_755;

const noApi = (w: { requests: { url: string }[] }) => expect(w.requests.filter((r) => r.url.startsWith(API))).toEqual([]);

test("공개 페이지 네 개: 제목·검색 정보·CSP, 서비스 서버 호출 0", async ({ page }) => {
  const w = await watch(page);
  for (const path of PAGES) {
    await page.goto(path);
    await expect(page.locator("h1")).toBeVisible();
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", new RegExp(`${path === "/" ? "/$" : `${path}/$`}`));
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", /Ideatrail/);
    await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
    const csp = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute("content");
    expect(csp).toContain(path === "/verify" ? "https://blockstream.info https://mempool.space;" : "connect-src 'self' http://localhost:8787;");
    expect(csp).not.toContain("api.github.com");
    await expectClean(page, w);
  }
  noApi(w);
});

test("robots·sitemap·llms.txt", async ({ request }) => {
  expect(await (await request.get("/robots.txt")).text()).toContain("Disallow: /home");
  expect(await (await request.get("/sitemap.xml")).text()).toContain("/verify/</loc>");
  expect(await (await request.get("/llms.txt")).text()).toMatch(/^# Ideatrail/);
});

test("/ : 이 기기로 열기 · 예시 보기 · 증명 확인만 · 설치 명령 복사", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  await expect(page.getByRole("link", { name: "이 기기로 열기" })).toHaveAttribute("href", "/home");
  await expect(page.getByRole("link", { name: "예시 보기" })).toHaveAttribute("href", "/demo/");
  await expect(page.getByRole("link", { name: /증명 확인만 할래요/ })).toHaveAttribute("href", "/verify/");
  await page.getByRole("button", { name: "복사" }).nth(1).click();
  await expect(page.getByRole("status")).toHaveText("복사했어요");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("/plugin install ideatrail@ideatrail");
});

test("/demo: 로그인 없이 아이디어를 열고 원문까지 봐요, 지문 표는 네 줄", async ({ page }) => {
  const w = await watch(page);
  await page.goto("/demo");
  await expect(page.getByText("예시 데이터예요")).toBeVisible();
  await page.getByRole("checkbox").uncheck(); // ADR-0018: opens on the server view; switch to what the device sees
  await page.getByText("가계부 앱").first().click();
  await expect(page.getByText("첫 화면 완성").first()).toBeVisible();
  await expect(page.locator(".fp-table tbody tr")).toHaveCount(4);
  await expect(page.locator(".fp-table td.fp[data-full]").first()).toHaveText(/^[0-9a-f]{12}…$/);
  await expectClean(page, w);
  noApi(w);
});

async function pick(page: Page, bundle: object, content: Buffer) {
  await page.locator("#bundle").setInputFiles({ name: "rec-증명.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(bundle)) });
  await page.locator("#content-file").setInputFiles({ name: "hello.txt", mimeType: "text/plain", buffer: content });
  await page.getByRole("button", { name: "확인하기" }).click();
}

const base = { v: 1, record_id: "r", hash_alg: "sha256-nonce-v1", commitment: hello.commitment_hex, nonce: hello.nonce_hex, manifest: false, ots_complete: null };
const original = Buffer.from(hello.content_hex, "hex");

test("/verify: 공통 벡터 묶음이 블록까지 맞으면 그날 그대로예요", async ({ page }) => {
  const w = await watch(page);
  await routeExplorers(page, new Map([[HEIGHT, Buffer.from(hello.commitment_hex, "hex").reverse().toString("hex")]]));
  await page.goto("/verify");
  const receipt = toB64u(serializeTimestamp({ msg: fromHex(hello.commitment_hex), attestations: [{ kind: "bitcoin", height: HEIGHT }], ops: [] }));
  await pick(page, { ...base, ots_complete: receipt }, original);
  await expect(page.locator("#verify-result h3")).toHaveText("블록 975,755에 고정돼 있어요");
  await expect(page.locator("#verify-result .seal")).toHaveText("그날 그대로예요");
  await expectClean(page, w);
  noApi(w);
});

test("/verify (오프라인): 다른 원본 · 잠긴 묶음 · 아직 고정 전", async ({ page, context }) => {
  const w = await watch(page);
  await page.goto("/verify");
  await context.setOffline(true);
  await pick(page, base, Buffer.concat([original, Buffer.from("!")]));
  await expect(page.locator("#verify-result h3")).toHaveText("기록된 것과 달라요");
  await pick(page, { v: 1, commitment: hello.commitment_hex, nonce_sealed: "abc" }, original);
  await expect(page.locator("#verify-result h3")).toHaveText("이 증명 파일은 잠겨 있어요");
  await pick(page, base, original);
  await expect(page.locator("#verify-result h3")).toHaveText("아직 확정을 확인하지 못했어요");
  await context.setOffline(false);
  noApi(w);
});
