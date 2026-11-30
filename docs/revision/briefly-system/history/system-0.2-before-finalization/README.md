> 2026-10-25 한국어 회차 커버 적용: `covers/edition-024/cover.svg`와 `cover.png`가 현재 제품 표지다. 제목은 “오늘을 다시 읽다”, A 로고는 흰색 윤곽선 원본 유지. 키트 people 일러스트의 원래 색을 사용하며 커버의 바탕색은 회차 아트에만 적용한다. 모든 현재 회차 카드·상세·미니·전체 플레이어가 같은 표지로 연결된다. 이전 단색 로고 표지와 원본 키트 파일은 보존한다.

> 2026-10-25 이미지 정책 갱신: A 로고·UI는 흑백 유지, 사진·커버는 원본 색 복원. 플레이어는 같은 커버의 색을 블러 배경으로 사용. 기존 단색 커버는 적용 예시 기록으로 보존.

# Briefly 디자인 시스템 0.2

2026-10-25. **A ‘한 문장의 B’ 확정 + 수정한 한국어 타이포그래피**를 기준으로 정리한 현행 시스템이다. 기존 Flutter·코발트·Softpress BI는 폐기됐으며 이전 탐색은 별도 폴더에 보존한다. B–F 로고는 기록이다.

## 보기

- [팔레트와 BI 검토](http://127.0.0.1:8774/bi-review.html)

- [전체 디자인 시스템](http://127.0.0.1:8774/)
- [공통 컴포넌트·타입 스케일·상태](http://127.0.0.1:8774/components.html)
- [8개 화면의 원본·현재·검토 전 비교](http://127.0.0.1:8774/comparison.html)
- [글꼴 굵기 수정 전후](http://127.0.0.1:8774/typography.html)
- [원본 15프레임 대조실](http://127.0.0.1:8773/)

## 이어 작업하기

| 기준 | 파일 |
|---|---|
| 전체 사용 규칙 | DESIGN_SYSTEM.md |
| A 로고·반전·적용 | ASSET_GUIDE.md, brand/manifest.json |
| 편집 가능한 토큰 | tokens.json |
| 생성된 런타임 | tokens.css, tokens.js |
| 원본→제품 대응 | COMPONENT_MAP.md, SCREEN_PLAN.md |
| 이번 전체 검토 | SCREEN_AUDIT.md |
| 타이포 검토 | TYPOGRAPHY_REVIEW.md |
| 공통 스타일 | system.css |
| 원본 데이터의 한국어·내용 적응 | content.js |
| 화면별 보정·테마 제어 | refinements.js |
| 공통 내비게이션 | navigation.js |
| 읽기·재생·시트·저장 동작 | interactions.js |
| 원본과 공유하는 렌더러 | ../briefly-kit-exact/app.js |

`node docs/revision/briefly-system/tools/build-system.cjs`가 tokens.json에서 CSS·JS와 확정 brand/ 파일을 생성한다. 생성 파일만 손으로 바꾸지 않는다. A의 윤곽선을 변경할 때만 별도의 사용자 디자인 지시를 따른다.

서버: `node docs/revision/briefly-system/serve.cjs 8774`. 원본 대조실: `node docs/revision/briefly-kit-exact/serve.cjs 8773`. 둘 다 127.0.0.1에만 바인딩한다.

## 검증

`tools/check.cjs`, `check-typography.cjs`, `check-navigation.cjs`, `check-flow.cjs`, `check-system.cjs`를 로컬 서버가 켜진 상태에서 실행한다. 결과는 verification/, 화면은 previews/에 저장한다. [이번 검토의 수치와 범위](SCREEN_AUDIT.md)를 함께 읽는다.

## 범위

375×812 디자인 프로토타입이다. 본문 스크롤·글자 크기 조절·검색·출처 시트·로컬 저장·무음 재생 타이머를 제공한다. 본문과 출처는 디자인 검토용 편집 예시다. 실제 반응형 제품, 뉴스 발행, 오디오 서비스, Flutter·백엔드·DB·배포는 변경하지 않았다.

키트 PNG는 비교 화면에서만 사용한다. 실제 앱 화면은 HTML/CSS/SVG와 커버 재질 계산으로 구현한다. 로컬 원본 계약과 원본 15프레임의 계측 결과는 exact 폴더에 보존한다.
