# M7 공개 페이지 QA (2026-11-30)

운영 `https://ideatrail-api.ideatrail.workers.dev` (버전 `5196e069`, main `77560ed`) + 이 문서와 함께 커밋한 수정(로컬 확인, 운영 배포 전).

## 결과 한눈에

| 검사 | 도구 | 결과 |
|---|---|---|
| 단위 시험 (crypto·api·web) | vitest | 117 + 167 + 438 통과 (1 건너뜀) |
| 엔진 | `go test ./...` | 통과 |
| 타입 | `pnpm -r typecheck` | 통과 |
| 웹 e2e 전체 | Playwright (Chromium) | 76 통과 |
| 화면 16장 (휴대폰 360·PC 1280 × 밝게·어둡게) | agent-browser | 옆 넘침 0 · 글꼴 로딩 · 오류·콘솔 0 |
| Lighthouse 휴대폰 (4쪽) | chrome-devtools | 접근성·모범 사례·SEO 100, 실패 0 |
| Lighthouse PC | chrome-devtools | `/demo` CLS 0.142 → **고침** (0) |
| 성능 지표 (휴대폰, 망 흉내 없음) | agent-browser vitals | LCP 0.17~0.44초 · CLS 0 |
| Safari 엔진 (Mac·iPhone 14 × 밝게·어둡게) | Playwright WebKit | 넘침 0 · 오류 0 · `/verify`·`/demo` 흐름 통과 |
| 키보드 순서 (`/`·`/verify`) | agent-browser | 건너뛰기 → 메뉴 → 행동 → 본문 → 발, 초점 표시 3px |
| 글꼴 200% · 화면 320px | agent-browser | 넘침 0 (rem으로 바꾼 뒤 글자도 커짐) |
| 움직임 줄이기 | agent-browser | 증명 칸 움직임 꺼짐 |
| 보안 헤더 (7개 화면) | curl | CSP·frame-ancestors·X-Frame-Options·nosniff·no-referrer·COOP 모두 있음, 가입·홈은 no-store, `/verify`만 탐색기 2곳 |
| `/verify` 운영 흐름 | agent-browser | 다른 원본 → 달라요 · 잠긴 묶음 → 잠겨 있어요 · 영수증 없음 → 확정 확인 못 함 · JSON 아님 → 맞지 않아요 |
| `/demo` 운영 흐름 | agent-browser | 서버 보기 끄기 → 카드 → 단계 막대 → 원문·달라진 줄 → 증명 여정 → 증명 파일 내려받기 |

## 이번에 고친 것

1. **글자 크기 px → rem** (`tokens.css`): 브라우저 "글꼴 크게" 설정이 공개 페이지에 먹히지 않았어요 (WCAG 1.4.4).
2. **누를 곳 44px**: 메뉴·발 띠·혼자 있는 글자 링크가 26~43px였어요 (DESIGN.md §8).
3. **`/demo` 화면 밀림**: 예시가 그려지며 아래 내용을 밀어냈어요(PC CLS 0.142). 자리를 미리 잡아 0.

## 고치지 않고 남긴 것 (결정 필요)

- ~~http로 열려요, HSTS 없음~~ → **고침 (`c6804fc`, 운영 버전 `60eaf60c`):** 운영에서는 Worker가 먼저 받아 http를 https로 308 넘기고, 모든 https 응답에 `Strict-Transport-Security: max-age=31536000`. 페이지의 `_headers`(CSP·frame-ancestors·no-store 등)는 ASSETS 바인딩을 거쳐도 그대로 붙는 걸 운영 curl로 확인. 대가: 정적 파일 요청도 Worker 호출로 세어져요.
- Safari 엔진에서 **Playwright 스크린샷이 넣는 스타일**이 CSP에 막혀 경고가 찍혀요. 스크린샷 없이 같은 흐름을 돌리면 0이라 페이지 문제는 아니에요.
- `/demo` 안의 대시보드 부품은 아직 예전 디자인(A) 부품이에요 — 증명 여정도 `.proof`가 아니에요. 대시보드를 새 토큰으로 옮길 때 함께.
- Firefox는 지원 목록에 없고 설치돼 있지 않아 보지 않았어요. 삼성 인터넷·Edge(Windows)는 실기기 확인이 필요해요.
- 사용 지표 이벤트(F-5), `/demo` 대기자 이메일 칸은 그대로 대기.
