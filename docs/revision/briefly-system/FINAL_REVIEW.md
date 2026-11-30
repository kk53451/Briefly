# 최종 정리·검증 · Briefly 시스템 0.3

2026-10-25 / `codex/briefly-brand-mobile-revision`

## 현재 기준

확정 A 로고와 수정한 한국어 글꼴을 유지한다. UI는 흑백, 사진·일러스트는 원래 색이다. 한국어024회 커버 “오늘을 다시 읽다”를 회차 상세·구간 행·미니·전체 플레이어에 공통 적용한다. UI에 새로운 포인트 컬러를 추가하지 않는다. 커버의 색은 같은 이미지의 블러를 통해 플레이어로 이어진다.

## 이번에 정리한 것

- 문서에 섞여 있던 단색 표지·키트 영문 커버 규칙을 현행 한국어 커버 기준으로 정리했다. 통합 직전 문서와 단색 제작 표지는 history/에 사본 보존했다.
- `brand/briefly-cover.svg`와 brand manifest도 한국어 SVG를 가리킨다. `logos/a-cover.svg`는 이전 탐색 기록이다.
- `assets-manifest.json`에 현행14개 파일·SHA-256·출처·보존 기록을 구분했다. 생성 스크립트로 다시 만들 수 있다.
- 화면의 회차 제목을 tokens.json.edition.title의 “오늘을 다시 읽다”로 통일했다. 미니 바는 이슈 제목을 유지한다.
- 로고 비교 페이지의 선택 A 적용 예시도 현행 한국어 커버로 바꿨다. B–F의 옛 적용 시안은 기록으로 보존한다.

## 검사 결과

| 검사 | 결과 | 근거 |
|---|---|---|
| 전체 화면 | 8개 경로×라이트/다크16개, 로드·콘솔 오류 없음 | verification/screens.json |
| 공통 구조·터치·상태 | 799개 원본 상자, 최대 차이0.01554px,44px 터치·로고·선택 상태 통과 | verification/system-audit.json |
| 한국어 글꼴 | 233구간, 굵기와 가변축 일치·실제 명조 로딩·컴포넌트 넘침 검사 통과 | verification/typography.json |
| 내비게이션 | 12상태,89×44 슬롯·아이콘/라벨 중앙·마우스/키보드 이동 통과 | verification/navigation.json |
| 읽기·듣기·출처·저장 | 같은 이슈 이동·탐색·확대·저장·테마 전환 통과 | verification/flows.json |
| 갤러리·컴포넌트·비교 | 상태 전환과 실제 재질 프리뷰 격리 통과 | verification/pages.json |
| 에셋·커버 일관성 | 14파일 SHA-256, A 경로 유지, SVG/PNG 픽셀 동일,16화면 커버 연결·사진 무필터,3이슈×2테마 통과 | verification/final-consistency.json |

표준 본문·보조 문장 등10개 토큰 조합의 대비 값은 verification/contrast.json에 보존하며 이번에 해당 색 토큰은 바꾸지 않았다. 이 값은 모든 사진 배경·흐려진 미래 대본의 대비 보증이 아니다. 플레이어 미래 문장20%는 키트의 시각 상태이며 전체 대본은 불투명 텍스트로 따로 제공한다.

[16화면 한눈에 보기](previews/system-03-all-screens.png) · [브라우저 검토](final-review.html) · [에셋 사용 규칙](ASSET_GUIDE.md)

## 한계

한국어 적응을 원본과99% 픽셀 일치한다고 표현하지 않는다. 375×812 고정 비교 프로토타입이며 실제320/430 반응형 제품 구현은 포함하지 않는다. 미니의 반복 커버는 레이아웃용 같은 회차 표본이다. 기사·출처는 검토용 예시, 재생은 무음 타이머다. Flutter·백엔드·DB·배포는 변경하지 않았다.


검색창 수정 당시 기록: 원본 아이콘·Input 상자10개를 공통 검색 제어로 대체하여 원본 상자 검사는815개가 됐다. 새 검색 제어5상태의 크기·중앙·간격과 입력 동작은 verification/search-alignment.json으로 별도 검사한다. [검색창 비교](search-review.html).


버튼·카드 내부 정렬 후속 수정: [CONTENT_ALIGNMENT_REVIEW.md](CONTENT_ALIGNMENT_REVIEW.md). 현행 원본 상자 검사799개와 새 내부 조합 검사를 함께 사용한다. 수정하지 않은 버튼·설정 행도 원본 정렬을 확인했다.
