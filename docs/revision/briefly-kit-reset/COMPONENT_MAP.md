# 컴포넌트 대응과 재구현 계약

PNG는 실행 가능한 위젯이 아니다. 아래 형태와 상태를 HTML/CSS로 재구현했으며, 앱 이식 시에도 의미 토큰과 상태 모델을 따라 별도 구현한다.

원본 기준 폴더: `docs/design/assets/news-podcast-ui-kit/`. ID/파일/변형의 기계 조회는 [component-index.json](review/component-index.json), 전체 원본 속성은 [components.json](../../design/assets/news-podcast-ui-kit/metadata/components.json).

| 원본 세트 / 대표 노드 | 원본 파일 (components/ 이하) | Briefly 컴포넌트 | 유지·변경 / 구현 위치 |
|---|---|---|---|
| Tab Bar 2089:2515 / 1346:15590 | tab-bar/tab-bar-property-1-mobile--1346-15590@2x.png | BottomNavigation | 검정 바, 선형 아이콘, 작은 라벨 유지. 4탭→오늘/지난 회차/저장 3탭. `app.js nav`, `app.css .nav` |
| Tool Bar / Button 1543:13602 / 1543:13603 | tool-bar-button/tool-bar-button-property-1-default--1543-13603@2x.png | ReadListenActions | 좌우 pill 버튼 패턴. 듣기 primary, 읽기 outline. `home`, `.actions` |
| Button 1555:3897 / 1313:14587 | button/button-property-1-48px-property-2-filled--1313-14587@2x.png | PrimaryButton | 48px 높이 채택, 텍스트+아이콘. 기본/호버/포커스/비활성 명세. `.button` |
| Navigation 1318:14331 / 908:17754 | navigation-bar/navigation-type-default--908-17754@2x.png | ScreenHeader | 뒤로/제목/행동 위계. 원본 전체 375×104를 터치 높이로 혼동하지 않음. `top` |
| Search Field 1346:14857 / 1346:14856, 1346:14871 | search-field/search-field-style-placeholder--1346-14856@2x.png / style-typing--1346-14871@2x.png | IssueSearchField | pill 형태, 입력·포커스·결과 없음. 원본 프레임 375×52, 새 입력 높이48. `search` |
| Segmented Control 2089:2720 / 1346:15261 | segmented-control/segmented-control-property-1-default--1346-15261@2x.png | ThemeSelector | 세그먼트 형태 유지. 일/주/월→라이트/다크/기기. 새 터치 높이44. `settings` |
| Slider 1908:2508 / 1908:2535 | slider/slider-progress-50--1908-2535@2x.png | EpisodeSeek | 원본320×12는 시각부. 새 input 터치44, 0–312초, 키보드 이동. `player .timeline` |
| Button Icon 1871:13676 / 1871:13911 | button-icon/button-icon-size-44px-state-outline--1871-13911@2x.png | IconButton | 44px 터치, 그림24px. 명시적 aria-label과 visible focus. `icon` |
| List 2129:8526 / 1616:6146 | listing/list-property-1-default--1616-6146@2x.png | IssueRow | 제목·보조정보·trailing object. 번호·짧은 cover로 변경. `row` |
| List / 2129:8527 | listing/list-property-1-variant2--2129-8527@2x.png | SourceRow / SettingsRow | 작은 메타 위, 제목 아래의 정보 계층. 출처는 본문성 설명 추가. `sources`, `settings` |
| Toast 1535:5434 / 1535:5433 | toast/toast-type-informative--1535-5433@2x.png | SaveFeedback | 작은 떠 있는 피드백 유지. role=status, 상태와 행동 이름 일치. `notify` |
| 화면 8201:29335 / 8201:29605 | screens/light/8201-29335.png 등 (components 밖) | EditionDetail | 커버·설명·목록 구성. 독립 컴포넌트의 원본인 것처럼 꾸미지 않음. `detail` |
| 화면 8201:28985 / 8201:28848 | screens/light/8201-28985.png 등 | FullPlayer | 현재 문장+타임라인+중앙재생. blur 대신 고정 의미색. `player` |
| 화면 8201:28587 / 8201:28928 | screens/light/8201-28587.png 등 | MiniPlayer | 커버·제목·10초·재생. 항상 하단바 바로 위, 내용 아래 여백. `mini` |
| 새 정의 | 해당 없음 | EditionCover / IssueSourceBundle | 세 구간 길이102/113/97초의 비율을 커버에 반영. 출처는 이슈에 귀속. `cover`, `sources` |

## 재사용할 상태 계약

- IssueRow: `editionRevisionId + issueId + order + title + readingSeconds + sourceCount + segmentStart/end`.
- Player: `audioState = pending | ready | failed`, `position`, `duration`, `playing`, `currentIssueId`. 썸네일과 텍스트·모든 재생 제어가 같은 값을 사용한다.
- 버튼: 기본·hover·pressed·focus-visible·disabled. 비활성 상태에는 사용할 수 없는 이유를 가까운 텍스트로 제공한다. 성공색만으로 저장을 표시하지 않고 ‘저장됨’/체크를 병기한다.
- 목록: loading·empty·error·content. 에러를 빈 목록으로 표현하지 않는다. 홈 skeleton은 실제 제목처럼 보이지 않는 덩어리로 제한한다.
- 모달/시트가 필요한 네이티브 단계: 포커스 진입·갇힘·닫기·원래 제어로 복귀, 배경 스크롤 차단. 이번 시안은 읽기·출처·재생을 페이지로 만들어 동작을 검토한다.

아이콘은 [icon-provenance.json](icon-provenance.json)의 15개 키트 Linear SVG에서 가져왔다. 원형은 유지하고 stroke/fill의 고정색만 `currentColor`로 변환했다. 아이콘을 자동으로 브랜드 심벌로 쓰지 않는다.
