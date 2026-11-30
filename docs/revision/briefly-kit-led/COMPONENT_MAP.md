# 컴포넌트 대응표

| 키트 세트 / 샘플 ID | 보존 | Briefly 구현 | 값·변경 근거 |
|---|---|---|---|
| Tab Bar 2089:2515 / 1346:15590 | 검정 바, 4개 아이콘·레이블, 상단 콘텐츠 곡면 | `.tabbar`, `nav()` | 전체 컴포넌트 원본 375×142에는 콘텐츠 하단도 포함. 탭 바 자체 높이로 142를 복사하지 않음. 구현 86px에 하단 안전 여백 포함 |
| Navigation 1318:14331 / 908:17754 | 44px 부근 아이콘, 작은 중앙 제목 | `.subhead` | 상태 바 44px, 내비게이션 52px. 한국어 터치 영역 보강 |
| Search Field 1346:14856 | 회색 pill·돋보기·placeholder | `.search-pill`, `.search-field` | 홈 시각 높이 34px 안팎, 터치 44px. 검색 입력은 44px |
| Segmented Control 2089:2720 / 1346:15261 | 회색 트랙·선택 면 | `.segmented` | 라이트/다크/시스템, 선택 상태 aria-pressed |
| Slider 1908:2508 / 1908:2535 | 얇은 진행선·원형 손잡이 | `.timeline input` | 원본 시각 높이 12px. 구현 입력 영역 44px, 키보드 방향키 가능 |
| Button Icon 1871:13676 / 1871:13911 | 단색 선 아이콘·원형 버튼 | `.icon-btn` | 일반 44px, 재생 56px, 미니 44px |
| Listing 2129:8526 / 1616:6146 | 왼쪽 제목/보조 정보·오른쪽 요소 | `.issue-row`, `.settings-row` | 출처 수, 해당 구간 길이, 시작 시간 |
| Listing 2129:8527 | 위 메타·아래 제목 | `publisher()`, `row()` | 매체명→Briefly/주제; 게시 시각→회차 내 시작 위치 |
| Tool Bar/Button 1543:13602 / 1543:13603 | pill 보조/주요 버튼 | `.primary`, `.outline-button` | 단색 대비, 48px 주요 행동 |
| Toast 1535:5434 / 1535:5433 | 작은 알림 면과 설명 | `.toast` | 블루 아이콘 대신 흑백 문구, role=status |
| 아이콘 Linear 15개 | 실제 SVG 기하 | `icons.js` | `icon-provenance.json`으로 원본 추적 |

홈 사진 카드·기사 레이아웃·대본 플레이어는 단일 컴포넌트 PNG를 붙인 것이 아니라 화면 원본에서 조합 구조를 가져왔다. 실행 코드는 `app.js`와 `app.css`에 있다. 출처는 원본 댓글 진입 위치를 재해석한 Briefly 고유 패턴이다.
