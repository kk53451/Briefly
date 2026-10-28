# Note9 릴리스 모션 검증 · 2026-10-26

> **후속 p99 개선 기록이 최신이다:** [PERFORMANCE-P99.md](PERFORMANCE-P99.md). 두 배치 합산 탭 p99 **61 → 48ms**, 50ms 초과 49/2,203 → 16/2,137. 아래는 이전 비교의 보존 기록이며 캐시 정책·플래그·APK 경로는 최신 문서를 따른다. 16.7ms 목표는 미달이다.

## 결과

기존 플레이어를 **실제 Android release APK**로 빌드해 Note9에 설치했다. Hermes JavaScript와 에셋이 APK에 들어 있고 `DEBUGGABLE` 플래그가 없다. 기존 테스트 서명 키를 사용한 로컬 검증 APK이며 스토어 배포용 서명은 아니다.

드래그 중 표지와 제목이 겹치고 미니 진행선이 표지를 가로지르는 문제를 수정했다. 느린 드래그의 p90 프레임 시간은 기준 빌드 26ms → 최종 20~21ms로 내려갔다. **탭 전환 p90은 30~36ms로 편차와 지연이 남아 있으며, 전체 60fps 달성을 뜻하지 않는다.**

## 기기와 조건

- Galaxy Note9 `SM-N960N`, serial `280858a469217ece`, Android 10/API 29. 기존 설정 그대로 1080×2220, density 420, 60Hz.
- Note Wi-Fi `<NOTE_WIFI_IPV4>:5556`, 전용 ADB 5038. 공유 ADB 5037/PID 17020, Metro 8781/PID 21636, 정적 웹 8780/PID 25716을 유지했다. S9+에는 설치·입력·실행·포트 변경을 하지 않았다.
- Expo 58.0.19 / RN 0.88.0 / Reanimated 4.7.1 / Worklets 0.13.0. arm64-v8a, Hermes, R8 minification 활성화.
- 각 일시정지 배치는 준비·워밍업 후 탭 / 650ms 드래그 / 180ms 빠른 드래그를 각각 3왕복, 총 18전환 수행했다. 각 왕복 전 Briefly의 gfxinfo만 reset하고 정착 후 수집했다. 화면 녹화·UI dump는 측정 구간에 포함하지 않았다.
- 기본·1차 수정 때 배터리 온도 29.7~29.9°C, Android Thermal Status 0. 기기의 전원 모드, 애니메이션 배율, 해상도는 변경하지 않았다.
- Samsung `framestats`는 왕복당 2행만 반환했다. 이 행으로 백분위를 계산하지 않고, 전체 프레임 수와 합계가 일치하는 **gfxinfo HISTOGRAM의 ms 구간**을 합산했다. 아래 시간은 구간 근삿값이며 프레임별 정확한 타임스탬프나 FPS가 아니다.

## 측정값

| 빌드 / 동작 | 프레임 수 | p50 / p90 (ms 구간) | Frame deadline missed |
|---|---:|---:|---:|
| 기준 · 탭 | 272 | 22 / 32 | 25 |
| 기준 · 느린 드래그 | 341 | 19 / 26 | 73 |
| 기준 · 빠른 드래그 | 144 | 14 / 24 | 16 |
| 위치·겹침 수정 · 탭 | 264 | 21 / 34 | 19 |
| 위치·겹침 수정 · 느린 드래그 | 358 | 16 / 22 | 28 |
| 위치·겹침 수정 · 빠른 드래그 | 143 | 14 / 27 | 17 |
| 최종 캐시 적용 · 탭 | 277 | 22 / 36 | 29 |
| 최종 캐시 적용 · 느린 드래그 | 365 | 15 / 20 | 28 |
| 최종 캐시 적용 · 빠른 드래그 | 145 | 14 / 22 | 18 |
| 최종 반복 · 탭 | 276 | 18 / 30 | 30 |
| 최종 반복 · 느린 드래그 | 369 | 16 / 21 | 28 |
| 최종 반복 · 빠른 드래그 | 184 | 13 / 22 | 18 |

