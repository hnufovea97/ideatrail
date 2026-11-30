// Screen copy for the public pages (M7: /, /demo, /how, /verify). Rules: public-copy.test.ts.
import type { Verdict } from "./proof/bundle";

export const INSTALL_LINES = [
  "/plugin marketplace add hnufovea97/ideatrail-plugin",
  "/plugin install ideatrail@ideatrail",
] as const;

export const PUBLIC = {
  nav: { label: "주요 메뉴", skip: "본문으로 건너뛰기", demo: "둘러보기", how: "지키는 방법", verify: "증명 확인", code: "코드 보기 (GitHub)", license: "MIT 라이선스 · 코드는 모두 공개돼 있어요" },
  home: {
    eyebrow: "AI와 일한 기록 보관함",
    title: ["AI와 함께 정한 일,", "그날 그대로 남아요"],
    lead: "결정과 버전을 사용자의 기기에서 잠가 사용자의 GitHub에 보관하고, 날짜는 블록체인에 고정해요.",
    open: "이 기기로 열기",
    demo: "예시 보기",
    verifyOnly: "증명 확인만 할래요",
    points: [
      { head: "기기에서 잠가요", body: "지문·얼굴이나 기기 암호로 연 열쇠가 있어야 내용이 열려요. Ideatrail 서버는 잠긴 것만 받아요." },
      { head: "사용자의 GitHub에 보관해요", body: "원문과 증명 묶음은 사용자의 저장소에 쌓여요. Ideatrail이 사라져도 남아요." },
      { head: "날짜는 못 바꿔요", body: "기록마다 지문을 블록체인에 고정해서, 그날 이 내용이 있었다는 걸 누구나 확인할 수 있어요." },
    ],
    installTitle: "처음이라면",
    installLead: "Claude Code에 이 두 줄을 차례로 붙여 넣으면 시작돼요. 안내가 뜨고 '시작'이라고 말하면 브라우저에서 가입이 열려요(약 5분).",
    limit: "내용은 사용자와, 함께 작업하는 AI만 봐요.",
    browsers: "시험을 마친 브라우저: Chrome(갤럭시·Mac), 삼성 인터넷, Safari(Mac), Edge(Windows)",
    copy: "복사", copied: "복사했어요", copyFailed: "복사하지 못했어요. 직접 선택해서 복사해 주세요",
  },
  how: {
    eyebrow: "지키는 방법",
    title: "Ideatrail이 내용을 못 보는 이유",
    lead: "무엇이 어디에 있는지 그림 한 장과 짧은 문장으로 적었어요. 못 지키는 것도 숨기지 않아요.",
    mapTitle: "무엇이 어디에 있나",
    map: [
      { where: "사용자의 기기", what: "내용을 여는 열쇠", note: "열쇠는 기기 밖으로 나가지 않아요" },
      { where: "사용자의 GitHub", what: "잠긴 설명·원문, 증명 묶음", note: "사용자의 저장소예요" },
      { where: "Ideatrail 서버", what: "지문·날짜·잠긴 내용", note: "열쇠가 없어서 못 열어요" },
    ],
    seeTitle: "Ideatrail이 볼 수 있는 것",
    see: ["기록한 시각과 개수", "공유 가능으로 바꾼 기록의 제목"],
    seeNote: "서버가 털리면 이것들은 샐 수 있어요.",
    notSeeTitle: "Ideatrail이 못 보는 것",
    notSee: ["나만 보기 기록의 제목·태그·단계", "변경 설명", "원문"],
    cantTitle: "못 지키는 것",
    cant: [
      "함께 작업하는 AI는 내용을 봐요. AI에게 보여 준 것은 그 AI 회사의 규칙을 따라요.",
      "기기가 악성 프로그램에 감염되면 막을 수 없어요. 그래도 컴퓨터의 기록 도우미는 잠그기만 하고 열 수는 없어서, 도우미를 통해서는 내용이 새지 않아요.",
      "GitHub 출입증은 GitHub에서 이 컴퓨터로 바로 와요. Ideatrail 서버는 잠긴 것만 보관하고, 연결을 끊을 때 취소 요청에 한 번 쓰고 버려요.",
      "이 웹 화면이 정상이라는 건 믿어야 해요. 그래서 코드를 모두 공개해요.",
    ],
    code: "코드 보기",
    start: "시작하기",
    tech: {
      summary: "기술 설명",
      lines: [
        "내용은 기기에서 XChaCha20-Poly1305로 잠그고, 열쇠는 HPKE(RFC 9180)로 봉인해요.",
        "지문은 sha256-nonce-v1이에요: 기록마다 새로 뽑은 무작위 씨앗을 원문과 길이째 이어 SHA-256으로 계산해요.",
        "OpenTimestamps 방식으로 비트코인 블록체인에 고정해요. Ideatrail은 코인을 사거나 팔지 않아요.",
      ],
    },
  },
  demo: {
    eyebrow: "예시 둘러보기",
    title: "가입 없이 눌러 보세요",
    lead: "예시 기록으로 아이디어 목록, 아이디어의 일생, 버전 비교, 증명 여정을 그대로 볼 수 있어요.",
    banner: "예시 데이터예요 · 내용은 사용자와, 함께 작업하는 AI만 봐요",
    fpTitle: "지문이 뭔가요?",
    fpLead: "원문이 한 글자만 달라도 지문은 전혀 다른 값이 돼요.",
    seedNote: "씨앗은 기록할 때마다 새로 뽑는 무작위 값이에요. 섞어 두면 짧은 메모를 남이 넣어 보며 맞힐 수 없어요.",
    cols: { case: "경우", input: "넣은 글", seed: "씨앗", fp: "지문 (앞 12자리)" },
    noSeed: "없음",
    seedShort: (hex: string) => `${hex.slice(0, 4)}…`,
    installTitle: "직접 써 보려면",
    loading: "예시를 준비하는 중…",
  },
  verify: {
    eyebrow: "증명 확인",
    title: "그날 그대로인지 확인해요",
    lead: "증명 파일과 원본을 고르면 이 브라우저 안에서만 확인해요. 파일은 어디로도 보내지 않아요.",
    bundleLabel: "① 증명 파일 (…-증명.json)",
    bundleHint: "대시보드의 '증명 내보내기'로 받은 파일이나, 컴퓨터에 따로 둔 사본이에요.",
    contentLabel: "② 원본",
    fileLabel: "파일 하나",
    folderLabel: "폴더 (여러 파일을 한 번에 기록했을 때)",
    folderHint: "그때 기록한 파일만 들어 있는 폴더를 골라 주세요. 다른 파일이 섞이면 지문이 달라져요.",
    blockTime: (iso: string) => `블록 시각: ${iso.slice(0, 10)} ${iso.slice(11, 16)} (세계 표준시)`,
    check: "확인하기",
    seal: "그날 그대로예요",
    checking: "확인하는 중…",
    needBoth: "증명 파일과 원본을 모두 골라 주세요.",
    notJson: "증명 파일을 읽지 못했어요. 대시보드에서 내려받은 .json 파일인지 확인해 주세요.",
    tooLarge: "원본이 너무 커요. 한 번에 기록할 수 있는 크기(100MB)보다 커서 기록된 것과 같을 수 없어요.",
    readFailed: "파일을 읽지 못했어요. 파일을 다시 골라 주세요.",
    blockNote: "블록 확인은 공개 블록 탐색기 두 곳(blockstream.info, mempool.space)에 블록 번호만 물어봐요. 파일 내용이나 지문은 보내지 않아요.",
    otsTitle: "직접 확인하는 법",
    ots: "증명 파일의 ots_complete 값을 .ots 파일로 저장한 뒤, OpenTimestamps의 ots 명령으로 'ots verify' 하면 같은 블록이 나와요.",
  },
} as const;

