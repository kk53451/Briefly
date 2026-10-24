# Briefly · 키트 기반 디자인 재설계

> **이전 탐색 기록:** 구조 활용이 부족하다는 후속 피드백을 반영해 현재 작업은 [briefly-kit-led](../briefly-kit-led/README.md)로 옮겼다. 이 폴더의 시안은 확정 BI가 아니며 이력으로 보존한다.

2026-10-24 / **시스템 초안, 로고 미선택** / 브랜치 `codex/briefly-brand-mobile-revision`.

당시 작업의 진입점이었다. **0.2 수정:** 키트 근거 없이 추가했던 Plum/Lilac과 이슈별 색을 철회하고 흑백 UI로 수정했다. 이전 유채색 시안은 `archive/plum-v01/`에 보존한다. 사용자 지시에 따라 기존 Flutter 팔레트·리비전 코발트·Softpress 워드마크·기존 앱 아이콘의 확정 상태를 폐기했다. 기존 `briefly-v2`와 탐색 폴더는 과거 기록으로 보존하고 새 결과를 이 폴더에 격리했다. 이름 Briefly와 짧은 회차 안에서 같은 이슈를 읽고 듣는 경험은 유지한다.

## 바로 보기

저장소 루트에서:

```powershell
node docs/revision/briefly-kit-reset/serve.cjs 8771
```

- [화면 비교](http://127.0.0.1:8771/)
- [디자인 시스템](http://127.0.0.1:8771/#system)
- [로고 6개 비교](http://127.0.0.1:8771/#logos)
- [실제 키트 화면과 분석](http://127.0.0.1:8771/#reference)
- [조작 가능한 모바일 시안](http://127.0.0.1:8771/app.html)

서버는127.0.0.1에만 바인딩하고 이 폴더·키트·로컬 폰트만 제공한다. 종료는 서버 터미널에서 Ctrl+C. 외부 네트워크·API·CDN이 필요 없다. 폰트 경로가 서버 매핑을 쓰므로 HTML 더블클릭보다 위 서버를 사용한다.

## 들어 있는 결과

| 파일 | 역할 |
|---|---|
| [PLAN.md](PLAN.md) | 제작 전 방향·와이어 구조·자체 재검토 |
| [ASSET_REVIEW.md](ASSET_REVIEW.md) / review/ | 50개 화면과 주요 컴포넌트의 시각 검토 근거, 유지/변경 판단 |
| [SCREEN_PLAN.md](SCREEN_PLAN.md) | 회차 중심 흐름·화면·상태·후속 구현 순서 |
| [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) | 한영 타입·색·간격·곡률·이미지·상태 규칙 |
| [COMPONENT_MAP.md](COMPONENT_MAP.md) | 실제 노드·파일·변형과 새 컴포넌트의 대응 |
| tokens.json / tokens.css | 라이트·다크 의미 토큰, 값별 출처 |
| icon-provenance.json | 사용한15개 키트 아이콘의 원본 경로 |
| [LOGO_EXPLORATION.md](LOGO_EXPLORATION.md) / logos/ | 여섯 방향의 판단, 심벌·워드마크·조합·앱 아이콘 SVG24개 |
| index.html / showcase.css / showcase.js | 화면·시스템·로고·키트 비교 보드 |
| app.html / app.css / app.js | 한국어 회차·읽기·구간 듣기·출처·저장·검색·설정 시안 |
| previews-v02/ / [QA.md](QA.md) / qa-results.json | 실제 브라우저 캡처와 검수 근거 |

## 샘플과 동작

2026-10-24의 가상 회차로 버스·도서관·수리 정보의 세 이슈를 다룬다. 사실 보도·실제 출처·실제 발행 시각으로 사용하지 않는다. 5:12는 평가용 시간이며 재생은 타이머로 시연한다. 구간을 바꾸면 같은 이슈의 읽기로 돌아온다. 저장은 이 브라우저에만 남고, 글자 크기/화면 모드는 현재 미리보기에 적용된다.

로고 후보 담기는 비교를 위한 메모다. 어느 후보도 승인·확정으로 기록하지 않는다. 기존 앱·백엔드·DB·인증·배포를 변경하지 않았다.

## 재생성

```powershell
node docs/revision/briefly-kit-reset/tools/build-system.cjs
python docs/revision/briefly-kit-reset/tools/build-logos.py
```

로고 생성은 Python의 `fonttools`가 필요하다. 폰트는 현재 저장소의 파일을 참조한다. 토큰과 아이콘 변경은 `build-system.cjs`, 로고 변경은 `build-logos.py`를 수정한 뒤 재생성한다. 생성물만 직접 편집하지 않는다.

시각 검수는 `tools/verify.cjs`(Playwright, 기본 Edge), contact sheet는 `tools/review-assets.cjs`(sharp)를 사용한다. 패키지 경로는 `BRIEFLY_NODE_MODULES`, 브라우저 채널은 `BRIEFLY_BROWSER_CHANNEL`로 지정 가능하다. 서버가 켜진 상태에서 실행한다. 새 프로젝트 의존성을 루트에 추가하지 않았다.