느린 드래그의 deadline missed 비율은 21.4% → 7.7% / 7.6%였다. 반면 탭과 빠른 드래그에서 모든 지표가 좋아진 것은 아니다. Android의 별도 `Janky frames`는 high input latency 등의 기준도 포함해 여전히 높다(최종 탭 210/277, 반복 177/276). 유리한 지표만으로 전체 개선율이나 안정적인 60fps를 주장하지 않는다. 위 네 배치에서 100ms 초과 구간은 없었지만 탭에서는 최대 69ms 구간까지 관찰했다.

## 재생 및 제스처 확인

- 재생 중에는 각 동작 2왕복씩 총 12전환을 수행했다. 시스템 미디어 세션은 시작/종료 모두 `state=3, speed=1.0`, 재생 위치 55ms → 20,958ms였다. 종료 후 일시정지했다.
- 재생 배치의 p90 구간은 탭 18ms / 느린 드래그 18ms / 빠른 드래그 14ms였다. 이 배치는 재생 진행선이 만드는 프레임과 정착 대기 시간의 프레임도 포함하므로, 일시정지 측정과 직접 개선율을 비교하지 않는다.
- 같은 `downTime`을 유지하는 Android shell 입력 도구 `tools/android/BrieflyMotionInput.java`로 중간 위치에서 ACTION_CANCEL → 전체로 정착, 드래그 도중 Back → 미니로 정착, 놓은 뒤 180ms 후 다시 잡아 위로 방향 전환 → 전체로 정착을 확인했다. 실제 손가락 체감이나 모든 시스템 중단 원인을 대신하지 않는다.
- 첫 재잡기 시도는 시작 드래그가 미니 목표까지 정착하지 않아 다음 입력이 대본 스크롤로 들어갔다. 이를 성공으로 세지 않고, 접힘 임계점을 확실히 넘기는 경로로 재실행해 `release-regrab.mp4`와 종료 XML로 확인했다.
- 별도 녹화 `verification/release-motion.mp4`, `release-regrab.mp4`와 시간순 contact sheet를 점검했다. 이 녹화는 정량 결과에 포함하지 않았다. 중간 제목·진행선 겹침은 사라졌으며, 대본 스크롤과 ‘같은 이슈 읽기’ 복귀도 동작했다.
- 회귀 검사: 위치/페이드 수정 후 브라우저 15개, 최종 캐시 보정 후 플레이어 4개, 데이터/좌표 계약 7개 통과. 최종 lint/typecheck, 웹 export, Android release 빌드·설치 성공. iOS에는 이번 네이티브 실행 검증을 하지 않았다.
- 최종 APK: `C:/BrieflyReleaseEvidence/briefly-cached-release.apk`, **50,435,639 bytes**, SHA256 `bcf48b4133eb9b3edfd8c545c288046e743d7e53aa8acdd602cd545e06fef76a`.

## 적용한 수정

1. 제목 이동을 매 프레임 `left/top/width` 변경에서 `translateX/translateY`로 바꿨다. 폭은 미니/전체 상태가 바뀔 때만 바꾼다.
2. 같은 제목 인스턴스가 표지 경로를 가로지르는 중간 구간에서는 잠시 페이드하고, 표지 아래에 도착하면 다시 표시한다. 미니 진행선도 표지가 커지기 전에 사라진다. 표지는 계속 같은 인스턴스다.
3. Android에서 시트가 움직이는 동안 배경과 대본만 하드웨어 텍스처에 캐시한다. 정착하면 해제한다. 각 측정 종료의 `Layers Total: 0.00 KB (numLayers = 0)`로 잔류 캐시가 없음을 확인했다.
4. 스프링 상수, 오디오 엔진, 읽기 위치 유지, 탐색 경로는 그대로 사용한다. 실험적인 전역 Reanimated 플래그는 추가하지 않았다.

