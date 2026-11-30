# Briefly · Kit-led brand revision

> **2026-10-24 최신 계측 단계:** 사용자 요청으로 Mimikyu를 설치하고 [키트 원본 비율·효과 재현 및 측정](../briefly-kit-exact/README.md)을 별도 폴더에서 진행했다. 이전 시안은 기록으로 보존한다. 현재도 99% 충실도 검증 미통과이며 완전 동일 구현·확정 BI가 아니다. 새 로고도 미선택이다.

2026-10-24 / 브랜치 `codex/briefly-brand-mobile-revision` / **디자인 시스템 초안·로고 6개 모두 미선택**.

사용자의 ‘키트를 적극 활용해서 다시 브랜딩’ 지시에 따른 직전 작업이다. 앞선 `briefly-kit-reset`은 색을 바꿨지만 화면 구조의 활용이 부족했던 이력으로 보존한다. 이번 폴더에서는 키트 원본을 다시 보고 사진 카드 홈·겹친 피드·세리프 읽기·대본 플레이어를 새로 구현했다. 기존 Flutter 팔레트·코발트·Softpress·기존 앱 아이콘은 현재 기준이 아니다.

## 보기

```powershell
node docs/revision/briefly-kit-led/serve.cjs 8772
```

- [원본과 8개 화면 비교](http://127.0.0.1:8772/)
- [새 로고 6안](http://127.0.0.1:8772/#logos)
- [디자인 시스템](http://127.0.0.1:8772/#system)
- [모바일 프로토타입](http://127.0.0.1:8772/app.html)
- [원본 대조 보드](http://127.0.0.1:8772/proof.html), [320·375·430px 검토](http://127.0.0.1:8772/responsive.html)
- [실제 브라우저 비교 캡처](previews/kit-comparison.png)

127.0.0.1 전용 로컬 서버다. 이 폴더·키트·로컬 폰트만 제공한다. 외부 API/CDN/배포 없이 동작한다. 종료는 해당 서버 터미널에서 Ctrl+C.

## 파일

| 파일 | 역할 |
|---|---|
| PLAN.md | 구현 전 방향과 사전 비평 |
| ASSET_REVIEW.md | 실제 50장 시각 검토·메타데이터와 추정의 경계 |
| SCREEN_PLAN.md / screen-map.json | 뉴스·구독→회차·이슈 대응, 8개 화면 원본 ID |
| DESIGN_SYSTEM.md / tokens.json / tokens.css | 의미 토큰, 한글 타이포, 출처와 변경 이유 |
| COMPONENT_MAP.md / icon-provenance.json | 컴포넌트·실제 SVG 아이콘 대응 |
| LOGO_EXPLORATION.md / logos/ | 새로운 6방향, 30개 SVG 원본·응용 |
| index.html / studio.css / studio.js | 원본 대비·로고 적용·시스템 비교 페이지 |
| app.html / app.css / app.js | 읽기·듣기·출처·저장의 정적 모바일 시안 |
| QA.md / qa-results.json / previews/ | 검증 결과와 브라우저 캡처 |

## 이어서 작업하기

토큰과 아이콘: `node docs/revision/briefly-kit-led/tools/build-system.cjs`.

로고: fontTools가 설치된 Python으로 `tools/build-logos.py` 실행. 저장소의 폰트 경로를 사용한다. 원본 폰트·키트 파일은 수정하지 않는다.

정적 검증: `node docs/revision/briefly-kit-led/tools/verify.cjs`.

현재 프로토타입은 가상 한국어 회차와 무음 타이머다. 저장 상태는 새 키 `briefly-kit-led-saved`로 이 브라우저에만 남는다. 실제 기사/원문/음원/계정은 연결하지 않았고 Flutter·백엔드·DB·배포를 변경하지 않았다. 화면의 A 로고는 기본 미리보기 후보이며 사용자 선택을 대신하지 않는다.
