import { describe, expect, it } from "vitest";
import { commit, fromHex, toHex } from "../commit";
import { demoModel } from "./data";
import { FP_SHOWN, fingerprintRows } from "./fingerprint-table";

describe("/demo 예시 데이터", () => {
  it("아이디어 몇 개와 버전들이 있고, 버전 지문은 실제 원문의 sha256-nonce-v1 값이에요", async () => {
    const m = await demoModel();
    expect(m.ideas.length).toBeGreaterThanOrEqual(2);
    for (const idea of m.ideas) {
      expect(idea.versions.length).toBeGreaterThan(0);
      for (const v of idea.versions) {
        const o = m.originals.get(v.recordId);
        expect(o).toBeDefined();
        expect(toHex(await commit(fromHex(o!.nonceHex), new TextEncoder().encode(o!.text)))).toBe(v.server.commitment);
        expect(v.recordId).toMatch(/^[0-9a-hjkmnp-tv-z]{26}$/);
      }
    }
  });

  it("확정·대기 두 상태가 모두 보여요", async () => {
    const anchors = new Set((await demoModel()).ideas.flatMap((i) => i.versions.map((v) => v.server.anchor)));
    expect(anchors.has("confirmed")).toBe(true);
    expect(anchors.has("pending")).toBe(true);
  });
});

describe("'지문이 뭔가요?' 4줄 표 (UX설계 /demo)", () => {
  it("원문·느낌표·다른 씨앗·씨앗 없는 SHA-256 네 줄, 앞 12자리 + …", async () => {
    const rows = await fingerprintRows();
    expect(rows.map((r) => r.input)).toEqual(["안녕하세요", "안녕하세요!", "안녕하세요", "안녕하세요"]);
    for (const r of rows) expect(r.shown).toMatch(new RegExp(`^[0-9a-f]{${FP_SHOWN}}…$`));
    expect(new Set(rows.map((r) => r.shown)).size).toBe(4); // 모두 다른 값
  });

  it("값은 손으로 적지 않고 실제 함수로 계산해요", async () => {
    const [base, bang, seed, plain] = await fingerprintRows();
    expect(base.full).toBe(toHex(await commit(fromHex(base.nonceHex!), new TextEncoder().encode("안녕하세요"))));
    expect(bang.full).toBe(toHex(await commit(fromHex(base.nonceHex!), new TextEncoder().encode("안녕하세요!"))));
    expect(seed.nonceHex).not.toBe(base.nonceHex);
    const sha = toHex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("안녕하세요"))));
    expect(plain.full).toBe(sha);
    expect(plain.nonceHex).toBeNull();
  });
});

describe("예시 원문 불러오기", () => {
  it("버전 원문을 바로 열고, 앞 버전과 줄 비교를 붙여요", async () => {
    const { demoSource } = await import("../../components/demo/DemoApp");
    const m = await demoModel();
    const [newest, older] = m.ideas[0].versions;
    const s = demoSource(m.originals, newest, older);
    expect(s.kind).toBe("ready");
    if (s.kind === "ready") {
      expect(s.original.kind).toBe("opened");
      expect(s.diff?.lines?.some((l) => l.op !== "same")).toBe(true);
    }
    expect(demoSource(m.originals, { ...newest, recordId: "01jdxm0z0000000000000000z9" }, null).kind).toBe("failed");
  });
});
