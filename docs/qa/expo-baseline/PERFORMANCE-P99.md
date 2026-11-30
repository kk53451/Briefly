# Note9 탭 전환 p99 개선 · 2026-10-26

> 이후 재생·일시정지 아이콘 중앙 정렬을 수정해 새 APK를 Note에 설치했다. 아래 성능 수치는 아이콘 보정 직전 APK의 기록이다. 현재 설치 파일과 정렬 검증은 [VALIDATION](VALIDATION.md)의 첫 절을 따른다.

## 결과와 목표

미니/전체 플레이어를 **탭해서 여닫는 전환**을 같은 Note9에서 이전/수정 release APK로 비교했다. 각 빌드를 12왕복씩 두 배치 측정했다. 합산한 HWUI 프레임 시간 p99는 **61ms → 48ms(약 21% 감소)**, 50ms 초과 구간은 **49/2,203 → 16/2,137프레임**이었다. 배치별 p99는 이전 65/61ms, 최종 48/48ms였다. 중간 후보의 합산 p99 44ms보다 높지만, 그 후보에서 보이던 가로 띠를 수정한 실제 설치 빌드의 결과를 사용한다.

**60Hz의 16.7ms를 p99 목표로 삼았지만 아직 달성하지 못했다.** 아래 수치는 Android `gfxinfo HISTOGRAM`의 밀리초 구간 근삿값이다. 버튼 입력부터 첫 화면 변화까지의 지연이나 전체 전환 시간의 p99를 측정한 것은 아니다. 스프링 상수·이동 거리·측정 대기 시간은 유지했다.

| 두 배치 합산 · 각 24왕복/48전환 | 이전 | 최종 |
|---|---:|---:|
| 프레임 수 | 2,203 | 2,137 |
| p50 / p90 / p95 / **p99** (ms 구간) | 23 / 34 / 42 / **61** | 21 / 30 / 34 / **48** |
| 50ms 초과 프레임 | 49 (2.22%) | 16 (0.75%) |
| Frame deadline missed | 251 (11.39%) | 118 (5.52%) |
| Android Janky frames | 1,741 | 1,515 |
| 최대 구간 | 81ms | 65ms |

가로 띠 보정 전 구성의 별도 드래그 검사(각 3왕복): 650ms 드래그 362프레임, p90 18ms / p99 24ms; 180ms 빠른 드래그 154프레임, p90 15ms / p99 24ms. 두 검사 모두 50ms 초과 구간은 없었다. 최종 APK에서는 재생 중 각 동작 2왕복을 추가 확인했으며 p99 탭 29ms / 드래그 20ms / 빠른 드래그 14ms였다. 재생 진행선·대기 프레임도 포함하는 시나리오이므로 일시정지 결과와 섞거나 개선율을 직접 비교하지 않는다.

## 찾아낸 비용과 채택한 변경

1. **글자색 갱신:** Reanimated 4.7.1의 Android 동기 갱신 경로는 `transform`/`opacity`를 지원하지만 Text의 `color`는 지원하지 않는다. 기존 제목·메타·손잡이 색 보간은 매 프레임 Fabric commit 경로를 사용했다. `useDerivedValue`로 두 끝점 색만 발행하고, 제목이 페이드되어 안 보이는 중간 구간에서 한 번 전환한다. 표지와 제목 위치는 계속 연속적으로 움직인다. 작은 손잡이 안내·화살표 색도 같은 임계점에서 전환된다.
2. **빠른 속성 갱신:** `package.json`의 `reanimated.staticFeatureFlags.ANDROID_SYNCHRONOUSLY_UPDATE_UI_PROPS=true`를 설정했다. 네이티브 CMake 플래그에 실제 반영됨을 확인하고 릴리스 모듈을 재빌드했다. `node_modules` 직접 패치는 없다. 이 플래그만 켠 후보는 p99 57ms로 충분한 개선이 없었다.
3. **터치 판정:** 위 경로가 Fabric의 변환 좌표와 다를 수 있어 Android의 공통 `MotionPressable`은 Gesture Handler의 Pressable을 사용한다. `PlatformPressable.android.ts`로 제한하고 웹/iOS는 기존 React Native Pressable을 유지한다. 처음 모든 플랫폼에 적용한 후보에서 웹 테마 변경 검사가 실패해 플랫폼을 분리했다.
4. **큰 배경의 반투명 합성:** 전체 블러 배경을 계속 페이드하지 않고 불투명 상태로 유지한다. 작은 104dp 미니 표면만 초반 4% 이동 구간에서 페이드해 같은 미니/전체 끝점으로 이어진다. 처음에는 이 표면을 전체 이동에 걸쳐 페이드했으나, 실기기 영상에서 중간 위치에 가로 띠가 남아 조기에 사라지도록 고쳤다. 글자색도 같은 임계점에서 바꿔 손잡이 대비를 유지한다. 대본의 기존 페이드·이동은 유지한다.
5. **캐시 전환:** Android 배경·대본의 하드웨어 텍스처 요청을 시트가 보이는 동안 유지한다. 움직임 시작/종료마다 React 상태를 갱신하고 캐시 설정을 바꾸는 반응을 제거했다. 실제 그래픽 메모리 최고 사용량은 이번 측정으로 확정하지 않았다. gfxinfo의 정착 시 `Layers Total=0`만으로 피크 비용이 없다고 해석하지 않는다.

