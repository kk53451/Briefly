# Briefly Android

브리플리 디자인 0.3의 Kotlin Android 클라이언트입니다. Compose가 화면과 제스처를 렌더링하고 Media3 서비스가 024회 음원과 Android 미디어 컨트롤을 관리합니다. 디자인과 기능 비교의 기준은 보존한 디자인 자료와 [기존 Note9 화면 기록](../docs/handoff/2026-10-31-ui-qa.md)입니다.

## 빌드

JDK 17, Android SDK Platform 36, Android SDK Build Tools를 설치한 환경에서 이 디렉터리를 작업 위치로 사용합니다.

```powershell
.\gradlew.bat :app:assembleDebug :app:assembleDebugAndroidTest :app:lintDebug
.\gradlew.bat :app:assemblePreview :app:assembleBenchmark :app:assembleRelease
```

| 빌드 | 용도 |
| --- | --- |
| debug | 기능 검증. 패키지 이름은 기존 Expo Android 앱과 같은 `com.briefly.preview`입니다. |
| preview | 실기기 사용용. 기존 미리보기 앱 위에 업데이트할 수 있는 서명과 R8 최적화를 적용합니다. |
| benchmark | 성능 측정. R8 최적화와 로컬 서명을 적용한 `com.briefly.preview.benchmark`를 별도로 설치합니다. |
| release | 배포 서명이 필요한 최적화 APK를 생성합니다. |

기존 설치본을 업데이트하려면 원래의 서명 키가 필요합니다. 이 작업 폴더에서는 Expo 미리보기 키 `.local/signing/preview.keystore`를 재사용합니다. 첫 시작에 기존 AsyncStorage 데이터베이스에서 화면·읽기 설정, 관심 주제, 저장 기사, 댓글, 재생목록 순서, 024회 재생 위치를 가져옵니다.

## 화면과 데이터

| 영역 | 주요 경로 |
| --- | --- |
| 첫 실행 및 계정 | `/welcome`, `/onboarding`, `/sign-in` |
| 뉴스 | `/`, `/feed`, `/search`, `/article`, `/stories/{id}`, `/comments` |
| 회차 및 듣기 | `/edition`, `/issues`, `/issues/{id}`, `/player`, `/motion-preview` |
| 팟캐스트 | `/podcasts`, `/shows`, `/show`, `/episodes`, `/playlist`, `/article-player`, `/podcast-player` |
| 설정 | `/settings`, `/topics`, `/reading-settings`, `/notifications`, `/notification-settings` |

기존 `briefly-preview://` 딥링크를 지원합니다. 예를 들어 `briefly-preview:///issues/music`은 024회의 음악 이슈를 엽니다. 앱에 포함된 024회 녹음은 오프라인 재생, 구간 이동, 화면 꺼짐·백그라운드 재생, 미디어 키를 지원합니다. 외부 프로그램 음원과 인증·푸시·댓글 게시 서비스의 연결 상태는 기존 미리보기와 같습니다.

## 24시간 라디오

팟캐스트 탭에서 **24시간 라디오**를 열거나 `briefly-preview:///radio`로 진입합니다. 채널을 선택해 한국 시각 기준 하루 전체 편성을 살펴본 뒤 들을 수 있습니다. 방송은 화면을 꺼도 계속됩니다. 채널에서 나갔다 다시 청취하면 현재 방송 지점에 합류합니다.

