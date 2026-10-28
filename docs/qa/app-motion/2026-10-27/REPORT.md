# Briefly 전체 UI 모션 적용 및 검증
후속 변경: 홈 카테고리 전환은 [좌우 슬라이드](../../home-category-slide/2026-10-27/REPORT.md)로 수정했다. 아래 내용은 최초 전체 모션 적용 당시의 기록이다.

대상은 `client/`의 실제 React Native / Expo 앱이다. 기존 시안, 한국어 콘텐츠, 카드 제스처, 시스템 바 여백을 유지하면서 상태 변화에 빠져 있던 모션을 보완했다. 새로운 의존성은 추가하지 않았다.

## 적용 범위

| 화면·동작 | 적용 내용 |
| --- | --- |
| 전체 화면 이동·공통 버튼 | 기존 화면 전환과 누름 피드백 유지. 같은 화면의 검색 매개변수만 변경할 때 전체 화면이 중복 이동하지 않게 수정 |
| 홈·추천 피드 | 주제·그리드·팔로잉 전환 시 내용만 200ms 전환. 추천 카드의 크기, 드래그, 이전 카드 복귀, 화살표 동작 유지 |
| 뉴스·팟캐스트 검색 | 추천·검색 결과·빈 결과 사이만 전환. 매 키 입력마다 목록 전체를 움직이거나 입력을 재생성하지 않음 |
| 프로필·관심사·온보딩 | 화면 모드 선택 표시 이동, 관심사 선택 반응, 주제 순서 변경, 단계별 제목·내용 전환 |
| 알림·읽기 설정 | 스위치 손잡이 20dp 이동과 색 보간(180ms), 읽기 팝업 페이드, 글꼴 메뉴 펼침·접힘 |
| 기사·댓글 | 저장·공감 상태 전환, 답글 대상·저장 안내의 높이 변화. 글꼴 선택 후 포커스 복귀, 입력 내용 유지 |
| 재생목록 | 같은 항목 키를 유지하며 순서 변경(220ms)·삭제(120ms), 선택한 제목·저장 상태 전환 |
| 오디오 | 에피소드가 바뀔 때 메타데이터·대본 전환, 재생·일시정지 아이콘, 반복 상태, 오류 안내 펼침. 재생 시간 갱신마다 모션을 반복하지 않음 |
| 로그인·안내·정적 목록 | 기존 공통 화면 이동·버튼·안내 팝업으로 처리. 정적인 본문 전체나 스크롤 항목에 반복 등장 효과를 추가하지 않음 |

`MotionChange`는 의미 있는 상태 키가 바뀔 때만 실행하고 자식 트리를 재마운트하지 않는다. `MotionListItem`은 기존 항목 키를 보존한다. `MotionDisclosure`는 닫힌 내용을 입력·접근성에서 제외하며, 웹에서는 `inert`로 키보드 진입도 차단한다.

## 실기기에서 발견해 함께 수정한 문제

1. Android 팝업은 별도의 네이티브 창이므로 앱 루트의 제스처 영역만으로 팝업 내부 버튼이 작동하지 않았다. 읽기 설정과 재생목록 메뉴에서 재현했다. `AppModal`로 팝업 내부에 `GestureHandlerRootView`를 두어 메뉴·글꼴·닫기 버튼을 연결했다.
2. 스위치는 44×44 입력 영역을 고정된 React Native `Pressable`로 두고, 장식용 트랙·손잡이를 `pointerEvents="none"`으로 분리했다. 이동·색 전환은 내부에서 실행한다. 최종 검사는 버튼 중앙·좌·우·상·하를 각각 눌러 상태 전환을 확인했다.
3. 설정의 이동하는 선택 표시가 원래 위치에서 1픽셀 벗어나는 것을 전후 캡처로 발견했다. 컨테이너 테두리를 제외한 내부 폭으로 계산하도록 수정했다.

실패한 초기 실기기 검사도 C 드라이브의 `BrieflyReleaseEvidence/app-motion20261027`, `app-motion-r2-20261027`에 보존했다. 비교 HTML에는 최종 설치본의 영상만 연결한다.

검사 도구 정정: 초기 전체 시나리오는 같은 이름의 텍스트와 스위치를 함께 검색하여 스위치 대신 왼쪽 설명 글자를 눌렀다. 이를 스위치 입력 불안정으로 잘못 해석했다. 접근성 설명을 우선하는 선택자로 수정한 뒤 동일 최종 APK에서 토글·복원을 재검증했다. 이전 전체 시나리오의 스위치 실패는 제품 결함 근거로 사용하지 않는다. 별도로 수행한 버튼 좌표별 검사는 올바른 스위치를 대상으로 했으며, 최초 팝업의 글꼴·닫기·목록 버튼 오류는 별개의 실제 결함이었다.

## 검증