공식 근거: [Reanimated 플래그와 터치 제약](https://docs.swmansion.com/react-native-reanimated/docs/guides/feature-flags/), [성능 가이드](https://docs.swmansion.com/react-native-reanimated/docs/guides/performance/), [React Native 텍스처 캐시](https://reactnative.dev/docs/view#rendertohardwaretextureandroid). 설치된 4.7.1의 `SynchronousPropsBufferSerializer.cpp`에서도 Text `color`가 빠른 경로 목록에 없는 것을 확인했다.

## 실험 기록

각 행은 12왕복이며 각 단계가 앞 단계의 채택 변경을 포함한다. 대본 페이드 제거·UI 비동기 묶기는 되돌렸고, 끝에 가로 띠 보정을 추가했다. 단일 배치의 작은 차이를 독립적인 인과 효과로 단정하지 않는다.

| 후보 / evidence 폴더 | 프레임 | p99 | >50ms |
|---|---:|---:|---:|
| 이전 `p99-baseline` | 1,103 | 65ms | 28 |
| 캐시 유지 `p99-cache` | 1,047 | 53ms | 17 |
| 빠른 경로 + Android 터치 처리 `p99-fastpath` | 1,061 | 57ms | 24 |
| 글자색 발행 최소화 `p99-color` | 1,061 | 46ms | 2 |
| 작은 미니 표면만 합성 `p99-opaque` | 1,067 | 42ms | 1 |
| 대본 페이드도 제거 `p99-body` · 제외 | 1,057 | 65ms | 33 |
| UI 작업 비동기 묶기 `p99-batch` · 제외 | 1,053 | 48ms | 4 |
| 위 후보 반복 `p99-batch-repeat` · 제외 | 1,056 | 44ms | 0 |
| 이전 APK 재설치 `p99-baseline-repeat` | 1,100 | 61ms | 21 |
| 위 합성 후보 재설치 `p99-opaque-repeat` | 1,065 | 48ms | 2 |
| 가로 띠 보정 **`p99-final`** | 1,078 | 48ms | 6 |
| 최종 반복 **`p99-final-repeat`** | 1,059 | 48ms | 10 |

대본의 페이드를 제거하면 오히려 긴 프레임이 늘었다. `scheduleOnUI`로 상태 변경을 묶는 실험도 p99의 확실한 추가 이득이 없어 원래 훅으로 복원했다. 스프링과 라우팅 계약을 유지하는 더 작은 변경을 채택했다.

## 프레임 추적

정량 배치와 분리해 `atrace gfx view sched freq idle`을 12초 수집하고 로컬 Perfetto trace processor로 분석했다. 이 Note의 `perfetto --query`는 traced 연결 실패를 반환해 지원되는 atrace를 사용했다. 서비스·기기 설정은 바꾸지 않았다.

기준 trace의 긴 프레임에는 UI `animation` 최대 31.50ms, RenderThread `DrawFrame` 최대 42.36ms와 전환별 `flush layers`가 관찰됐다. 색 갱신까지 줄인 후보에서는 각각 21.84ms / 25.90ms였다. CPU 측 작업과 큰 레이어 합성 모두 조사할 근거가 됐다. 이 최대값은 녹화하지 않은 별도 진단 실행의 slice이며, 표의 p99와 같은 측정은 아니다. 중첩 slice 시간도 더하지 않는다.

원본은 `verification/perfetto/baseline.atrace`, `verification/p99-color-trace/motion.atrace`에 있다. 파서의 `mismatched_sched_switch_tids:18` 경고가 있어 스케줄러 CPU 점유율을 정확한 개선율로 인용하지 않는다. [trace 수집 도구](https://github.com/kk53451/Briefly/blob/cfd6f4e323dc8adbede9c5237c585a6dcc15f024/client/tools/note-motion-trace.py)와 [slice 조회 SQL](https://github.com/kk53451/Briefly/blob/cfd6f4e323dc8adbede9c5237c585a6dcc15f024/client/tools/android/player-frame-cost.sql)을 추가했다.

## 환경·재현

- Note9 SM-N960N, serial `280858a469217ece`, Android 10, 기존 1080×2220 / 60Hz 설정. Expo 58.0.19, RN 0.88.0, Reanimated 4.7.1, Worklets 0.13.0.
- arm64-v8a / Hermes / R8 release, DEBUGGABLE 없음. 이전과 최종 모두 동일한 로컬 테스트 서명 키를 사용했다. Metro가 없어도 실행되는 APK다.
- 모델·serial을 검사한 Note 전용 Wi-Fi ADB 5038만 사용했다. 공유 ADB 5037/PID 17020, Note ADB 5038/PID 23960, Metro 8781/PID 21636, 정적 서버 8780/PID 25716을 유지했다. S9+ 입력·설치·서버 변경은 없다.
- 배터리 온도는 실험 중 약 29.7~31.6°C였고 기록된 Android Thermal Status는 0이었다. 전원 모드, 해상도, 애니메이션 배율을 변경하지 않았다. 온도와 시스템 상태의 변동을 완전히 통제한 실험실 측정은 아니다.
- 준비·워밍업 후 왕복마다 Briefly gfxinfo만 reset한다. 각 입력 뒤 0.9초 정착 시간을 두며 화면 dump·녹화·trace는 정량 구간과 분리한다. Samsung framestats가 2행만 주는 문제 때문에 전체 프레임 수와 일치하는 HISTOGRAM으로 계산한다.

```powershell
# D:/Github/Briefly/client — Note 모델/serial을 검증하는 설치 도구
$env:BRIEFLY_RELEASE_APK='C:\BrieflyReleaseEvidence\briefly-p99-release.apk'
npm run device:note -- install-release
# 전체 플레이어를 일시정지 상태로 열고 매번 새 결과 이름 사용
python tools/note-motion-perf.py p99-new --cycles 12 --modes tap
python tools/note-motion-trace.py p99-new-trace
```

최종 APK: **`C:/BrieflyReleaseEvidence/briefly-p99-release.apk`**, **50,450,799 bytes**, SHA256 **`b6ddfdb31f42b85b44258d83ceeb8cff4d755f31dfe498a5e432c71224da7f9c`**. 최종 빌드 로그는 `p99-final-build.log`(46초 성공). 위 보존 APK와 C: 빌드 output이 같은 파일이다. 정식 소스는 계속 `D:/Github/Briefly/client`다.

정량 원본/합산 JSON은 Git 제외 `client/verification/p99-*`에, 비교 APK·빌드 로그·되돌린 코드 스냅샷은 `C:/BrieflyReleaseEvidence`에 보존했다. 이전 릴리스 결과는 [PERFORMANCE.md](PERFORMANCE.md)에 있다.

## 기능·시각 회귀 확인

- Android Pressable 변경 후 실제 Note에서 전체 재생 → 미니로 접기 → 재생 유지 → 미니 일시정지 → 다시 열기, 슬라이더 탐색, 10초 앞/뒤, 음악 이슈로 탐색 후 같은 이슈 읽기, 설정의 다크/라이트를 확인했다. 근거: `verification/p99-controls-retry/`. 이는 마지막 가로 띠 색 보정 직전의 동일한 터치 구현에서 검사한 결과다.
- 재생 중 uiautomator는 유휴 대기에 실패했다. 이를 앱 실패나 통과로 처리하지 않고, 재생 중에는 해당 패키지의 미디어 세션으로 검사하고 일시정지 후 UI를 검사했다. 최초 실패 기록은 `p99-controls`에 남겼다.
- **최종 APK**에서 탭·느린 드래그·빠른 드래그 각 2왕복 동안 미디어 세션은 시작/끝 모두 `state=3, speed=1.0`, 위치 86ms → 21,006ms였다. 종료 후 일시정지했다. 근거: `p99-final-playing`.
- 최종 APK에서 같은 pointer downTime을 유지하는 입력 도구로 중간 위치 ACTION_CANCEL → 전체 복귀, 접기 후 180ms 뒤 재잡기 → 위로 방향 전환, 드래그 중 Back → 미니 복귀를 실행했다. `p99-final-visual/gestures.mp4`와 contact sheet에서 중간 가로 띠가 사라지고 표지/제목 겹침이 없는 것을 확인했다. 종료 XML과 재확장도 확인했다. 이 녹화는 p99 집계에서 제외했다.
- 웹 전체 21개 통과 후, 마지막 보정에서 플레이어·시안 7개 재확인. 기존 데이터/제스처 계약 7개, 최종 typecheck/lint, 정적 웹 export, Android release 빌드·설치 통과. iOS의 Pressable 구현은 변경하지 않았고 이번 iOS 실기기 검증은 없다.
- 마지막에 Briefly만 완전히 종료하고 릴리스 딥링크로 다시 실행했다. 첫 이슈 0:21 일시정지·전체 플레이어로 복원됐으며 현재 이 화면을 열어 두었다. 해당 프로세스의 AndroidRuntime/ReactNativeJS 오류 로그는 비어 있었다. `p99-finished`에 최종 패키지 플래그·화면·로그를 보존했다. 빌드 복사본과 원본의 변경 소스 6개 파일, output/보존 APK의 SHA256 일치를 확인했다.

## 남은 범위

16.7ms p99, 장시간 사용·발열·저전력 상태, 입력→첫 프레임의 p99, 그래픽 메모리 피크, iOS 실기기는 완료된 검증이 아니다. 다음 성능 작업은 전환 시작 프레임의 React commit/이미지 업로드와 RenderThread 버퍼 대기를 더 분리해 측정하는 것이 우선이다. 새로운 변경은 같은 release A/B 조건에서 p99를 낮추고 터치·읽기 복귀를 유지하는 경우에만 채택한다.