**채널 선택**에서 다른 채널의 방송과 편성을 둘러볼 수 있습니다. **지금 방송 듣기**를 누르면 그 채널로 전환합니다. 편성표에서 시간대를 고르거나 **지금**을 눌러 방송 중인 코너로 돌아올 수 있습니다. **내 신청곡**에서 선택한 채널의 대기열을 재생 순서대로 확인합니다. [Figma 채널 홈](https://www.figma.com/design/D0l6pgIQRqw9YkdiHLkplv/?node-id=8201-29605) · [채널 선택](https://www.figma.com/design/D0l6pgIQRqw9YkdiHLkplv/?node-id=8201-29207) · [편성표](https://www.figma.com/design/D0l6pgIQRqw9YkdiHLkplv/?node-id=8201-26237) · [신청곡](https://www.figma.com/design/D0l6pgIQRqw9YkdiHLkplv/?node-id=8201-29141)

**내 신청곡** 검색창에 자유롭게 입력해 YouTube 영상을 검색합니다. **CC 표시 영상만**을 켜면 YouTube의 라이선스 필터가 적용됩니다. 선택한 영상에 사용이 허가된 동일 녹음이 있으면 내 라디오 대기열에 신청하고, 그 밖의 영상은 이 기기·채널의 영상 목록에 최대 30일 보관할 수 있습니다. 원본은 YouTube에서 열립니다. 라디오 재생에는 카탈로그의 독립 음원을 사용합니다. [신청곡 기능 명세](../docs/radio-song-requests.md)

기본 빌드에는 문화·사회 채널의 024회 편집 샘플과 개발용 간주가 포함됩니다. 운영 채널에는 `-PbrieflyRadioFeedUrl=https://<API 호스트>/v1/radio`를 지정해 APK를 빌드합니다. 앱은 마지막으로 읽은 유효한 편성을 보관합니다. 운영팀은 권리를 확인한 기본 플레이리스트와 신청 가능한 녹음을 카탈로그에서 관리합니다. [라디오 생성·검수·발행](../api/README.md) · [내장 카탈로그](app/src/main/assets/radio/catalog.json)

실제 YouTube 검색을 사용하려면 위 `brieflyRadioFeedUrl`에 해당하는 API 서버에 `YOUTUBE_DATA_API_KEY`를 설정합니다. 내장 예시에서 영상 ID `2eZVbrO6Z1M`는 Kevin MacLeod의 `Monkeys Spinning Monkeys`와 연결됩니다. 작곡가 사이트에서 제공받은 원본 MP3를 사용하며 **음원 정보**에서 저작자와 이용 조건을 확인할 수 있습니다. 화면의 YouTube 아이콘은 공식 배포 자산을 사용합니다. [API 설정](../api/README.md#channel-radio) · [원본 음원](https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1400011) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) · [YouTube 아이콘](https://brand.youtube/youtube-icon)

이전 클라이언트에서 옮긴 노트9 연결 도구와 폰트 생성기의 [원본 라이선스](tools/legacy-client-LICENSE.txt)를 함께 보존합니다.

## 노트9 연결

`native-android`에서 아래 명령을 실행합니다. 전용 도구는 Wi-Fi ADB 포트 5038에서 등록된 Galaxy Note9의 모델과 하드웨어 일련번호를 확인합니다. 기기 주소는 Git에서 제외한 `.local/note-device.json`의 `endpoint` 값 또는 `BRIEFLY_NOTE_ENDPOINT` 환경 변수에 `IPv4:5556` 형식으로 지정합니다. 환경 변수가 우선합니다.

```powershell
node tools/note-device.cjs status
.\gradlew.bat :app:assemblePreview
node tools/note-device.cjs install
node tools/note-device.cjs open
```

기존 앱을 업데이트할 때는 빌드 전에 등록된 미리보기 키가 `.local/signing/preview.keystore`에 있어야 합니다. 키가 없는 개발 환경에서는 기본 디버그 키로 빌드됩니다. 설치 도구는 `adb install -r`로 패키지를 교체합니다. 서명 불일치가 발생하면 원래 키를 복원해 다시 빌드하세요.

기기 재부팅으로 Wi-Fi ADB가 꺼진 경우에만 등록된 노트9를 USB로 연결해 아래 절차를 사용합니다. 공유 서버는 재시작하지 않습니다. 이후 설치·실행은 전용 도구를 사용합니다.

```powershell
$noteUsb = '280858a469217ece'
if ((adb -P 5037 -s $noteUsb shell getprop ro.product.model) -ne 'SM-N960N' -or
    (adb -P 5037 -s $noteUsb shell getprop ro.serialno) -ne $noteUsb) { throw '등록된 노트9를 확인하세요.' }
adb -P 5037 -s $noteUsb shell ip -f inet addr show wlan0
adb -P 5037 -s $noteUsb tcpip 5556
$env:BRIEFLY_NOTE_ENDPOINT = Read-Host '위에서 확인한 노트9 Wi-Fi IPv4:5556'
node tools/note-device.cjs connect
```

## 기기 검증

측정에 사용할 기기의 ADB 서버 포트와 시리얼을 명시합니다. 에뮬레이터 측정에는 이 작업 전용 서버와 AVD를 사용했습니다. Note9 연결은 [노트9 연결 안내](#노트9-연결)을 따릅니다.

```powershell
adb -P 5048 -s emulator-5580 install -r app/build/outputs/apk/debug/app-debug.apk
adb -P 5048 -s emulator-5580 install -r app/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk
adb -P 5048 -s emulator-5580 shell am instrument -w com.briefly.preview.test/androidx.test.runner.AndroidJUnitRunner
adb -P 5048 -s emulator-5580 install -r app/build/outputs/apk/benchmark/app-benchmark.apk
python tools/frame_probe.py --port 5048 --serial emulator-5580 --output build/frame-results
```

측정 도구는 예열 후 홈 스크롤, 피드 넘기기, 카테고리 전환, 미니 플레이어 드래그를 실행하고 `gfxinfo framestats` 원문과 요약 JSON을 기록합니다. `FrameCompleted − IntendedVsync`는 프레임 완료 지연을 나타냅니다. 표시 주기의 역수와 프레임 완료 지연은 서로 다른 값입니다. S25+에서 벤치마크 APK를 실행할 때는 실제 활성 디스플레이 모드와 프레임 간격 8.33ms를 결과에서 함께 확인합니다.

[화면 비교 및 에뮬레이터 검증](qa/validation.md) · [Note9 연속 스와이프 실측](qa/note9-interaction.md) · [0.2.2 홈·피드 전환 추적](qa/note9-tab-switch.md) · [0.2.5 검색·기사 복귀 및 다음 터치 실측](qa/note9-retained-tabs.md)

기존 앱 데이터를 유지한 채 노트9에서 홈↔피드와 네 탭 순환을 재현하려면 [120ms 탭 테스트 실행 방법](qa/note9-tab-burst-runner.md)을 따릅니다. 이전 교차 실험의 측정값·메모리 비용과 다른 Kotlin 앱에서 쓸 기록 양식도 확인할 수 있습니다. [노트9 하단 탭 전환과 프레임 마감](qa/note9-tab-deadlines.md) · [Android UI 성능 가이드](../docs/engineering/android-ui-performance.md)