## 빌드와 재현

D:의 공간 부족으로 첫 빌드가 실패했다. Briefly의 생성 중간 파일 `client/android/app/build/intermediates`를 **삭제하지 않고** `C:/BrieflyReleaseEvidence/previous-app-intermediates`로 옮겨 약 1.1GB를 확보했다. 다른 프로젝트 파일은 변경하지 않았다. 빌드 소스/의존성 복사본은 `C:/BrieflyRelease`, 산출물은 `C:/BrieflyReleaseEvidence`에 있다. 복사본을 정식 작업 폴더로 사용하지 않으며 원본은 `D:/Github/Briefly/client`다.

C: 복사본에서 원본의 최종 `src/ui/PlayerFrame.tsx`를 동기화한 뒤 실행한 명령:

```powershell
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
$env:NODE_ENV = 'production'
$env:ADB_SERVER_SOCKET = 'tcp:127.0.0.1:5038'
$env:ANDROID_ADB_SERVER_PORT = '5038'
$env:ANDROID_SERIAL = '<NOTE_WIFI_IPV4>:5556'
# C:/BrieflyRelease/android
./gradlew.bat :app:assembleRelease -PreactNativeArchitectures=arm64-v8a --max-workers=2 --console=plain
```

기준 최초 빌드 6분 46초, 1차 보정 증분 1분 4초, 최종 증분 39초. 모두 `BUILD SUCCESSFUL`. 설치는 원본 client에서 모델·serial을 검증하는 도구로 진행한다.

```powershell
$env:BRIEFLY_RELEASE_APK = 'C:\BrieflyReleaseEvidence\briefly-cached-release.apk'
npm run device:note -- install-release
# Note에서 전체 플레이어를 일시정지 상태로 열고, 새 결과 폴더 이름을 지정한다.
python tools/note-motion-perf.py release-new-run
python tools/note-motion-perf.py release-new-playing --playing --cycles 2
```

`install-release`는 APK를 덮어 설치하고 종료하며 Metro reverse 규칙을 변경하지 않는다. 기본 `install`은 기존 debug 설치다. 릴리스는 코드 저장/HMR이 적용되지 않으므로 수정 후 새 APK 빌드·설치가 필요하다.

정량 근거: Git 제외 `verification/release-baseline`, `release-refined`, `release-cached`, `release-cached-repeat`의 원본 gfxinfo와 `results.json`. 빌드 로그와 비교 APK는 C: 증거 폴더에 보존했다. `release-refined-held.png`는 중간 위치에서 제목·진행선 겹침이 사라진 화면이다.

검증 방법의 기술 근거: [Android gfxinfo](https://developer.android.com/tools/dumpsys#gfxinfo), [Reanimated 성능 지침](https://docs.swmansion.com/react-native-reanimated/docs/guides/performance/), [React Native View 텍스처 캐시](https://reactnative.dev/docs/view#rendertohardwaretextureandroid), [Expo 로컬 릴리스 빌드](https://docs.expo.dev/guides/local-app-production/).

최종 Note는 첫 이슈 **0:22 일시정지·전체 플레이어**로 열어 두었다. 앱을 완전히 종료한 뒤 릴리스 직접 경로로 다시 열어 위치 복원을 확인했고, 해당 프로세스의 오류 로그에서 ReactNativeJS/AndroidRuntime 오류는 나오지 않았다. 원본 `PlayerFrame.tsx`와 빌드 복사본의 바이트 일치를 확인했다(SHA256 `f5acc52a18a20c83317e388364a99b8ceff23c0937a27725b2eae5c5fb0f740c`).

## 범위

한 기기·짧은 통제 시나리오의 측정이다. 장시간 사용, 열이 오른 상태, 실제 손가락 입력의 체감 평가, iOS, 저전력 모드는 별도 검증 대상이다. 탭 전환의 잔여 지연은 후속 Android frame trace로 CPU/GPU 병목을 분리해야 한다.
