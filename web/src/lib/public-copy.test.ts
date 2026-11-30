import { describe, expect, it } from "vitest";
import { PUBLIC, verifyLine } from "./public-copy";

const allStrings = (v: unknown): string[] =>
  typeof v === "string" ? [v] : typeof v === "function" ? [String((v as (s: string) => string)("2026-11-29T09:00:00Z"))] : v && typeof v === "object" ? Object.values(v).flatMap(allStrings) : [];

// The one exception (CLAUDE.md rule 8): the folded technical line on /how names the chain.
const { tech, ...howRest } = PUBLIC.how;
const plain = allStrings({ ...PUBLIC, how: howRest });

describe("공개 페이지 문구", () => {
  it("코인·비트코인·점수·등급을 쓰지 않아요 (/how 기술 설명 한 줄만 예외)", () => {
    for (const s of plain) expect(s).not.toMatch(/코인|비트코인|점수|등급/);
    expect(allStrings(tech).filter((s) => /비트코인/.test(s))).toHaveLength(1);
  });

  it("주어는 'Ideatrail'과 '사용자' 둘만 — 우리·저희·당신·'내 '를 쓰지 않아요 (founder G1)", () => {
    for (const s of allStrings(PUBLIC)) {
      expect(s).not.toMatch(/우리|저희|당신/);
      expect(s).not.toMatch(/(^|[\s(])내 /);
    }
  });

  it("기기 이름 대신 '지문·얼굴이나 기기 암호'라고 써요", () => {
    for (const s of allStrings(PUBLIC)) expect(s).not.toMatch(/Touch ID|Face ID|Windows Hello/);
    expect(allStrings(PUBLIC).some((s) => s.includes("지문·얼굴이나 기기 암호"))).toBe(true);
  });

  it("지원 브라우저는 시험을 마친 것만 적어요", () => {
    expect(PUBLIC.home.browsers).toBe("시험을 마친 브라우저: Chrome(갤럭시·Mac), 삼성 인터넷, Safari(Mac), Edge(Windows)");
  });

  it("확인 결과 다섯 가지마다 문구가 있어요", () => {
    for (const v of ["ok", "mismatch", "pending", "locked", "bad"] as const) expect(verifyLine(v, 975755).title.length).toBeGreaterThan(0);
    expect(verifyLine("ok", 975755).title).toContain("975,755");
    expect(verifyLine("locked", null).body).toContain("증명 내보내기");
  });
});
