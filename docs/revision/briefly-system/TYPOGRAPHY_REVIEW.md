# 한국어 글꼴 굵기 재검토 · 2026-10-25

사용자가 한국어 구현의 굵기가 키트 시안보다 무겁다고 지적했다. 원본 PNG, 저장된 Figma의 TEXT 노드·segments, 브라우저의 실제 font-weight와 wght 축을 비교했다. 키트 영문 구현과 원본 계약은 변경하지 않았다. 한국어가 다른 글자이므로 원본 PNG와 99% 같다는 판정으로 이 변경을 승인하지 않는다.

## 원인과 결정

1. 기존 명조 파일은 Noto Serif KR Bold 단일 파일이다. 피드의 원본 Playfair 600을 지정해도 한국어 글리프는 700 파일로 표시됐다. 읽기 제목은 별도 CSS에서 700으로 강제했다. 실제 가변 Noto Serif KR(200–900)을 추가하고 제목을 500으로 연결했다.
2. 한국어의 촘촘한 글자에 원본 600/700을 그대로 적용해 강조 면적이 커졌다. 한국어 UI에 400→400, 500→400, 600→500, 700→600이라는 명시적 적응을 적용한다. 이것은 원본 값의 수정이 아니라 언어별 시각 보정이다.
3. 새로 만든 버튼과 검색 결과에 600을 넓게 적용했다. 버튼 400, 검색 결과·출처 제목·본문 소제목 500, 시트 제목 600으로 역할을 나눴다. 본문·메타 400은 유지한다.
4. font-weight만 바꾸고 기존 font-variation-settings의 wght가 남으면 실제 굵기가 달라질 수 있다. 두 값을 함께 설정하고 font-synthesis:none으로 합성 굵기를 금지한다.

| 역할 | 원본 근거 | 이전 한국어 | 수정 한국어 |
|---|---|---|---|
| 읽기 제목 | 8201:27872, Playfair 24/32·600 | Noto Bold 700 | Noto Variable 500 |
| 피드 제목 | 8203:6435, Playfair 18·600 | 700 파일, 요청 600 | Noto Variable 500 |
| 카드 제목 | I8201:25545;6203:48619, PJS 16/24·600 | Pretendard 600 | Pretendard 500 |
| 홈 섹션 제목 | 8201:25557, PJS 20·700 | Pretendard 700 | Pretendard 600 |
| 플레이어 대본 | 8201:28999, PJS 18/28·700 | Pretendard 700 | Pretendard 600 |
| 일반 버튼 | I8203:6440;1877:11911, PJS 16·500 | 신규 버튼 600 | Pretendard 400 |
| 설정 항목 | I8201:29937;1856:13275, PJS 16·600 | Pretendard 600 | Pretendard 500 |
| 본문 | 8201:27875, PJS 16/24·400 | Pretendard 400 | 유지 400 |
| 내비게이션 라벨 | 원본 10/16·600 | 한국어 12/16·400 | 유지, 한국어 적응임을 문서에서 정정 |

확정 A 로고의 심벌·워드마크·표지 윤곽선은 변경하지 않았다. 영문, 숫자로만 된 원본 메타와 기기 상태 표시줄도 원본 값을 유지한다. 굵기를 낮추기 위해 opacity나 글자색을 바꾸지 않았다.

## 비교와 검증

- [브라우저 비교 화면](typography.html): 홈·읽기·플레이어·설정, 키트 원본 / 수정 전 / 수정 후.
- 이전 16개 렌더를 `previews/typography-before/`에 보존. 현재 16개 라이트·다크 화면은 `previews/*-light.png`, `*-dark.png`.
- `tools/check-typography.cjs`: 최초 검토는 16개 화면, 한국어 text run 228개. 시스템0.2에서 잔여 영문을 교체한 뒤 같은 검사를 다시 실행해 현재 233개를 검증했다. CSS 굵기와 variable wght 일치, 신규 컴포넌트 굵기·가로 넘침, font-synthesis, 폰트 로딩 검사 모두 통과.
- Chromium의 실제 렌더 글꼴 조회(CSS.getPlatformFontsForNode)로 읽기 제목에 커스텀 Noto Serif KR이 사용됨을 확인했다. 결과: `verification/typography.json`.
- 화면 로딩 검증 16개 모두 오류 없음: `verification/screens.json`.
- 글꼴 출처·라이선스·해시는 `assets/fonts/README.md`.

재검증: `node docs/revision/briefly-system/tools/check-typography.cjs` (8774 로컬 서버 실행 필요).
