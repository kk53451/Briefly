# 제작용 에셋 · 시스템 0.3

확정 BI는 **A ‘한 문장의 B’ / Playfair Display 700**이다. 한국어 제목 500과 로고 700은 역할이 다르다. 로고 윤곽선·자간·비율을 변경하지 않았다.

## 현행 파일

| 용도 | 기본 | 어두운 배경 / 추가 |
|---|---|---|
| 심벌 | brand/briefly-symbol.svg | brand/briefly-symbol-white.svg |
| 워드마크 | brand/briefly-wordmark.svg | brand/briefly-wordmark-white.svg |
| 조합 | brand/briefly-lockup.svg | brand/briefly-lockup-white.svg |
| 앱 아이콘 | brand/briefly-app-icon.svg | 검정 면·흰색 B 유지 |
| 024회 표지 원본 | covers/edition-024/cover.svg | 1024×1024, 글자 윤곽선·이미지 내장 |
| 024회 표지 런타임 | covers/edition-024/cover.png | 상세·미니·전체 플레이어 공통 |
| 배포용 표지 별칭 | brand/briefly-cover.svg | 위 한국어 SVG와 동일한 사본 |

`assets-manifest.json`은 현행 파일·원본·SHA-256·보존 기록을 구분한다. `brand/manifest.json`은 선택 A와 생성 파일의 원본을 연결한다. `tokens.json.logo.assets.cover`는 이제 한국어 커버를 가리킨다. `logos/a-cover.svg`는 이전 단색 시안으로 보존하지만 제품에 사용하지 않는다.

## 사용 규칙

- A 로고는 검정 또는 흰색. 사진·커버의 색을 로고에 입히지 않는다.
- 헤더 워드마크는 자연 비율 유지. 읽기 헤더는97×28 영역이다. viewBox를 잘라 획을 가장자리에 붙이지 않는다.
- 작은 발행자 심벌은16/20/24px. 어두운 면에는 흰색 버전. stroke 보강·가로 늘이기 금지.
- 앱 아이콘은100×100 viewBox와 마스크 여백을 함께 사용한다. 설정·저장·재생 등 기능은 Solar 아이콘으로 표현한다.
- 커버는180px 상세,72px 플레이어,44px 미니,16px 헤더에서 비율을 유지한다. 작은 커버의 메타 정보는 옆의 실제 제목·시간으로도 제공한다.
- 커버 제목은 “오늘을 다시 읽다”, 날짜2026-10-24,024회,여행·음악·도시,총312초. 현재 세 이슈는 모두 같은 회차에 속한다.
- 커버는 Noto Serif KR Variable500 제목·Pretendard400 메타·흰색 A 워드마크·키트 people 일러스트로 구성한다. #17363D는 회차 아트의 바탕색이며 UI 브랜드 색이 아니다.
- UI 팔레트는 흑백. 사진·일러스트는 원래 색을 유지한다. 플레이어 배경은 썸네일과 같은 PNG의 블러를 사용하며 별도 장식 그라데이션을 만들지 않는다.

## 편집·생성

`tools/build-edition-cover.py`에서 한국어 문구·구도·아트 참조를 편집한다. SVG에는 로고 원본 경로를 그대로 포함하고 한국어 글자를 윤곽선으로 만든다. PNG는 `tools/export-edition-cover.cjs`로 SVG에서 생성한다. `tools/build-system.cjs`는 토큰·brand 사본·에셋 목록을 갱신한다. 다음 회차를 추가할 때는 회차 메타와 커버 경로를 함께 바꾸고 대비·작은 크기를 검토한다.

커버 출처·타이포: `covers/edition-024/manifest.json`. 사진·일러스트 출처: `../../design/assets/news-podcast-ui-kit/manifest.json`. 로컬 키트 에셋의 출처를 유지하며 새로 그린 일러스트로 표기하지 않는다. 폰트 라이선스는 `assets/fonts/`와 `../briefly-kit-exact/assets/fonts/`에 보존한다.

## 기록

B–F 로고와 초기 단색 A 커버는 `logos/`의 탐색 기록이다. 로고 미리보기는 tokens.json의 확정 A와 제품 커버를 변경하지 않는다. `history/system-0.2-before-finalization/`은 통합 전 사본이며 현재 제작용 파일이 아니다.
