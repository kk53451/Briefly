# 화면 이동 시 이미지 깜빡임

Note9에서 홈·피드·팟캐스트를 왕복하면 새 화면의 텍스트와 카드 배경이 먼저 나타나고 이미지가 뒤늦게 채워지는 현상을 재현했다. 기존 홈 재방문 영상의 `before/home-return.png`에서 빈 이미지 영역을 확인할 수 있다.

## 최종 변경

- 공통 `client/src/ui/Image.tsx`에서 메모리·디스크 캐시를 사용한다. 이미지가 화면에 표시된 `onDisplay`, 로드 실패 `onError`, 제거 시점을 준비 상태에 연결한다. 이미 표시된 이미지는 새 대기 그룹에 들어가도 다시 기다리지 않는다.
- `ImageReady.tsx`는 새 화면의 이미지 준비가 끝났을 때만 완료를 알린다. 같은 렌더에서 제거·추가되는 이미지들은 microtask에서 함께 판정한다. 취소된 화면은 layout cleanup에서 먼저 비활성화한다.
- `ScreenSwap.tsx`는 현재 화면을 유지한 채 새 화면을 보이지 않게 준비하고, 완료되면 교체한다. 준비 중인 두 본문은 터치·접근성 입력에서 제외하며 하단 메뉴로 다른 화면을 선택할 수 있다. 최신 선택만 표시한다.
- `PlayerNavigator.tsx`와 `HomeCategoryPager.tsx`에 준비 상태를 연결한다. 카테고리의 좌우 슬라이드는 준비가 끝난 뒤 시작한다. 플레이어 아래 독자 화면의 key는 유지한다.
- 웹 준비 화면에서는 이미지를 eager loading으로 읽어 아래쪽 이미지 때문에 전환이 계속 대기하지 않게 한다.
- SDK58 웹의 기본 비동기 라우트 로딩은 화면 코드가 아직 없을 때 빈 화면을 먼저 커밋한다. `app.json`의 웹 `asyncRoutes`를 끄고 화면 코드가 준비된 뒤 이미지 대기를 시작한다. 웹 번들은 하나의 2.6MB 파일이며 네이티브 프로덕션의 동기 라우트 방식은 바뀌지 않는다.
- 기존 이미지 사용 파일 23개의 import를 공통 컴포넌트로 연결했다. 이미지 원본·크기·흐림 효과와 기존 카드 제스처는 변경하지 않았다. 새 패키지는 없다.

## 비교 과정과 한계

메모리 캐시만 적용한 버전과 디코딩된 ImageRef를 보관하는 버전 모두 반복 이동에서 빈 프레임이 남았다. 따라서 별도 ImageRef 캐시·예산·테스트는 최종 코드에서 제거하고, 실제 이미지 표시 완료에 맞춰 화면을 교체하는 방식으로 수정했다. 초기 실패 영상은 외부 빌드 증거 폴더에 보존했다.

준비 시간을 고정 타이머나 페이드로 감추지 않는다. 이미지가 느리면 기존 화면이 더 오래 유지되고, 실패가 확인되면 정상 오류 표시 상태로 전환한다. Note9 한 기기와 웹에서 확인하며 iOS 실기기 검증은 포함하지 않는다. 20fps 프레임 표본은 전체 디스플레이 프레임이 모두 수집됐다는 의미가 아니다.

## 최종 검증

TypeScript·ESLint·Expo 웹 빌드 및 Android 릴리스 빌드가 통과했다. 최종 화면·카테고리·모션·기사·팟캐스트·안전 영역 검사 28개가 통과했고(`browser-ready-final-results.json`), 이미지 지연·실패·최신 선택·큰 글씨의 긴 기사 회귀 검사 4개도 통과했다(`image-ready-results.json`). 초기 실패 및 중간 실험 결과와 최종 결과를 합산하지 않는다.

플레이어를 열고 접으며 독자 화면·커버·재생·브라우저 뒤로/앞으로 이동을 유지하는 통합 검사 1개도 통과했다(`player-retention-results.json`). 최종 브라우저 검사는 총 33개다. 비교 HTML은 1280px·390px 너비에서 넘침 없이 표시되고, 두 원본 영상의 1080×2220 메타데이터와 로드를 확인했다.

Note9에 최종 APK를 설치하고 원본과 설치본의 해시를 대조했다. 홈·최신·세계·피드·팟캐스트를 반복 이동한 영상에서, 수정 전 보였던 이미지 없는 중간 화면이 최종 홈 재방문·팟캐스트 첫 진입의 20fps 표본에는 나타나지 않았다. 영상은 `after-r4/navigation.mp4`, 프레임 비교는 `after-r4/home-return.png`, `after-r4/podcasts-first.png`다. 앱 실행 오류 로그에도 오류가 없다.

- APK SHA-256: `25a96663cb1120fadafd3199f4978e3225f745a6538b50f6857dd4a8ec2d7d6e`
- 영상 SHA-256: `1a8ac3d25470e5505411eaabe3e84e782ff7f8fbcb619042908bd4e57e00db43`
- 설치·소스 증거: `after-r4/apk-manifest.json`, `after-r4/source-manifest.json`

## 참고 문서

- Expo SDK58 [이미지 캐시 정책](https://docs.expo.dev/versions/v58.0.0/sdk/image/#cachepolicy): 기본 disk 정책과 메모리 재사용.
- Expo [비동기 라우트 제한](https://docs.expo.dev/router/web/async-routes/#caveats), [Suspense fallback](https://docs.expo.dev/router/error-handling/#loading-states-with-suspense-fallback): lazy 모드에서 사용자 fallback을 무시하므로 효과 없는 fallback 코드는 남기지 않았다.
- 변경 전·후 영상과 실제 탭 시각은 각 증거 폴더의 `navigation.mp4`, `actions.json`에 기록한다.

## 비교 영상 재생 수정

비교 페이지는 VP8 WebM(540×1110, 30fps)을 우선 재생하고 원본 MP4를 대체 소스로 유지한다. 원본 녹화는 수정하지 않았다. 로컬 미리보기 서버의 `/qa/` 경로에서 올바른 영상 형식과 바이트 범위 응답으로 제공한다.

Codex 앱 내 브라우저에서 두 영상의 재생 버튼을 눌러 화면 전환을 확인했다. 수정 전 영상은 0:17 끝까지, 수정 후 영상은 0:14까지 진행하는 것을 확인했다. 두 WebM 모두 HTTP 206 및 `video/webm` 응답을 확인했다.
