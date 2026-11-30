import { utf8 } from "@ideatrail/crypto/bytes";
import { describe, expect, it } from "vitest";
import { commit, toHex } from "./commit";
import { checkProof, folderFiles } from "./verify-page";

const nonce = new Uint8Array(32).fill(7);
const text = utf8("안녕하세요");
const never = { blockAt: async () => { throw new Error("must not be asked"); } };

async function bundleFor(content: Uint8Array): Promise<string> {
  return JSON.stringify({ v: 1, commitment: toHex(await commit(nonce, content)), nonce: toHex(nonce), manifest: false, ots_complete: null });
}

describe("/verify 화면 계산", () => {
  it("폴더를 고르면 맨 위 폴더 이름을 뺀 경로로 묶어요", async () => {
    const f = (name: string, rel: string) => Object.assign(new File([name], name), { webkitRelativePath: rel });
    const got = await folderFiles([f("a.md", "기획/a.md"), f("b.md", "기획/docs/b.md")]);
    expect(got.map((x) => x.path)).toEqual(["a.md", "docs/b.md"]);
    expect(new TextDecoder().decode(got[1].content)).toBe("b.md");
  });

  it("원본이 맞고 영수증이 아직 없으면: 아직 확정을 확인하지 못했어요 (탐색기에 묻지 않음)", async () => {
    const r = await checkProof(await bundleFor(text), text, { a: never, b: never });
    expect(r.verdict).toBe("pending");
    expect(r.title).toBe("아직 확정을 확인하지 못했어요");
  });

  it("한 글자만 달라도: 기록된 것과 달라요", async () => {
    const r = await checkProof(await bundleFor(text), utf8("안녕하세요!"), { a: never, b: never });
    expect(r.verdict).toBe("mismatch");
  });

  it("JSON이 아니면 증명 파일이 맞지 않다고 해요", async () => {
    const r = await checkProof("not json", text, { a: never, b: never });
    expect(r.verdict).toBe("bad");
    expect(r.body).toContain(".json");
  });

  it("GitHub 묶음(씨앗 잠김)이면 내보내기 안내", async () => {
    const sealed = JSON.stringify({ v: 1, commitment: "ab".repeat(32), nonce_sealed: "xyz" });
    expect((await checkProof(sealed, text, { a: never, b: never })).verdict).toBe("locked");
  });
});

describe("/verify 크기 상한 (보안 검토 MEDIUM)", () => {
  it("기록 한 건의 상한(100MB)보다 크면 읽기 전에 멈춰요", async () => {
    const { MAX_ORIGINAL_BYTES, tooLarge } = await import("./verify-page");
    expect(MAX_ORIGINAL_BYTES).toBe(100 * 1024 * 1024);
    expect(tooLarge([{ size: MAX_ORIGINAL_BYTES }])).toBe(false);
    expect(tooLarge([{ size: MAX_ORIGINAL_BYTES }, { size: 1 }])).toBe(true);
  });
});
