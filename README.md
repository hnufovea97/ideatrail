# Ideatrail

**AI와 함께 정한 일, 그날 그대로 남아요.**

Claude Code에서 AI와 함께 정한 결정과 버전을 사용자의 기기에서 잠가 사용자의 GitHub에 보관하고, 그날의 날짜를 블록체인에 고정해요. Ideatrail 서버는 잠긴 것만 받아서 내용을 볼 수 없어요.

- 소개: https://ideatrail-api.ideatrail.workers.dev/
- 가입 없이 예시 보기: https://ideatrail-api.ideatrail.workers.dev/demo/
- 어떻게 지켜지나: https://ideatrail-api.ideatrail.workers.dev/how/
- 증명 확인만: https://ideatrail-api.ideatrail.workers.dev/verify/

> 지금은 **시험판**이에요. 정식 도메인으로 옮기면 기기 잠금(지문·얼굴)을 비상 열쇠로 한 번 다시 등록해야 해요. 기록은 그대로 남아요.

## 시작하기

Claude Code에 두 줄을 차례로 붙여 넣으세요. 안내가 뜨면 "시작"이라고 말하면 브라우저에서 가입이 열려요(약 5분).

```
/plugin marketplace add hnufovea97/ideatrail-plugin
/plugin install ideatrail@ideatrail
```

시험을 마친 브라우저: Chrome(갤럭시·Mac), 삼성 인터넷, Safari(Mac), Edge(Windows)

## 어떻게 지켜지나

```
 사용자의 기기                     사용자의 GitHub            Ideatrail 서버
 ─────────────                     ───────────────            ──────────────
 기록 → 지문(해시) 만들기  ──────▶  원문 + 증명 묶음 보관      잠긴 묶음만 받음
 지문·얼굴이나 기기 암호로 잠금                                 지문의 날짜를 블록체인에 고정
```

| 누가 | 볼 수 있는 것 |
|---|---|
| 사용자와 함께 작업하는 AI | 기록 내용 전부 |
| 사용자의 GitHub 저장소 | 원문과 증명 묶음 (Ideatrail이 사라져도 남아요) |
| Ideatrail 서버 | 잠긴 묶음과 지문뿐 — 내용은 못 봐요 |
| 누구나 | 증명 파일 + 원본으로 "그날 이 내용이 있었다"를 `/verify`에서 확인 |

## 저장소 구조

| 폴더 | 내용 |
|---|---|
| `web/` | 웹 화면 (Astro + Preact). 공개 페이지·가입·대시보드 |
| `api/` | 서버 (Cloudflare Workers + D1, Hono) |
| `engine/` | 기기에서 도는 기록 엔진 (Go) |
| `packages/crypto/` | 잠금·지문 계산 공통 코드 (TypeScript) |
| `plugin/` | Claude Code 플러그인 원본 (배포용은 [ideatrail-plugin](https://github.com/hnufovea97/ideatrail-plugin)) |
| `spec/vectors/` | 엔진과 웹이 같은 지문을 내는지 맞춰 보는 시험 값 |
| `DESIGN.md` | 디자인 규격 (기본 톤 + 증명 모드) |

## 개발

필요한 것: Node + pnpm, Go.

```bash
pnpm install
pnpm typecheck
make test          # 엔진(Go) + 모든 단위 시험
```

## 보안

보안 문제를 찾으셨다면 공개 이슈 대신 [SECURITY.md](SECURITY.md)의 방법으로 알려 주세요.

## 라이선스

[MIT](LICENSE). 글꼴 Pretendard는 SIL OFL 1.1 (`web/public/fonts/pretendard/LICENSE.txt`).
