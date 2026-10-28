# 한국어 화면 구현 · 2026-10-27

저장된 Figma 다크 PNG 30개에 대응하는 화면 **상태**를 기존 Expo 클라이언트에 구현했다. 같은 경로의 탭·스크롤·플레이어·입력 상태도 각각 한 상태로 세며, 30개의 독립된 페이지를 뜻하지 않는다. 원본을 한국어 콘텐츠와 Briefly의 기존 읽기/오디오 구조에 맞춰 적용했으므로 픽셀 일치 완료 판정은 하지 않는다.

- [원본과 실제 화면 비교](index.html): 7개 그룹, 다크만 표시, 원본과 구현을 같은 폭으로 나란히 표시.
- [애니메이션 선택 시안](motion-options.html): 현재 입체 카드와 차분한 이동 비교. 시안의 선택은 실제 앱 설정을 바꾸지 않는다.
- 실행 중인 앱: <http://127.0.0.1:8780/feed>. 앱 설정에서 다크 모드를 선택할 수 있다. 기존 시스템 테마 기본값은 유지했다.

## 구현 범위

| 그룹 | 상태 수 | 경로 및 동작 |
|---|---:|---|
| 시작·온보딩 | 5 | `/welcome`, `/sign-in`, `/onboarding?step=interests`, `publishers`, `building` |
| 홈·검색 | 6 | `/`, `/?view=grid`, `recent`, `world`, `sports`, `/search` |
| 피드 | 2 | `/feed?tab=for-you`, `following`; 카드 스와이프·양쪽 44px 화살표·키보드 좌우 이동 |
| 기사·댓글 | 5 | `/issues/seat`, 기사 하단 관련 글, `/player`, `/comments?issue=seat`, `&reply=sample-1` |
| 팟캐스트 | 7 | `/podcasts`, 미니 플레이어 상태, `/shows`, `/show?id=everyday`, `/episodes?show=everyday`, `/player`, `/playlist` |
| 설정 | 3 | `/settings`, `/topics`, `/reading-settings` |
| 알림 | 2 | `/notifications`, `/notification-settings` |

기사의 글꼴·본문 크기·줄 간격·제목 크기·강조·정렬은 실제 읽기 화면에 적용하고 저장한다. 피드의 가로 넘김은 카드 안 세로 스크롤과 구분한다. 목록 끝에서는 화살표가 비활성화된다. 검색·기사 링크·댓글/답글·공감·관심 주제·순서 변경·알림 선택·재생목록 변경은 연결된 UI에서 동작한다.

기존 통합 플레이어와 024회 샘플 음원을 재사용했다. 팟캐스트 표지는 디자인 자료이고, 재생 버튼은 실제 제공되는 샘플 구간으로 연결된다. 재생목록 순서는 로컬 표시 순서이며 자동으로 이어 듣는 원본 회차 순서는 바꾸지 않는다. 화면에 이 차이를 표시한다.

## 모션

- 추천/팔로잉: 드래그를 따라 이동·회전, 놓을 때 스프링으로 정착. 화살표도 같은 카드 위치를 변경한다.
- 화면 전환: 기존 짧은 이동(180~220ms)을 새 경로에 연결.
- 버튼: 누름 90ms와 스프링 복원, 선택 상태 180ms.
- 읽기 설정: 하단 시트 진입 220ms. 목록·완료 상태는 작은 나타남 효과.
- 운영체제의 동작 줄이기를 존중하며, 과도한 회전·이동을 줄인다.

## 서비스 연결 범위

로그인은 명시된 로컬 체험이다. 소셜 제공자 인증이나 실제 계정 생성은 수행하지 않는다. 이메일·비밀번호를 저장하거나 전송하지 않고 표시 이름만 저장한다. 댓글·팔로우·주제·알림 선택·재생목록은 해당 브라우저/기기에 저장되는 샘플이며 서버와 동기화하지 않는다. 푸시 알림 발송이나 실제 뉴스 수집도 이번 UI 구현 범위가 아니다.

답글 화면은 실제 입력창에 초점을 준다. 데스크톱 웹 캡처에 가짜 휴대폰 키보드를 그리지 않았다. 실제 Android/iOS 키보드·TalkBack·VoiceOver·신규 화면의 기기 성능은 별도 검증 대상이다. 이번에 APK를 설치하거나 기존 Note 빌드를 변경하지 않았다.

## 검증과 재현

- TypeScript 검사 및 전체 ESLint 통과.
- 단위 검사 11개 통과.
- 브라우저 전체 실행에서 26개 통과, 테마 기본값 변경으로 기존 라이트 검사 4개 실패. 시스템 기본값을 복원한 뒤 해당 4개와 피드 입력 3개를 다시 실행해 **7개 통과**했다. 고유 검사 30개의 시나리오를 모두 통과했다.
- 마지막 읽기 보정 후 명조+굵게 적용·두 미리보기·새로고침 지속·기본값 복원을 추가로 검증해 1개 통과했다. 실행 로그는 `client/verification/final-reading.log`에 남겼다.
- 정적 웹 32개 경로 export 성공. Android/iOS Hermes bundle export 성공. 이는 APK 빌드·설치나 iOS 실행 검증을 뜻하지 않는다.
- Chromium 375×812, DPR 1, 다크, 동작 줄이기 조건으로 30개 상태를 캡처. `pageerror`와 문서 가로 넘침 모두 0건. 전체 페이지 높이가 아닌 해당 화면의 실제 뷰포트 캡처다.
- 320/375/430/1280px의 기존 주요 5개 화면은 라이트·다크 반응형 검사에 포함된다. 신규 주요 흐름은 입력·저장·재생·탐색 검사를 추가했다.

`client` 폴더에서 실행한다. 미리보기 서버가 없으면 다른 터미널에서 `npm run preview`를 실행한다.

```powershell
npm run typecheck
npm run lint
npm test
npm run export:web
npx playwright test --output=verification/screen-implementation
npm run export:native
node tools/capture-screen-qa.cjs
node tools/build-screen-qa.cjs
```

`captures.json`은 실제 캡처 경로·시간·텍스트·런타임 오류·가로 넘침 결과를 담는다. 원본 PNG의 node ID와 SHA256도 보존했다. `references/`는 원본 복사본, `captures/`는 실행 앱의 캡처다. 스크린샷은 움직임의 한 프레임이며 모션 품질 측정 수치로 해석하지 않는다.

## 주요 소스

- 화면: `client/src/app`의 홈·피드·검색·온보딩·댓글·팟캐스트·설정 경로.
- 상호작용: `client/src/ui/FeedDeck.tsx`, `ReadingSettings.tsx`, `motion.tsx`, `PlayerNavigator.tsx`.
- 저장: `client/src/state/community.tsx`, `preferences.tsx`; 기존 `playback.tsx` 재사용.
- 데이터/자료: `client/src/data/feed-catalog.ts`, `community.ts`, `podcasts.ts`, `client/assets/feed`, `client/assets/design/community`, `client/assets/design/podcasts`.
- 검증: `client/test/browser/{feed,community,podcasts,reading-settings}.spec.ts`, 캡처/보고서 생성 도구 `client/tools/{capture,build}-screen-qa.cjs`.

새 런타임 의존성을 추가하지 않았다. 사용자·다른 세션의 백엔드 변경과 기존 Git 작업은 유지했다.
