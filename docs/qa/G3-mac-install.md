# ⑤ 플러그인 설치 — Mac 손 확인 (v0.1.0, 2026-11-30)

공개: 코드 https://github.com/hnufovea97/ideatrail · 배포 https://github.com/hnufovea97/ideatrail-plugin (커밋 fc44b61) ·
릴리스 https://github.com/hnufovea97/ideatrail/releases/tag/v0.1.0 · 운영 서버 https://ideatrail-api.ideatrail.workers.dev

## 진행
- ✅ founder 서명·조립: 빌드 증명 "Verification succeeded", release-sign "모두 맞아요". 배포 저장소 clone 뒤 다시 검증 "모두 맞아요"(에이전트)
- ✅ `/plugin marketplace add hnufovea97/ideatrail-plugin` · `/plugin install ideatrail@ideatrail` 성공 (founder 실제 Mac, 새 사용자 계정 아님)
- ❌→✅ 첫 시작 때 `/mcp` "연결 안 됨". 엔진 멈춤 문구: 보관 폴더가 동기화 폴더 안. 원인 = 홈 맨 위의 오래된 Syncthing 표시 폴더(2026-08-13, Syncthing 공유 목록에 홈 없음). founder 승인으로 휴지통으로 옮긴 뒤 MCP initialize 정상
- ☐ 시작 전 안내(A4) · 가입 → 기기 잠금 → GitHub → 폴더 · 첫 기록 한 줄 — 진행 중

## 다음 버전(v0.1.1) 후보
1. 동기화 폴더 멈춤 문구에 **잡힌 표시 파일 경로**와 해결 방법을 보여 주기 — `engine/internal/home/syncdetect.go`
2. 보호 훅(guard)이 너무 넓게 막음: 엔진 폴더가 아닌 Syncthing 앱 설정 파일 읽기, 그리고 이 문서를 쓰던 에이전트의 셸 명령(문서 글에 동기화 표시 폴더 이름·경로가 들어 있었음)까지 막음("기록 도우미의 보관 폴더는 열 수 없어요") → 정확한 엔진 폴더 경로만 막기
4. (2026-12-03) 다른 프로젝트에서 "IdeaTrail에 기록해 줘" → Claude가 ideatrail `record` 대신 founder의 다른 MCP(Second_brain)로 기록하려다 502로 실패. 서버에는 가입·기록 0건. 기록 요청 말이 ideatrail 도구로 확실히 가도록 도구·스킬 설명 다듬기 검토
   - 참고: workers.dev 하위 주소를 `ideatrail`로 바꾼 뒤(2026-11-26) Second_brain 서버 주소도 바뀜(옛 주소는 응답 없음, 새 주소 `second-brain.ideatrail.workers.dev` 200). claude.ai 커넥터에 옛 주소가 남아 있음 — founder가 고침
3. 배포 저장소 README의 `<배포 저장소>` 자리표시 → `hnufovea97/ideatrail-plugin`
