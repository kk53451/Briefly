# Expo 1회차 기술 검증 기록

## 최신: Figma 기준 RN 재구현 · Note9 실제 캡처 · 2026-10-27

[실제 기기 비교 HTML](../docs/qa/mimikyu/2026-10-27/index.html), [실행·측정 보고서](../docs/qa/mimikyu/2026-10-27/REPORT.md), [APK·기기·화면별 캡처 매니페스트](../docs/qa/mimikyu/2026-10-27/native/manifest.json)가 최신 기록이다. 아래 웹 전용 구현·내비게이션 APK는 앞선 실행 이력이다.

- 한국어 다크 30개 상태를 실제 RN 컴포넌트로 재구현하고 Note9 release APK에 설치했다. 원본 프레임 PNG를 앱 UI로 사용하지 않는다.
- lint/typecheck, 단위 검사 11개, 구조 검사 실행기 테스트 3개, Expo 웹 45경로 export 통과. 브라우저 시나리오 35개를 범위별로 검증했다(기존 21·피드 3·팟캐스트 2·커뮤니티 5·읽기 설정 1·기사/에피소드 3). 실패 원인이었던 중복 접근성 버튼, slider ARIA, 오래된 메뉴 계약, 로컬 정적 서버의 `/issues/index.html` 해석을 수정하고 해당 시나리오를 재검사했다.
- 웹 30개 캡처에 pageerror·가로 넘침 없음. Android 키보드에서 발견한 댓글 입력창 가림은 상단 안전 영역 보정으로 수정했다. R3 기기 검증에서 입력창이 63px 이동하고 IME 위 20px 여유가 생겼다. 실제 입력·전송 활성·초안 삭제·키보드 닫힘 및 피드 양쪽 버튼·스와이프를 확인했다. PNG 30개는 R2 24개+R3 6개로, 화면별 APK 해시를 구분한다.
- 원본 375×812과 같은 크기의 웹 픽셀 일치율은 68.5–97.8%, 최저 영역 42.9%, 99% 통과 0/30. 구조 매칭 75/529, 속성 불일치 91, 겹침 1. 미매칭 454개를 성공 처리하지 않는다. 네이티브 캡처와 웹 점수를 구분한다.
- 실제 인증·푸시·새 팟캐스트 음원·댓글 서버 게시·추천 서버는 연결되지 않았다. 기존 024회 검증 음원의 실제 재생은 보존한다. iOS 실기기 검증은 하지 않았다.

검증일: 2026-10-25~26 (사용자 KST 세션 기준). Windows, Node 22.21.0, Expo 58.0.19, React Native 0.88.0, TypeScript 6.0.3.

2026-10-26 추가 확인: 사용자가 설치·실기기 테스트를 명시적으로 승인한 뒤 Galaxy Note9(SM-N960N, Android 10/API 29)에 `com.briefly.preview`를 설치했다. 설치 결과는 `Success`였고, 아래 실기기 검증까지 마쳤다. 이전 설치 명령의 정책 거절은 현재 차단 요인이 아니다. S9+에는 설치·실행·포트 변경·입력 명령을 보내지 않았으며 공유 ADB 서버도 재시작하지 않았다.

## 확인한 결과

### 한국어 화면 30개 상태 · 2026-10-27 · 웹/소스 적용

- 저장된 다크 시안을 7개 그룹으로 구현했다. 추천 피드에 스와이프·양쪽 화살표·키보드 이동, 읽기 설정에 실제 본문 적용·저장, 온보딩·댓글·주제·알림·팟캐스트 탐색에 연결된 로컬 동작을 추가했다. 기존 통합 오디오 플레이어를 재사용한다.
- [비교 HTML](../docs/qa/qa-compare/2026-10-27-implementation/index.html)과 [모션 선택 시안](../docs/qa/qa-compare/2026-10-27-implementation/motion-options.html)을 만들었다. 캡처 30개에서 pageerror·가로 넘침 0건. 30은 독립 페이지 수가 아닌 탭·스크롤·입력 등을 포함한 화면 상태 수다.
- 전체 lint/typecheck, 단위 검사 11개, 웹 32경로 export 통과. 브라우저는 전체 실행 26개 통과 후 실패한 테마 4개를 수정하고 관련 7개를 재검사해 통과했다. 추가로 명조+굵게 조합·저장·초기화를 강화한 읽기 설정 검사 1개도 통과했다. 고유 브라우저 시나리오는 30개다.
- Android/iOS Hermes export를 확인했다. 이번 화면 변경의 APK 설치·기기 실행 검증은 하지 않았으므로 아래 기존 Note APK 기록과 구분한다. 로그인·댓글·알림은 로컬 체험이며 실제 계정·서버·푸시 연동은 포함하지 않는다. 자세한 범위와 재현 명령은 [구현 보고서](../docs/qa/qa-compare/2026-10-27-implementation/REPORT.md)를 따른다.

### 내비게이션 좌우 곡선 · 2026-10-27 · 최신 설치

