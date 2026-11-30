# NotebookLM 0.8.5 업데이트와 웨일 재로그인

2026-10-26에 Briefly 백엔드의 `notebooklm-py`를 0.4.1에서 0.8.5로 갱신했다.
`get_storage_path()`와 최신 클라이언트 컨텍스트 사용법으로 변경했다.
오디오 요청 거절은 SDK 예외로 처리하며, 생성 완료를 확인한 뒤 해당 artifact ID를 지정해 다운로드한다.
배치의 인증 갱신은 현재 가상환경에서 `auth refresh --verify --quiet`를 실행하며, 수동 로그인이 필요하면 기존처럼 대본만 저장한다.

## 네이버 웨일에서 만료된 인증 복구

일반 `notebooklm login`은 Chromium·Chrome·Edge만 직접 지원한다. Google이 자동 브라우저 로그인을 거부할 경우, 아래 도구는 별도의 웨일 창을 일반 실행하고 사용자가 직접 로그인한 뒤 SDK의 로컬 CDP 세션 복구 기능으로 인증을 저장한다.
기존 인증 파일이 있는 환경의 재로그인용이다. 브라우저를 띄우는 자동 실행이 제한된 환경에서는 사용자가 PowerShell에서 직접 실행한다.

```powershell
& "D:\Github\Briefly\backend\tools\login-notebooklm-whale.ps1"
```

1. 열린 **NotebookLM 전용 웨일 창**에서 Google 계정에 로그인한다. 평소 사용하던 웨일 프로필과 별도이므로 다시 로그인이 필요할 수 있다.
2. NotebookLM 노트북 목록이 보이면 PowerShell로 돌아와 Enter를 누른다.
3. `Briefly authentication: OK`가 나오는지 확인한다. 토큰 발급뿐 아니라 실제 노트북 목록 API 접근도 검증한다.
4. 전용 웨일 창을 닫는다. 로컬 디버깅 연결은 로그인 중에만 사용한다.

도구는 `127.0.0.1:9227`만 사용하고 전용 프로필은 `%USERPROFILE%\.notebooklm\whale-browser`에 저장한다. 쿠키 값을 출력하거나 저장소에 기록하지 않는다. Google 로그인·2단계 인증은 사용자가 직접 수행한다.
해당 포트가 사용 중이면 기존 로그인 창을 닫고 다시 실행한다. Google 화면에서 계속 거부되면 정확한 오류 문구를 확인한다.
SDK가 저장된 인증을 이미 유효하다고 판단하면 기존 계정을 유지한다. 이 도구는 계정 변경용이 아니다.

## 검증과 복구

2026-10-26 검증: 별도 환경 및 실제 백엔드에서 NotebookLM 회귀 검사 10개 통과, 기존 대본 dry-run 검사 4개 통과, `pip check` 통과. 설치 전후 패키지 비교에서 NotebookLM만 변경됨을 확인했다. 사용자 웨일 로그인 후 실제 `check_auth()` 노트북 조회가 성공했다. 실제 오디오 생성은 이번 업데이트에서 실행하지 않았다.

백엔드 디렉터리에서:

```powershell
.\venv\Scripts\python.exe -m pip check
.\venv\Scripts\python.exe -X utf8 -W error::DeprecationWarning -m unittest test.test_notebooklm_service
.\venv\Scripts\python.exe -X utf8 -m notebooklm auth check --test --passive
```

오프라인 회귀 검사는 인증 없음·만료, 실제 조회 확인, 갱신 실패·시간 초과, 오디오 요청 거절·생성 실패·시간 초과, 생성한 오디오 지정 다운로드를 확인한다. 실제 오디오 생성 성공을 의미하지는 않는다.
업데이트 전 인증은 원래 인증 파일 옆의 `storage_state.json.before-0.8.5-*.bak`에 백업했다. 만료된 인증의 백업을 복원해도 로그인 상태가 복구되지는 않는다.
패키지 롤백이 필요하면 의존성 파일과 `notebooklm_service.py`의 이번 변경을 함께 복원하고 0.4.1을 설치해야 한다. 사용자 작업이 섞인 파일을 통째로 되돌리지 않는다.

참고: [0.8.5 릴리스](https://github.com/teng-lin/notebooklm-py/releases/tag/v0.8.5), [0.8.0 API 변경](https://github.com/teng-lin/notebooklm-py/blob/v0.8.5/docs/upgrading-to-0.8.0.md), [인증 문제 해결](https://github.com/teng-lin/notebooklm-py/blob/v0.8.5/docs/troubleshooting.md).
