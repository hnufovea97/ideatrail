import { describe, expect, it } from "vitest";
import { bannedIn, visibleText } from "./banned-words";

describe("공개 페이지 금지어 검사 (7.2)", () => {
  it("보이는 글자만 봐요 (스크립트·스타일·태그 속성 제외)", () => {
    expect(visibleText('<p class="x">안녕<script>const 코인=1</script><style>.점수{}</style></p>')).toBe("안녕");
  });

  it("코인·점수·우리 같은 말을 찾아내요", () => {
    expect(bannedIn("/", "<p>점수를 올려요</p>")).toEqual(["점수"]);
    expect(bannedIn("/demo", "<p>우리 서버</p>")).toEqual(["우리"]);
    expect(bannedIn("/", "<p>괜찮아요</p>")).toEqual([]);
  });

  it("/how는 접힌 기술 설명 안의 한 줄만 블록체인 이름을 허용해요", () => {
    const how = '<p>보통 글</p><details class="tech"><summary>기술 설명</summary><p>비트코인 블록체인에 고정해요. 코인을 사거나 팔지 않아요.</p></details>';
    expect(bannedIn("/how", how)).toEqual([]);
    expect(bannedIn("/how", "<p>비트코인</p>" + how)).toEqual(["비트코인"]);
    expect(bannedIn("/", how)).toEqual(["비트코인", "코인"]);
  });
});

describe("속성 글자도 봐요 (코드 검토 LOW)", () => {
  it("aria-label·title·alt·meta content", () => {
    expect(bannedIn("/", '<button aria-label="우리 버튼"></button>')).toEqual(["우리"]);
    expect(bannedIn("/", '<meta name="description" content="점수 보기">')).toEqual(["점수"]);
  });
});