- 검은 바의 위쪽 `24px` 모서리 대신, 확정 시안의 `I8201_25549_6203_48866.svg`에서 가져온 52px 곡선이 콘텐츠 아래 양끝을 감싸도록 수정했다. `NavigationCap`이 양끝을 고정 크기로 그리므로 넓은 화면에서도 곡선이 늘어나지 않는다. 메뉴 슬롯·바 높이·안전 영역은 유지했다.
- lint/typecheck, 웹 export, 기존 메뉴 모션·플레이어 통합 검사 **7개** 통과. 320/375/430/1280px × 라이트/다크 8개 화면에서 가로 넘침 없음. 웹 캡처는 `verification/nav-{light,dark}-{width}.png`, 수정 전은 `verification/nav-before.png`다.
- Note9 모델·serial을 전용 ADB 5038로 확인한 뒤 release 빌드·설치 성공. 실제 라이트/다크 곡선과 오늘→설정→이슈→듣기→오늘 이동을 확인했다. 캡처·선택 상태 XML은 `verification/nav-note*`에 보존했다. 기존 미니 플레이어의 위치 복원도 확인했다. iOS 실기기는 확인하지 않았다.
- 현재 설치 APK: `C:/BrieflyReleaseEvidence/briefly-nav-curve-release.apk`. `C:/BrieflyRelease` 빌드 복사본은 원본과 소스·패키지 일치를 확인하고 이번 두 UI 파일을 동기화했다. 빌드 로그: `C:/BrieflyReleaseEvidence/nav-curve-build.log`. S9+·공유 ADB 5037·기존 서버는 변경하지 않았다. 이 변경에서는 성능 반복 측정을 수행하지 않았다.

### UIUX 성능 후속 · 2026-10-27 · 최신 설치

- 재생 시간 구독을 작은 컨트롤로 분리하고 화면 전체의 opacity·텍스처 토글을 제거했다. Note release 하단 네 탭 순환 p99 **113→97ms**, 플레이어 접기·펼치기 **44→53ms**. 50ms 초과 탭 비율은 거의 같고 플레이어 표본 수가 달라 전체 개선으로 판정하지 않는다.
- 사용자 요청대로 준비·워밍업·기능 흐름까지 **총 26회에서 기기 테스트 종료**. 웹 21개, 계약 7개, typecheck/lint/export/build/install 통과. Note의 끝에서 다시 재생·일시정지 탐색 후 시스템 제목/위치 갱신·10초 이동도 확인했다.
- 이슈/뉴닉 디자인은 다른 세션에서 진행한다는 사용자 변경에 따라 이번 UI 변경을 복원했다. 현재 APK는 `C:/BrieflyReleaseEvidence/briefly-ux-performance-20261027-release.apk`이며 개발 서버 없이 실행된다. SHA256·회차별 증거·한계는 [PERFORMANCE-UIUX-20261027.md](PERFORMANCE-UIUX-20261027.md)를 따른다. S9+·공유 ADB·웹 서버 PID는 유지했다.

### 재생 아이콘 중앙 정렬 · 2026-10-26 · 최신 설치

- `▶`/`Ⅱ` 문자 대신 공통 `PlaybackIcon` SVG를 전체·미니 플레이어와 모션 시안에 적용했다. 24×24 좌표 안에서 삼각형의 시각적 무게중심과 일시정지 막대를 중앙에 맞춰 글꼴 여백 영향을 없앴다.
- Note의 실제 캡처에서 버튼 중심 대비 재생 아이콘의 픽셀 무게중심은 이전 x=-7.28px → 수정 x=+0.12px, y=+0.09px였다. 전체·미니 모두 같은 결과였고 일시정지는 x/y=0px였다. 재생→일시정지 전환과 마지막 정지 상태도 확인했다. 근거: `verification/play-alignment/results.json` 및 네 상태 PNG.
- typecheck/lint, 웹 export, 브라우저 플레이어 회귀 4개, release 빌드·Note 설치 통과. S9+·공유 ADB·기존 서버 PID는 유지했다. 이 작은 아이콘 수정에 p99를 다시 측정하지 않았으며 아래 수치는 직전 APK의 기록이다.
- 현재 설치 APK: `C:/BrieflyReleaseEvidence/briefly-play-alignment-release.apk`, 50,451,347 bytes, SHA256 `24c30dd9e66bbeff7a41cbdfe529eea5889a685602fef81a87d4c77e0f564bfd`. 빌드 로그 `play-alignment-build.log`(1분 28초). Note는 전체 플레이어·일시정지로 열어 두었다.

### 탭 전환 p99 후속 개선 · 2026-10-26 · 최신