/** Result wording for /verify. `height` is the block the receipt leads to (only for "ok"). */
export function verifyLine(v: Verdict, height: number | null): { title: string; body: string } {
  switch (v) {
    case "ok": return { title: `블록 ${height?.toLocaleString("en-US") ?? "?"}에 고정돼 있어요`, body: "이 원본의 지문이 증명 파일과 같고, 블록체인에 고정된 지문과도 같아요. 그 블록이 만들어지기 전에 이 내용이 있었어요." };
    case "mismatch": return { title: "기록된 것과 달라요", body: "이 원본은 증명 파일에 적힌 지문과 맞지 않아요. 한 글자만 달라도 지문은 전혀 달라져요. 다른 버전의 파일은 아닌지 확인해 주세요." };
    case "pending": return { title: "아직 확정을 확인하지 못했어요", body: "원본은 증명 파일과 맞아요. 블록체인에 고정되기 전이거나, 블록 탐색기에 닿지 못했어요. 잠시 뒤 다시 확인해 주세요." };
    case "locked": return { title: "이 증명 파일은 잠겨 있어요", body: "GitHub에 있는 묶음은 씨앗이 잠겨 있어 그대로는 확인할 수 없어요. 대시보드의 '증명 내보내기'로 꺼낸 파일을 골라 주세요." };
    case "bad": return { title: "증명 파일이 맞지 않아요", body: "Ideatrail 증명 파일이 아니거나, 안의 영수증이 블록체인과 맞지 않아요." };
  }
}
