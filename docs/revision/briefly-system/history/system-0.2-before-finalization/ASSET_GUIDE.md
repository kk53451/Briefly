> 2026-10-25 한국어 회차 커버 적용: `covers/edition-024/cover.svg`와 `cover.png`가 현재 제품 표지다. 제목은 “오늘을 다시 읽다”, A 로고는 흰색 윤곽선 원본 유지. 키트 people 일러스트의 원래 색을 사용하며 커버의 바탕색은 회차 아트에만 적용한다. 모든 현재 회차 카드·상세·미니·전체 플레이어가 같은 표지로 연결된다. 이전 단색 로고 표지와 원본 키트 파일은 보존한다.

# 확정 A 로고 사용 규칙

2026-10-25 사용자 선택. **A ‘한 문장의 B’ / Playfair Display 700**. 한국어 UI 제목의 500과 로고의 700은 서로 다른 역할이다. 선택된 로고 윤곽선·자간·비율은 바꾸지 않았다.

## 제작용 파일

`brand/manifest.json`은 확정안과 원본을 연결한다. `node tools/build-system.cjs`가 `tokens.json.logo.assets`에서 파일을 복사한다. 후보 파일을 직접 찾아 고르는 대신 아래 경로를 사용한다.

| 용도 | 검정 / 기본 | 어두운 배경 |
|---|---|---|
| 심벌 | brand/briefly-symbol.svg | brand/briefly-symbol-white.svg |
| 워드마크 | brand/briefly-wordmark.svg | brand/briefly-wordmark-white.svg |
| 조합 | brand/briefly-lockup.svg | brand/briefly-lockup-white.svg |
| 앱 아이콘 | brand/briefly-app-icon.svg | 같은 파일, 검정 면·흰 B |
| 브랜드 표지 예시 | brand/briefly-cover.svg | 단색 적용 기록으로 보존. 제품 콘텐츠 커버는 키트 원본 색 사용 |

## 적용

- 헤더: 워드마크를 자연 비율로 사용한다. 현재 읽기 화면은 97×28 영역 안에 비율을 유지한다.
- 발행자 표시: 16/20/24px 심벌. 작은 세리프를 보존하며 stroke를 덧그리거나 가로로 늘리지 않는다. 배경이 어두우면 흰색 버전을 사용한다.
- 앱 아이콘: 제공된 100×100 viewBox의 외곽·내부 여백을 함께 사용한다. 앱 마스크가 필요하면 심벌을 재배치하지 말고 플랫폼의 마스크 규칙을 별도 구현한다.
- 회차 표지: 제공된 320×320을 기반으로 하며 제목·날짜는 옆의 실제 텍스트로도 전달한다. 72px·180px 표시는 원본 비율을 유지한다.
- 로고 바깥 여백은 해당 헤더·카드의 원본 여백을 따른다. 로고 자체 viewBox를 잘라 획을 가장자리에 붙이지 않는다.
- 설정·저장·재생 등 기능에는 Solar 아이콘을 쓴다. B를 기능 아이콘으로 대신 쓰지 않는다.

B–F는 `logos/`의 탐색 기록이다. 비교 페이지에서 다른 안을 미리 봐도 `tokens.json.logo.selected="a"`는 바뀌지 않는다. 원본 폰트 라이선스는 `../briefly-kit-exact/assets/fonts/`에 보존한다.