- Note의 이전/최종 release를 각각 12왕복 × 2배치 비교했다. 합산 프레임 시간 p99 **61 → 48ms**, 50ms 초과 **49/2,203 → 16/2,137**. 최종 두 배치는 모두 p99 48ms였다. **16.7ms 목표는 미달**이며 입력→첫 프레임 지연의 p99는 별도 측정 대상이다.
- 매 프레임 Text 색 commit과 큰 배경의 합성 비용을 줄였다. Android 동기 속성 갱신 플래그와 Android 전용 Gesture Handler Pressable을 함께 적용했다. 캐시 정책은 아래 이전 기록과 달리 시트가 보이는 동안 유지한다. 가로 띠가 남던 중간 후보를 시각적으로 보정해 최종 APK로 재측정했다.
- Note에서 재생·미니 일시정지·탐색·10초 이동·같은 이슈 읽기·테마 전환을 확인했다. 최종 APK의 재생 중 전환에서 미디어 세션 state=3을 유지했고, ACTION_CANCEL·180ms 재잡기·드래그 중 Back과 중간 화면 영상도 점검했다. 웹 21개 및 마지막 보정 후 플레이어 7개, 계약 7개, lint/typecheck/export/build 통과.
- 설치된 최종 APK는 `C:/BrieflyReleaseEvidence/briefly-p99-release.apk`이며 PC 개발 서버 없이 실행된다. S9+·공유 ADB 5037·기존 Metro/정적 서버는 유지했다. 실험별 수치·제외한 변경·검사 도구의 제약·재현 방법은 [PERFORMANCE-P99.md](PERFORMANCE-P99.md)를 따른다.

### Note9 릴리스 모션 측정 · 2026-10-26

- release / Hermes / R8 APK를 Note에 설치해 비교했다. JavaScript·에셋 내장, DEBUGGABLE 없음. 테스트 키로 서명한 로컬 릴리스이며, 현재 Note는 이 빌드를 사용한다. **PC 개발 서버 연결이 필요하지 않다.**
- 제목의 매 프레임 레이아웃 변경을 transform으로 바꾸고, 드래그 중 표지·제목·미니 진행선 겹침을 제거했다. Android의 배경·대본 캐시는 움직이는 동안만 유지한다.
- 일시정지 느린 드래그 p90: 기준 **26ms → 최종 20~21ms**. deadline missed는 **73/341 → 28/365, 28/369**. 탭 전환 p90 **30~36ms** 지연은 남아 있어 전체 60fps 달성으로 표현하지 않는다. Samsung framestats가 2행만 제공해 전체 gfxinfo 히스토그램을 합산한 ms 구간 값이다.
- 재생 중 12전환에서 시스템 재생 유지, 실제 중간 드래그 CANCEL/Back, 놓은 뒤 180ms 재잡기, 대본 스크롤·읽기 복귀를 확인했다. 앞 절의 네이티브 취소 미검증 범위 중 이 입력 시나리오는 이번에 추가로 검증했다.
- 수정 후 웹 15개, 최종 캐시 보정 후 통합 4개와 계약 7개, lint/typecheck·웹 export 통과. Android release 빌드·설치 성공. iOS, 장시간·고온 성능, 모든 시스템 중단 상황은 별도다.
- D: 공간 부족 때문에 생성 빌드 중간 파일을 C:로 **보관 이동**하고 릴리스 복사본에서 빌드했다. 원본 작업 위치는 바꾸지 않았다. 전용 ADB 5038만 사용했고 공유 5037/PID 17020과 S9+는 변경하지 않았다.
- 수치·조건·APK 해시·재현 방법·한계는 [PERFORMANCE.md](PERFORMANCE.md)에 기록했다.

### 기존 플레이어 통합 · 2026-10-26