- 단위 검사 12개 통과. 전체 TypeScript 및 ESLint 통과. Expo 웹 정적 빌드 성공.
- 첫 통합 브라우저 검사 64개 통과. 팝업·선택 표시 수정 후 영향 범위 29개, 최종 고정 스위치 변경 후 관련 4개도 통과했다. 상세는 `browser-summary.json` 및 관련 JSON에 별도 기록한다. 서로 다른 빌드의 검사 결과를 한 번의 실행으로 합산하지 않는다.
- 신규 모션 검사 7개: 중간 프레임 변화, 같은 DOM 유지, 검색 포커스, 빠른 스위치 토글, 모달 재열기, 접힌 메뉴의 키보드 차단, 목록 재정렬·저장, 동작 줄이기 반영을 포함한다.
- 375×812, 동작 줄이기 설정에서 10개 화면을 전후 캡처했다. `visual-comparison.json`은 각 화면의 달라진 픽셀 수와 영역을 기록한다. 이 비교는 이전 승인된 구현과의 회귀 비교이며 Figma 전체 일치율을 주장하지 않는다.
- 최종 비교에서 9개 화면은 픽셀 차이가 0이었다. 프로필의 이동 선택 표시 가장자리에는 162픽셀(화면의 0.0532%) 차이가 남았다. 비교 임계값은 RGB 채널 차이 4 초과이며 화면 크기를 맞추려고 이미지를 축소하거나 자르지 않았다.
- Android는 Note9 SM-N960N / 하드웨어 일련번호 `280858a469217ece`만 사용했다. 개인 ADB 5038을 사용하며 다른 기기는 조작하지 않았다.
- 최종 Note9 설치본은 `native/apk-manifest.json`과 일치한다. SHA256은 `b25761099fc4520ed733fc71d2529b94f442e260f94a986c804136f65068b16f`다. `native/interaction-audit.json`의 확인 항목 15개가 모두 통과했다. 스위치 5점 터치, 녹화 중 재열기, 글꼴 메뉴·배경 닫기, 피드 양방향 이동, 목록 이동·삭제·복구, 런타임 오류 검사를 포함한다. 기존 설정·목록은 복구하고 첫 추천 피드로 돌아갔다.
- 최종 설치본 영상 2개는 각각 29.34초·18.79초, 원본 1080×2220이다. 합계 5.57MB이며 원본과 복사본의 해시를 대조했다. 중간 프레임에서도 스위치와 목록의 위치 변화를 확인했다.
- 비교 HTML은 1360px·390px 폭에서 영상 재생 정보, 전후 이미지 20개, 실제 Expo 피드 연결, 높이 선택, 가로 넘침 및 오류를 검사했다. 결과는 `review-validation.json`에 있다.

## 검증 한계

- 동작 줄이기를 켠 상태에서 새로 시작하는 모션은 즉시 정착한다. 공통 상태 전환과 스위치는 실행 중 설정 변경도 반영한다. 다만 Reanimated가 이미 시작한 목록 레이아웃·퇴장 애니메이션과 운영체제의 팝업 페이드는 현재 전환을 끝낸 뒤 새 설정을 적용할 수 있다. 목록 이동은 최대 220ms, 퇴장은 최대 120ms다. 즉시 취소를 위해 목록을 재마운트하여 포커스를 잃게 하는 방식은 사용하지 않았다.
- 실기기의 운영체제 애니메이션 설정은 변경하지 않았다. 실시간 동작 줄이기 검사는 웹에서 수행했다. iOS 기기 실측 및 프레임 성능 벤치마크는 수행하지 않았다.
- 시안에 오디오 파일이 없는 팟캐스트의 기존 미연결 안내는 유지했다. 이번 변경은 재생 서비스를 새로 연결하는 작업이 아니다.

## 주요 변경 파일

- `client/src/ui/motion.tsx`, `AppModal.tsx`, `CommunityParts.tsx`, `ReadingSettings.tsx`
- `client/src/ui/ArticleScreen.tsx`, `common.tsx`, `podcast.tsx`, `DesignAudioPlayer.tsx`, `PlaybackIcon.tsx`
- `client/src/app/index.tsx`, `feed.tsx`, `search.tsx`, `settings.tsx`, `onboarding.tsx`, `topics.tsx`, `comments.tsx`, `podcasts.tsx`, `playlist.tsx`
- `client/test/browser/motion-coverage.spec.ts`

## 확인한 공식 문서

- [Expo SDK 58 Reanimated](https://docs.expo.dev/versions/v58.0.0/sdk/reanimated/)
- [Reanimated withTiming](https://docs.swmansion.com/react-native-reanimated/docs/animations/withTiming/)
- [Reanimated 접근성](https://docs.swmansion.com/react-native-reanimated/docs/guides/accessibility/)
- [Reanimated 레이아웃·퇴장 모션](https://docs.swmansion.com/react-native-reanimated/docs/layout-animations/entering-exiting-animations/)
- [Gesture Handler의 Android 팝업 설정](https://docs.swmansion.com/react-native-gesture-handler/docs/fundamentals/getting-started/)
