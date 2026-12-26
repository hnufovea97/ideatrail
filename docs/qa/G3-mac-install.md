# ⑤ 플러그인 설치 — Mac 손 확인 (v0.1.0, 2026-11-30)

공개: 코드 https://github.com/hnufovea97/ideatrail · 배포 https://github.com/hnufovea97/ideatrail-plugin (커밋 fc44b61) ·
릴리스 https://github.com/hnufovea97/ideatrail/releases/tag/v0.1.0 · 운영 서버 https://ideatrail-api.ideatrail.workers.dev

## 진행
- ✅ founder 서명·조립: 빌드 증명 "Verification succeeded", release-sign "모두 맞아요". 배포 저장소 clone 뒤 다시 검증 "모두 맞아요"(에이전트)
- ✅ `/plugin marketplace add hnufovea97/ideatrail-plugin` · `/plugin install ideatrail@ideatrail` 성공 (founder 실제 Mac, 새 사용자 계정 아님)
- ❌→✅ 첫 시작 때 `/mcp` "연결 안 됨". 엔진 멈춤 문구: 보관 폴더가 동기화 폴더 안. 원인 = 홈 맨 위의 오래된 Syncthing 표시 폴더(2026-08-13, Syncthing 공유 목록에 홈 없음). founder 승인으로 휴지통으로 옮긴 뒤 MCP initialize 정상
- ❌→✅ (2026-12-03) 채팅 화면(claude.ai 프로젝트)에서 기록 시도 — 채팅에는 플러그인이 없어 실패. Code 탭으로 옮김
- ✅ (2026-12-26 20:26 KST) 운영에서 가입·기기 잠금·GitHub 연결·첫 실제 기록 끝. 서버 확인(에이전트, 개수만): 계정 1 · 기기 잠금 2 · 엔진 1 · 기록 1 · 날짜 고정 1 · 보관 연결 1 · GitHub 사본 1
  - 비공개 저장소 `ideatrail-proofs` 생성, 커밋 3개(init·record·proof), 파일 4개, 사본에 기록 제목·태그 평문 없음, 대시보드 [원문 보기] 정상(다른 세션 확인)
  - GitHub 앱 권한은 고른 저장소만

## 결과
⑤ Mac 손 확인 통과(6.3 Mac 부분 ✅). 아래 후보는 v0.1.1에서.

## 다음 버전(v0.1.1) 후보
1. 동기화 폴더 멈춤 문구에 **잡힌 표시 파일 경로**와 해결 방법을 보여 주기 — `engine/internal/home/syncdetect.go`
2. 보호 훅(guard)이 너무 넓게 막음: 엔진 폴더가 아닌 Syncthing 앱 설정 파일 읽기, 그리고 이 문서를 쓰던 에이전트의 셸 명령(문서 글에 동기화 표시 폴더 이름·경로가 들어 있었음)까지 막음("기록 도우미의 보관 폴더는 열 수 없어요") → 정확한 엔진 폴더 경로만 막기
4. (2026-12-03) 다른 프로젝트에서 "IdeaTrail에 기록해 줘" → Claude가 ideatrail `record` 대신 founder의 다른 MCP(Second_brain)로 기록하려다 502로 실패. 서버에는 가입·기록 0건. 기록 요청 말이 ideatrail 도구로 확실히 가도록 도구·스킬 설명 다듬기 검토
   - 참고: workers.dev 하위 주소를 `ideatrail`로 바꾼 뒤(2026-11-26) Second_brain 서버 주소도 바뀜(옛 주소는 응답 없음, 새 주소 `second-brain.ideatrail.workers.dev` 200). claude.ai 커넥터에 옛 주소가 남아 있음 — founder가 고침
3. 배포 저장소 README의 `<배포 저장소>` 자리표시 → `hnufovea97/ideatrail-plugin`
5. (2026-12-26) 대시보드 [지금 만들기]에 도우미가 바로 반응 안 함 — 엔진의 받은 요청 확인(inboxRound)이 AI가 ideatrail 도구를 쓴 뒤의 background()에서만 돌아, 가입 직후 감시 시간이 지나면 요청이 대기만 함. status 도구를 부르자 바로 코드 창이 뜸
6. 코드 화면이 기본 브라우저에서 열려, 대시보드를 연 브라우저와 GitHub 계정이 다를 수 있음
7. GitHub 설치 화면에서 All repositories가 골라질 수 있는데 안내 문구가 없음
8. 이름을 바꾼 옛 보관 저장소의 301 처리 — `fix/github-connect`(b64d9d0)에서 고침, 아직 배포 안 함