- 루트의 `PlayerNavigator`/`PlayerFrame`이 미니·전체 플레이어를 하나의 지속되는 시트로 표시한다. 이전 읽기 화면은 같은 descriptor/key로 남겨 스크롤과 출처 상태를 유지한다. `/player`의 주소·history는 Expo Router SDK 58의 custom navigator + StackRouter가 담당한다. 별도의 오디오 엔진을 만들지 않았다.
- 제품과 시안이 `usePlayerMotion`을 공유한다. 드래그 도중 설정으로 이동했을 때 시트가 중간 위치에 남던 문제를 새 회귀 검사에서 재현했다. 라우트 변경 시 활성 제스처를 무효화하고 현재 목표로 정착시키도록 수정했다. 제스처 완료의 URL 변경은 이미 진행 중인 속도 기반 스프링을 다시 시작하지 않는다.
- 전체 브라우저 **21개**, 데이터/좌표 계약 **7개** 통과. 최종 미니 진행선·진입 중복 방지·초기 HTML의 숨겨진 시트 보정 후 기존 읽기 흐름, 통합, 정적 HTML 검사 **6개**를 다시 통과했다. 최초 레이아웃 측정 전 미니 시트가 보이지 않도록 표시 여부를 opacity에도 반영한다. 표지 DOM 유지, 읽기 DOM/스크롤/출처 상태, 오디오 증가, Back/Forward, `/player` 직접 진입·새로고침, Escape/포커스, 현재 구간으로 읽기 복귀, 드래그·재잡기·라우트 변경 중 취소, 낮은 화면과 Reduce Motion을 검사한다.
- lint/typecheck, SDK 호환 점검, doctor **20/20**, 웹 **12경로**, Android/iOS Hermes export 통과. `tsconfig`가 export 산출물 JS까지 포함해 내보내기 도중 사라지는 파일을 검사하던 문제를 발견했다. TS/TSX를 검사 대상으로 명시하고 기존 전이 의존성의 `@types/node` **26.6.5**를 같은 버전의 직접 개발 의존성으로 선언해 테스트 타입도 검사한다. 런타임 네이티브 의존성은 변경하지 않았다.
- Note9에서 새 JS를 기존 Gesture Handler 3.3.0 APK에 로드하고 Briefly 앱만 완전히 재실행했다. 읽기 화면을 내려 출처를 펼친 뒤 ‘이 구간 듣기’로 진입했다. 음악 재생 중 Android Back으로 접은 직후 시스템 세션은 **state=3, speed=1.0**, 같은 제목을 유지했다. 일시정지 후 읽기 화면의 문단·버튼 좌표와 ‘출처 2개 접기’ 상태가 진입 전과 같았다.
- Note의 손잡이 위/아래 드래그, 미니 표지 탭, 대본 스크롤 중 시트 위치 유지, 1:25 음악 → 1:50 도시 탐색·제목/대본 갱신, ‘같은 이슈 읽기’로 도시 기사 복귀를 확인했다. `verification/integrated-*.png/xml/txt`에 화면과 시스템 상태를 남겼다. 최초 탐색 시도는 펼침 애니메이션 도중 입력해 적용되지 않았고, 정착된 화면을 확인한 뒤 재시도해 검증했다.
- Note의 Briefly를 완전히 종료한 뒤 `/player`로 직접 실행해 1:50 일시정지 위치 복원과 Android Back의 도시 기사 복귀도 확인했다. 최종 화면은 기존 전체 플레이어·1:50 일시정지로 열어 두었다(`integrated-direct-player`, `integrated-direct-back`, `integrated-ready`).
- Note 전용 ADB 5038이 시작 시 타임아웃됐다. 포트·실행 파일·명령행으로 소유를 확인한 전용 PID만 종료하고, USB 제외 필터를 유지한 `server nodaemon`을 숨김 프로세스로 실행해 복구했다(`ADB_LIBUSB=0`, mDNS 자동 연결 없음). 이후 동일 연결로 테스트했다. 공유 ADB **5037/PID 17020**, S9+, PC 8081에는 변경하지 않았다. 복구 후 최종 전용 서버 PID는 23960, Metro 8781은 21636이다. PID는 다음 실행에서 재확인해야 한다.
- **한계:** 재잡기·진행 중 라우트 변경 취소의 자동 검증은 웹 기준이다. Note에서 분리된 `input event`로 DOWN/MOVE/UP을 주입했지만 화면이 실제 드래그 상태로 바뀌지 않아 네이티브 취소 검증 통과로 세지 않았다. 실제 시스템 취소/빠른 재잡기 체감, TalkBack/VoiceOver, iOS 실기기, release 성능은 남아 있다. 전역 Gesture Handler 사용으로 웹 공통 JS는 약 **1.2MB raw**로 늘었으며, 이전 944KB 기록보다 이 값이 최신이다. 기존 CLI 감사 high 5건과 debug 프레임 지연 기록도 여전히 유효하다.

### 직접 조작 플레이어 시안 · 2026-10-26

