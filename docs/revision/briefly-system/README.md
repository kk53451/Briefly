# Briefly 디자인 시스템 0.3

다음 세션 인계: [저장소 루트 HANDOFF.md](../../../HANDOFF.md). 사용자 결정의 우선순위, 전체 작업 경과, 실행·검증과 남은 제약을 함께 기록했다.

2026-10-25 현행 기준. **확정 A 로고 · 수정한 한국어 글꼴 · 흑백 UI · 원본 컬러 사진 · 한국어 024회 커버**를 통합했다. 커버 색은 같은 이미지에서 계산한 플레이어 배경으로 이어진다. 기존 Flutter·코발트·Softpress BI는 폐기됐으며 이전 탐색을 보존한다.

## 보기

- [전체 화면과 디자인 시스템](http://127.0.0.1:8774/)
- [한국어 커버·크기별 적용·실제 플레이어](http://127.0.0.1:8774/cover-review.html)
- [팔레트와 BI](http://127.0.0.1:8774/bi-review.html)
- [공통 컴포넌트](http://127.0.0.1:8774/components.html)
- [8개 화면의 키트·현재·검토 전 비교](http://127.0.0.1:8774/comparison.html)
- [검색창 원본·수정 전후](http://127.0.0.1:8774/search-review.html)
- [버튼·카드 내부 정렬 비교](http://127.0.0.1:8774/content-alignment-review.html)
- [전체 화면 검증 결과](FINAL_REVIEW.md)

## 작업 기준

| 목적 | 파일 |
|---|---|
| 색·타이포·간격·컴포넌트·재질 규칙 | DESIGN_SYSTEM.md |
| 제작용 에셋과 보존 기록 | ASSET_GUIDE.md, assets-manifest.json |
| 편집 가능한 의미 토큰·현재 회차 | tokens.json |
| 생성된 런타임 | tokens.css, tokens.js |
| 확정 A 로고와 표지 별칭 | brand/, brand/manifest.json |
| 한국어 회차 커버 원본·PNG·출처 | covers/edition-024/ |
| 원본→제품 대응과 흐름 | COMPONENT_MAP.md, SCREEN_PLAN.md |
| 화면별 검토·검증 범위 | SCREEN_AUDIT.md, FINAL_REVIEW.md |
| 한국어 콘텐츠·글꼴·커버 연결 | content.js |
| 공통 UI·내비게이션·화면 보정 | system.css, navigation.js, refinements.js |
| 읽기·듣기·출처·저장 | interactions.js |
| 원본 데이터·공유 렌더러 | ../briefly-kit-exact/ |

## 빌드와 검증

저장소 루트에서 실행한다. Node 의존성은 로컬 설치된 Playwright·sharp, Python 커버 빌드는 FontTools가 필요하다. 현재 환경에서는 FontTools가 `%TEMP%/briefly-brand-fonttools`에 있으므로 Python 실행 시 PYTHONPATH에 지정한다.

```text
python docs/revision/briefly-system/tools/build-edition-cover.py
node docs/revision/briefly-system/tools/export-edition-cover.cjs
node docs/revision/briefly-system/tools/build-system.cjs
node docs/revision/briefly-system/serve.cjs 8774
```

토큰만 수정하면 build-system만 실행한다. 커버 문구·아트 수정 시 세 빌드를 순서대로 실행한다. 생성 CSS/JS·PNG·brand 파일을 따로 수정하지 않는다. 서버는 127.0.0.1에만 바인딩한다.

로컬 서버가 켜진 상태에서 `tools/check.cjs`, `check-system.cjs`, `check-typography.cjs`, `check-navigation.cjs`, `check-flow.cjs`, `check-pages.cjs`, `check-final.cjs`를 실행한다. 결과는 verification/, 화면은 previews/에 저장한다.

## 보존과 범위

[0.2 정리 전 문서·에셋](history/system-0.2-before-finalization/ARCHIVE.md), `logos/`의 A 단색 표지와 B–F 탐색, `previews/screen-audit-before/`의 이전 화면, 원본 키트는 기록이다. 현재 제작용 에셋은 assets-manifest.json의 current만 사용한다.

375×812 디자인 프로토타입이며 읽기 확대·검색·출처 시트·로컬 저장·무음 재생 타이머를 제공한다. 기사·출처는 검토용 예시다. 실제 반응형 제품, 뉴스 발행·오디오 서비스, Flutter·백엔드·DB·배포는 변경하지 않았다. 키트 화면 PNG는 비교용이며 앱은 HTML/CSS/SVG와 커버 재질 계산으로 구현한다.
