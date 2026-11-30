# Galaxy Note9 피드와 탭 전환

2026-11-26에 같은 SM-N960N에서 기존 설치본 0.2.0과 0.2.1을 비교했다. Android 10, 1440×2960, 설정 밀도 560dpi, 60Hz이며 표시 주기는 16.67ms였다. 비교 대상은 사용자가 쓰던 디버그 APK와 같은 패키지명으로 업데이트한 R8 최적화 미리보기 APK다. 소스 변경과 설치 방식의 효과가 모두 포함된 비교다.

## 연속 입력

기존 0.2.0은 두 번 연속 스와이프하면 세 번째 카드에 도달하지 못했고, 카드가 이동하는 도중 반대로 잡아도 첫 카드로 돌아오지 못했다. 다른 탭에 다녀오면 선택한 카드도 초기화됐다. 동일한 테스트 세 가지가 0.2.1에서 통과했다. 두 번째 카드의 ‘읽기’를 좌표 터치로 눌러 해당 기사 본문이 열리는 것도 확인했다. Note9에서 실행한 피드·탭·뉴스 기능 계측 테스트는 총 7건이 통과했다.

## 홈과 피드 탭 응답

각 화면을 한 번 열어 예열한 뒤 터치를 주입해 다섯 번 왕복했다. 손을 뗀 시점부터 화면 중앙의 콘텐츠가 목적지의 기준 이미지와 일치하는 윈도 버퍼를 PixelCopy로 처음 읽은 시점까지 측정했다. 값에는 화면 복사와 샘플링 시간이 포함된다. 세 조건에 같은 Android 프레임워크 계측 러너를 사용했다.

| 설치 조건 | 홈 → 피드 5회 (ms) | 중앙값 | 피드 → 홈 5회 (ms) | 중앙값 |
| --- | --- | ---: | --- | ---: |
| 기존 0.2.0 | 502, 470, 454, 386, 336 | 454ms | 345, 450, 443, 252, 256 | 345ms |
| 0.2.1 APK | 180, 153, 104, 152, 125 | 152ms | 150, 137, 139, 151, 104 | 139ms |
| Note9에 설치한 0.2.1 APK와 기준 프로필 | 170, 130, 105, 104, 96 | 105ms | 108, 128, 100, 99, 104 | 104ms |

## 프레임

각 동작을 예열한 뒤 세 번 왕복했다. 아래 수치는 기존 0.2.0에서 Note9에 설치한 0.2.1로 바뀐 값이다. 지연 프레임은 Android HWUI의 `Janky frames`, p95와 p99는 모든 관측 프레임을 합한 `HISTOGRAM`의 밀리초 버킷이다. 표시 빈도는 동작 중 해당 앱의 SurfaceFlinger 버퍼가 연달아 표시된 간격에서 계산했다.

| 동작 | 지연 프레임 / 렌더링 프레임 | 프레임 시간 p95 | 프레임 시간 p99 | 동작 중 표시 빈도 |
| --- | ---: | ---: | ---: | ---: |
| 피드 카드 넘기기 | 36/245 → 5/169 | 22 → 15ms | 34 → 19ms | 59.10 → 58.78Hz |
| 홈 스크롤 | 28/371 → 18/363 | 18 → 16ms | 24 → 21ms | 55.19 → 54.56Hz |
| 플레이어 펼치기·접기 | 24/169 → 11/171 | 20 → 17ms | 36 → 21ms | 58.42 → 57.78Hz |
| 홈·피드 탭 왕복 | 44/132 → 48/131 | 65 → 42ms | 150 → 65ms | 54.28 → 58.92Hz |

탭 왕복에서는 콘텐츠가 더 일찍 표시되고 긴 프레임의 지연이 줄었다. HWUI가 지연으로 분류한 비율은 33.3%에서 36.6%로 늘었고, 별도 집계인 `Number Frame deadline missed`는 16회에서 9회로 줄었다. 탭을 열 때 여전히 60Hz 한 주기를 넘기는 프레임이 있다.

스와이프 왕복은 일정 속도의 입력으로 측정했다. 빠른 연속 스와이프 두 번과 중간 방향 변경은 별도의 기능 테스트에서 실제 카드 도착 위치를 검사했다. 세션별로 애니메이션 길이와 렌더링 프레임 수가 달라진다. 120Hz 기기의 8.33ms 프레임 예산은 이번 측정 범위를 벗어난다. [기기 측정 원문과 탭별 샘플](note9-interaction-evidence.zip)

## 재현

`native-android`에서 다음 명령으로 앱과 탭 측정용 APK를 만든다. Note9의 전용 서버와 장치 식별자는 [실기기 운영 지침](../../client/AGENTS.md)에 따라 확인한다.

```powershell
.\gradlew.bat :app:assemblePreview
.\gradlew.bat "-PbrieflyTestRunner=kr.briefly.app.TabTimingRunner" :app:assembleDebugAndroidTest
$preview = 'app/build/outputs/apk/preview'
adb -P 5038 -s $noteEndpoint install-multiple -r "$preview/app-preview.apk" "$preview/baselineProfiles/1/app-preview.dm"
adb -P 5038 -s $noteEndpoint install -r app/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk
adb -P 5038 -s $noteEndpoint shell am instrument -w -r com.briefly.preview.test/kr.briefly.app.TabTimingRunner
python tools/frame_probe.py --port 5038 --serial $noteEndpoint --package com.briefly.preview --scenario home-scroll --scenario feed-swipe --scenario tab-switch --scenario player-sheet --trials 3 --output build/note9-frames
```

기기에 설치한 APK의 SHA-256은 `c004e05fd9c0e15f44d7100c03f0a274174b1225b413b7618d12d925ef360989`다. `output-metadata.json`에서 API 29용 DM을 선택했고 Android 패키지 관리자가 `speed-profile / install-dm`을 보고했다. [Android 기준 프로필 설치 방식](https://developer.android.com/topic/performance/baselineprofiles/manually-create-measure?hl=ko)