- 두 모션 문서 검토 후 `/motion-preview`를 추가하고 설정에서 진입하도록 연결했다. 같은 시트·표지·제목이 확장/축소되며, 손잡이 드래그에 정상 범위 1:1 이동, 경계 저항, 놓는 속도에 따른 정착, 진행 중 재잡기를 구현했다. 기존 `/player`의 전역 전환 구조는 유지한다. 구체적인 범위는 [적용 제안 9절](../docs/design/briefly-motion-application-2026-10-26.md#9-구현한-시안--2026-10-26)에 기록했다.
- Gesture Handler를 Expo SDK 58 권장 **~3.3.0** 직접 의존성으로 정렬했다. `expo install --check`, `expo-doctor` **20/20**, lint/typecheck, 계약 검사 **7개**, 브라우저 검사 **17개**, 웹 **12경로** export, Android/iOS Hermes export를 통과했다. iOS 실행 검증은 아니다.
- 새 브라우저 검사 3개는 실제 재생 유지·재생 중 End/Home 탐색·기존 미니 플레이어 복귀, 핸들 경계 저항·움직이는 시트 재잡기·제스처 중 화면 크기 변경·전환 중 다른 경로 이동, Reduce Motion·낮은 가로 화면·Escape·포커스 복귀를 확인한다. 좌표 계약 3개는 저항의 연속성/상한, 양쪽 경계 역변환, 화면 속도와 목표점 선택을 검증한다.
- 웹에서 재생 중 End를 누르면 135.9초 탐색 직후 이전 시간으로 다시 탐색하는 현상을 재현했다. range의 `input`과 `change`가 지연된 제어값으로 중복 처리되는 경로를 `onInput` 한 번으로 제한했다. 수정 후 신규 재생 중 탐색 검사와 기존 전체 플레이어의 Home/End·끝에서 재생 검사가 모두 통과했다.
- Android arm64 debug APK 빌드와 **Note9 설치 Success**를 확인했다. 새 Gesture Handler를 반영해 Briefly Metro 8781만 다시 실행했다. 전용 ADB 5038·Note Wi-Fi 연결을 사용했고, 공유 ADB 5037 PID 30128은 유지됐다. S9+에는 명령을 보내지 않았다.
- Note에서 직접 경로 진입, 미니 표지 탭 확장, 손잡이의 위/아래 드래그 정착, 대본 스크롤 중 시트 위치 유지, Android 뒤로가기로 축소, 실제 슬라이더 탐색에 따른 0:54 음악 → 1:49 도시 제목·대본 교체를 확인했다. 재생 중 뒤로가기로 축소한 직후 시스템 세션은 **state=3, speed=1.0**, 같은 음악 이슈였다. 이후 시스템 일시정지로 멈췄다.
- 읽기로 돌아가기 버튼으로 접은 뒤 설정으로 이동하면 기존 미니 플레이어에 1:49가 유지됐다. 설정 카드로 시안에 다시 진입하는 흐름까지 확인했고, 최종 Note는 시안의 접힌 상태·1:49 일시정지로 열어 두었다(`preview-native-settings`, `preview-native-ready`).
- 근거는 Git 제외 `verification/preview-native-*.png/xml`, `preview-native-back-playing.txt`, `browser-results.json`, `android-gesture-build.log`, `web-export-motion.log`, `native-export-motion.log`에 있다. 대본 스크롤 직후 첫 UI dump가 생성되지 않아 실패로 처리했고, 정착 뒤 새 XML을 생성해 확인했다. 오래된 XML을 현재 화면으로 사용하지 않았다.
- **남은 범위:** 재잡기 자동 검증은 웹과 좌표 함수 기준이다. Note에서 빠른 재잡기 체감·시스템 제스처 취소·실행 중 화면 회전, TalkBack/VoiceOver, iOS 실기기, release 성능은 별도로 확인해야 한다. 시안의 전역 라우트 통합과 60fps 보장을 완료로 표현하지 않는다. 기존 debug 프레임 지연 및 CLI 감사 잔여 항목도 아래 기록대로 남는다.

### Reanimated 사용감 개선 · 2026-10-26

- 공통 모션 계층을 추가했다. 카드·버튼 90ms 눌림/스프링 복원, 화면 180~280ms 진입, 하단 메뉴 선택 180ms, 화면 모드 테두리 220ms, 출처 펼침·미니 플레이어 높이 220ms, 진행선 250ms, 구간 제목·대본/저장 아이콘 220ms 반응이다. 반복 장식 모션은 없다.
- 화면 전환은 영속 Slot 바깥의 presentation view만 움직인다. 루트 오디오 엔진을 remount하지 않으며 기사 HTML은 초기 opacity 1이다. 일반 이동은 짧은 좌우 이동, 플레이어 진입·복귀는 상하 이동으로 구분한다. Android는 전환하는 300ms 동안만 하드웨어 텍스처 캐시를 켠다.
- OS reduced motion을 시작 시와 실행 중 모두 반영한다. 줄이기 모드에서 이동·축소는 제거하고 상태는 즉시 표시한다. 링크의 ref·키보드 핸들러와 포커스 표시를 유지한다. 미니 플레이어 높이는 내용 실측에 맞춘다.
- 웹 검사 중 같은 이슈 ID를 인접한 제목/대본의 React key에 중복 사용한 문제를 발견해 제목 key에 별도 접두어를 추가했다. 빠른 seek 때 이전 제목이 남는 문제가 해결됐다.
- Note에서 미니 플레이어를 접었다 펼칠 때 내부 높이가 0으로 측정되는 경우를 발견했다. 내용을 독립적으로 측정하도록 배치하고 Android의 소수점 높이를 정수로 정규화했다. 최종 앱을 완전히 재실행해 0:53 위치 복원과 미니 플레이어 표시를 확인했다(`note-motion-final-ready.png/xml`). 마지막 측정 보정 뒤 읽기→미니 플레이어와 reduced motion 회귀 검사도 다시 수행했다.
- 최종 Note에서 전체 플레이어를 다시 열고 같은 이슈 읽기로 돌아온 뒤에도 0:53의 미니 플레이어가 유지됐다(`note-motion-final-return.png/xml`). 전환이 끝난 정지 화면에서 2초간 gfxinfo 추가 렌더 프레임은 0이었다. 최종 측정 보정 이후 lint/typecheck·웹 핵심 흐름/reduced motion 2개·Android/iOS export를 다시 통과했다.
- 계약 테스트 4개, 기존 브라우저 11개 및 새 모션/접근성 3개가 통과했다. 새 검사는 누른 채 밖으로 이동 후 복원, 연속 이동 후 원점 복귀, 키보드 Enter·포커스, 실행 중 reduced motion 변경, 출처 접힘, JavaScript 없는 본문 표시를 확인한다. lint/typecheck, 웹 11경로 export, Android/iOS Hermes export도 통과했다. iOS 실기기 검증과는 구분한다.
- Note9에서 테마 전환·하단 탐색·표지→전체 듣기·0:42→0:52 구간 교체·제목/대본 변경·재생 중 읽기 복귀·미니 플레이어·저장/취소·출처 펼침을 확인했다. 읽기 복귀 중 native media state=3, speed=1, 음악 제목이 유지됐으며 확인 후 일시정지했다. `note-motion-*.png/xml/txt`, `note-motion.mp4`에 기록했다. HMR 중 중복 native view 등록 오류가 한 번 발생해 Briefly 앱만 완전히 재실행했고 새 프로세스에서 재확인했다. 공유 ADB와 S9+에는 변경하지 않았다.
- **성능 한계:** Note9 debug 빌드에서 녹화 없는 연속 8회 이동의 gfxinfo는 캐시 적용 전 132프레임/median 22ms/p90 93ms, 적용 후 146프레임/median 21ms/p90 46ms였다. 후자의 janky frames는 109/146으로 여전히 높다. 작업 부하·화면 구성·개발 빌드의 영향을 포함한 작은 표본이며, 60fps 확보 또는 안정적인 성능 개선율을 주장하지 않는다. 배포용 최적화 빌드의 장시간 frame profiling은 남아 있다.
- 웹에서 Reanimated를 실제 사용하면서 공통 JS 번들이 약 216KB→942KB(압축 전)로 증가했다. 이번 결과는 상호작용 개선이며 초기 로딩 최적화 완료를 의미하지 않는다.

### 의존성 및 개발 세션 격리 · 2026-10-26 추가

`npm outdated`, 전체 전이 의존성, Expo 권장 버전, peer 범위를 먼저 확인했다. 기존 직접 의존성을 무조건 최신 major로 올리지 않고 다음 호환성 판단을 적용했다.

| 후보 | 결정 |
|---|---|
| Expo 58.0.19 / RN 0.88.0 | 현재 SDK 조합 유지 |
| React / React DOM 19.3.0 → 19.3.1 | RN renderer가 19.3.0과 일치를 요구하므로 유지 |
| Async Storage 2.2.0 → 3.1.1 | Expo 권장 2.2.0 유지, major 이관 별도 |
| Slider 5.2.1 → 5.2.2 | SDK 권장 exact 5.2.1 유지 |
| ESLint 9.39.5 → 10.13.0 | eslint-plugin-react 7.37.5의 peer가 9까지여서 보류 |
| TypeScript 6.0.3 → 7.0.2 | 현재 typescript-eslint의 지원 범위 <6.1이므로 보류 |
| Reanimated / Worklets | `npx expo install`로 4.7.1 / 0.13.0 직접 의존성 추가. 기존에는 Router 경로의 전이 의존성이었음 |

전이 패치 갱신 과정에서 optional `@emnapi/wasi-threads`의 최상위 해석이 1.2.1→1.2.3으로 정리됐다. `bplist-parser`는 다른 소비자의 exact 요구로 0.3.1을 유지했다. lockfile override나 강제 audit fix는 적용하지 않았다. `npm ci`로 재현 설치까지 성공했다. npm ls의 일부 optional WASM helper extraneous 표시는 남지만 명령은 종료 코드 0이며 CI 설치는 성공했다.

[Expo SDK 58 Reanimated 지침](https://docs.expo.dev/versions/v58.0.0/sdk/reanimated/)과 [공식 호환표](https://docs.swmansion.com/react-native-reanimated/docs/guides/compatibility/)에 따라 Babel은 기존 babel-preset-expo 자동 설정을 사용한다. 실제 `worklet` 함수를 변환해 `__workletHash` 생성을 확인했다. 임시 루트 import로 Note 네이티브 초기화와 정상 화면을 확인한 뒤 해당 import는 제거했다. 아직 사용하지 않는 코드를 웹 초기 번들에 포함하지 않도록 했으며 최종 web layout 번들은 다시 19KB다. 실제 UI 애니메이션은 추가하지 않았다.

검증: Expo install check, doctor **20/20**, lint, typecheck, 계약 테스트 **4개**, 브라우저 테스트 **11개**, Android/iOS Hermes export 통과. Android Gradle 빌드는 **BUILD SUCCESSFUL**, 386개 작업(25 실행)이다. 새 APK를 Note Wi-Fi 연결로 설치해 `Success`를 확인했으며 `note-isolated-reanimated.png`에 정상 화면과 기존 위치 2:06의 미니 플레이어를 남겼다. 이번 추가 실행은 설치·초기화 확인이며 이전의 전체 백그라운드 시나리오를 모두 재실행한 것은 아니다.

격리 검증: 공유 ADB **5037 PID 30128**은 유지했고, 전용 **5038** 및 Metro **8781**을 별도로 실행했다. 처음에는 전용 서버에도 Note USB 검색을 허용했으나 응답이 멈춰 소유가 확인된 5038 프로세스만 종료했다. 이후 unmatched `--one-device` 필터로 모든 USB 검색을 제외하고 Note Wi-Fi `:5556`만 연결하자 설치·상태 조회·reverse·앱 실행이 통과했다. mDNS 자동 연결도 껐다. 실행 스크립트가 대상 모델과 하드웨어 serial을 둘 다 검증하고, 포트 충돌 시 다른 포트를 고르거나 기존 프로세스를 종료하지 않는다. 공유 5037과 S9+에 대한 변경 명령은 수행하지 않았다. 별도 세션의 전역 프로세스 종료까지 막는 OS 격리는 아니므로 다른 세션 역시 전역 종료를 피해야 한다.

최종 `npm audit` 결과는 **high 5건**이다. Expo CLI 전이 경로의 node-forge / Zod이며 호환 가능한 해결책을 적용하지 못했다. node-forge는 조회 시 최신 1.4.0도 영향 범위였고, Zod 4 강제 적용은 CLI의 Zod 3 요구와 충돌한다. audit가 제시한 Expo 44 다운그레이드는 적용하지 않았다. 증거는 ignored `verification/dependencies-*.json`, `android-reanimated-build.log`, `worklets-transform.js`에 있다.

| 항목 | 결과와 근거 |
|---|---|
| TypeScript | `npm run typecheck` 통과 |
| ESLint | `npm run lint` 통과. 렌더 중 ref 변경 제거, hydration snapshot 사용, 잠금 화면 메타데이터 의존성 정리 |
| 회차·음성 계약 | `npm test` 4개 통과: 버전, 중복 이슈, 구간 경계/공백/겹침, 오디오·원고 해시 |
| 웹 HTML | `npm run export:web` 통과. 이슈 3개 직접 경로의 본문·제목이 JavaScript 실행 전 HTML에 포함 |
| 브라우저 | `npm run test:web` 11개 통과, Chromium. 실제 구간 재생·이동 중 유지·저장·테마/재생 위치 복원·검색·키보드 seek·끝에서 재생 |
| 레이아웃 | 320/375/430/1280px × 라이트/다크 × 5화면 = 40개 캡처. 가로 넘침 없음, 실제 폰트 로드·배경 토큰 확인 |
| 네이티브 JS | `npm run export:native` Android/iOS Hermes 번들 생성 통과 |
| Expo 의존성 | `npx expo-doctor` 20/20 통과. expo-audio가 요구하는 expo-asset을 직접 의존성으로 추가 |
| Android APK | Windows 경로 제한 보정 후 arm64 개발 APK 빌드 통과. Gradle `BUILD SUCCESSFUL`, 545개 작업, APK 86,857,308바이트 |
| Note9 실기기 | APK 설치·구간 재생·읽기 복귀·미니 플레이어·탐색·백그라운드·화면 꺼짐·미디어 키·딥링크·위치 복원 통과. 상세 근거는 아래 |

재실행 결과는 Git에서 제외한 `verification/browser-results.json`, 화면 PNG, `verification/android-build.log`에 남는다. 원본 디자인의 과거 검증 JSON을 덮어쓰지 않는다.

Android 빌드는 `npx expo prebuild --platform android --no-install` 이후 `android/`에서 `./gradlew.bat assembleDebug -PreactNativeArchitectures=arm64-v8a --max-workers=4 --console=plain`으로 검증했다. 결과는 `android/app/build/outputs/apk/debug/app-debug.apk`다. Metro 개발 서버가 필요한 debug APK이며, 독립 실행용 배포 패키지는 아니다. 아래 기기 검증은 이 APK에 최신 JavaScript를 Metro로 제공해 수행했다.

## Note9 실기기 결과 · 2026-10-26

- 첫 기사를 읽고 ‘이 구간 듣기’를 누르면 플레이어로 이동해 0초부터 재생됐다. 재생 위치가 다음 이슈로 넘어갈 때 제목·대본·시스템 미디어 제목도 변경됐다.
- 플레이어의 ‘같은 이슈 읽기’로 도시 기사에 복귀했을 때 미니 플레이어가 1:50을 표시하며 계속 재생됐다. `note-read-during-audio.png`와 `note-media-reader.txt`에 근거가 있다.
- 도시 기사의 ‘이 구간 듣기 · 1:32’로 시작한 시스템 재생 위치는 92.797초였다. `note-city-chapter-playing.txt`, `note-city-chapter-paused.png`.
- 홈 화면에 둔 동안 0.044→21.002초, 화면 `OFF` 상태에서 21.002→45.095초로 진행됐다. 수정 후 재검증에서도 화면 `DOZE_SUSPEND` 상태로 약 30초간 93.967→123.934초 진행됐다. `note-background-*.txt`, `note-screen-off-*.txt`, `note-final-*.txt`.
- 화면을 끈 상태의 시스템 미디어 pause/play 명령에 각각 `state=2, speed=0`과 `state=3, speed=1`로 응답했다. 잠금 화면의 실제 버튼 터치와 구분한다.
- 10초 앞으로 이동 시 0:49→0:59와 음악 이슈 표시를 확인했다. 네이티브 슬라이더로 도시 구간을 선택한 뒤 앱의 1:54와 시스템의 114.718초, 도시 제목이 일치했다. `note-seek-forward.png`, `note-slider-city.png`, `note-slider-city-media.txt`.
- 앱을 force-stop한 후 `briefly-preview://player`로 다시 열어 1:02 위치를 자동 재생 없이 복원했다. `note-cold-restored-ready.png`와 미디어 상태 로그.
- 최종 코드에서 lint·typecheck·웹 테스트 11개(44.8초)·Android/iOS 번들 내보내기를 다시 통과했다. 기본 계약 테스트 4개는 이전 검증에서 통과했으며 계약·에셋은 이번 기기 테스트에서 바꾸지 않았다.

기기 증거 파일은 모두 Git에서 제외한 `verification/`에 있다. 재생 중 Android UIAutomator가 idle 상태를 얻지 못한 XML은 현재 화면 근거로 사용하지 않았다. 움직이는 화면은 실제 PNG와 시스템 재생 상태로, 정지한 화면은 새 파일에 성공적으로 생성한 XML로 확인했다.

## 실제로 해결한 문제

- **정적 렌더링:** expo-audio가 Node에서 `Audio`를 생성하던 오류를 해결했다. HTML은 유효한 초기 상태로 렌더링하고 브라우저 mount 후 실제 플레이어를 만든다.
- **링크:** Expo Router의 `asChild`에 스타일 배열을 넘기면 DOM 렌더링이 실패했다. 링크 자식의 스타일을 flatten하고 정상 링크 의미를 유지했다.
- **페이지 정보:** React 웹 메타데이터를 정적 출력에 포함하고, `<title>`에는 단일 문자열을 전달했다. 문서 언어는 `ko`다.
- **색·접근성:** 흰색 원본 아이콘을 테마에 맞게 표시하고, 저장·테마·출처 상태를 ARIA 속성에도 반영했다.
- **플레이어:** 같은 커버 배경 위에 타임라인을 표시하고 대본을 별도 스크롤 영역으로 구성해 재생 제어를 노출했다. DOM 키보드 range와 네이티브 slider를 플랫폼별로 사용한다.
- **Windows 네이티브 빌드:** RN codegen C++ 경로가 Ninja의 260자 제한을 넘었다. `plugins/with-short-cmake-paths.cjs`가 CMake의 `CMAKE_OBJECT_PATH_MAX=240`을 추가한다. [CMake 공식 경로 길이 설정](https://cmake.org/cmake/help/latest/variable/CMAKE_OBJECT_PATH_MAX.html)에 따른 보정이며 저장소 이동이나 시스템 정책 변경은 하지 않는다.
- **USB 개발 연결:** Windows에서 `--localhost`가 IPv6 `::1`에만 바인딩돼 IPv4 ADB reverse로 접근하지 못했다. `start:usb`가 IPv4 우선 DNS 설정으로 127.0.0.1:8781에 서버를 연다. USB 응답이 멈춘 경우에는 사용자가 Note만 재연결했고 공유 ADB 서버는 유지했다.
- **정지 상태의 시스템 재생 정보:** 구간을 이동해도 기존 제목과 위치가 시스템 세션에 남았다. 이미 재생을 시작한 플레이어에 한해 정지 중 구간·위치 변경에도 세션 정보를 갱신하도록 수정했다. 제목만 갱신하면 Android 10에서 위치가 오래된 값으로 남는 것도 실기기로 확인해 함께 보정했다. 최초 복원만으로 잠금 화면 제어를 등록하지 않는다. [Expo Audio 58 공식 API](https://docs.expo.dev/versions/v58.0.0/sdk/audio/).

## 남은 검증과 한계

- Note9의 장시간 절전·잠금 화면 버튼 터치·통화 중단·유선/블루투스 이어폰 해제는 아직 검증하지 않았다. 화면 꺼짐 검사는 짧은 샘플 재생 범위다. 기기 스피커 음질을 사람이 청취해 평가한 결과는 아니다.
- debug 실행 중 Expo CLI HMR 연결 경고가 나타났고, 그때 Note의 `adb reverse --list`가 비어 있음을 확인했다. 재로드 시 번들을 읽지 못했으나 Note에만 `tcp:8081 → tcp:8781`을 재설정하고 앱을 재실행해 복구했다. 최종 `note-ready-restored.png`에는 2:06의 정지 상태와 정상 플레이어가 표시되고 경고는 없다. 전달 규칙이 풀린 원인과 장시간 USB 안정성은 추가 확인이 필요하다. Note 앱의 개발 번들 주소는 `127.0.0.1:8081`로 설정했으며, 독립 실행 release 빌드는 아직 검증하지 않았다.
- iOS 네이티브 빌드·실기기 검증은 이 Windows 환경에서 수행하지 않았다. 번들 생성 성공과 구분한다.
- 인증 복귀, 실제 뉴스/원문 출처/오디오 생성, 원격 계정 동기화, Supabase 발행 계약은 미연결이다.
- 원본 0.3과 픽셀 일치 측정을 수행한 최종 UI 이식은 아니다. 반응형 레이아웃과 실제 재생 흐름의 첫 구현이다.
- 한글 정적 폰트 전체를 포함해 폰트만 약 23.5MB다. 운영 전 웹 폰트 전달량과 첫 화면 성능을 최적화해야 한다.
- `npm audit`에서 Expo CLI 경로의 node-forge/Zod 관련 high 5건이 보고됐다. `expo-doctor` 통과가 보안 감사 통과를 뜻하지 않는다. 제시된 Expo 44 강제 다운그레이드는 적용하지 않았으며 배포 전 호환되는 상위 패치·의존성 해결을 확인해야 한다.

다음 완료 조건은 남은 Android 중단 시나리오와 iOS 실기기 검증이다. 샘플 핵심 흐름이 Note9에서 확인됐으므로 실제 회차의 데이터 계약·발행 흐름 연결도 이어갈 수 있다.
