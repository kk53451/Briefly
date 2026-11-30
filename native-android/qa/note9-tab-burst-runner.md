# 노트9에서 120ms 하단 탭 전환 재현하기

이미 사용 중인 Briefly 미리보기 앱(`com.briefly.preview`)을 대상으로 네 탭 순환과 홈↔피드를 한 번에 측정한다. PC는 측정을 시작하고 기록을 회수한다. 터치 시각은 노트9 안에서 맞추므로 Wi-Fi의 ADB 왕복 시간이 탭 사이에 더해지지 않는다. [기기 입력 코드](../tab-probe/src/main/java/kr/briefly/qa/AsyncBurst.java) · [실행·집계 코드](../tools/tab_burst.py)

## 새 체크아웃에서 실행

1. PC에 JDK 17, Android SDK Platform 36, Build Tools, Platform Tools, Node.js, Python 3.9 이상을 준비한다. `ANDROID_HOME`은 설치한 SDK를 가리켜야 한다. Gradle은 저장소의 래퍼를 쓰고 Python은 표준 라이브러리만 쓴다.
2. 등록한 Galaxy Note9(SM-N960N)의 Wi-Fi ADB 연결을 준비하고 화면 잠금을 해제한다. 기존 한국어 미리보기 앱에서 온보딩을 마치고 홈·피드·팟캐스트·프로필을 열 수 있어야 한다. 비교할 때는 같은 데이터, 세로 화면, 1440×2960, 560dpi, 60Hz, Android 10 설정을 사용하고 입력이 끝날 때까지 기기를 조작하지 않는다. 연결 복구 절차는 [노트9 운영 지침](../../client/AGENTS.md)을 따른다.
3. 저장소 루트에서 아래 PowerShell을 실행한다. `$expectedHardware`에는 등록 때 확인한 하드웨어 일련번호를 입력한다. Wi-Fi 주소와 별개이며, 매번 연결된 기기의 값을 복사해 넣으면 다른 기기를 걸러내는 의미가 사라진다.

```powershell
Set-Location native-android
$env:Path = (Join-Path $env:ANDROID_HOME 'platform-tools') + ';' + $env:Path
$env:BRIEFLY_NOTE_ENDPOINT = Read-Host '등록된 노트9의 Wi-Fi IPv4:5556'
$expectedHardware = Read-Host '등록된 노트9의 하드웨어 일련번호'
node ../client/tools/note-device.cjs status
if ($LASTEXITCODE -ne 0) { throw '노트9 전용 연결을 확인하세요.' }
.\gradlew.bat :tab-probe:assembleDebug
if ($LASTEXITCODE -ne 0) { throw '계측 APK 빌드에 실패했습니다.' }
$out = 'build/tab-burst-' + (Get-Date -Format 'yyyyMMdd-HHmmss')
python tools/tab_burst.py run --port 5038 --serial $env:BRIEFLY_NOTE_ENDPOINT --hardware-serial $expectedHardware --output $out
if ($LASTEXITCODE -ne 0) { throw "측정 중단. 저장된 기록을 확인하세요: $out" }
```

앱의 미리보기 서명 키는 필요 없다. Gradle이 별도 계측 앱 `kr.briefly.qa.note9motion`을 디버그 서명한다. 실행기는 이 계측 앱만 설치하고 끝나면 제거한다. 동일한 계측 APK가 이미 있으면 재사용해 남겨두고, 서로 다른 APK가 해당 이름으로 설치되어 있으면 그 자리에서 중단한다. Briefly의 기존 설치와 데이터 디렉터리는 그대로 사용한다.

## 한 번의 실행이 만드는 입력

| 순서 | 시작 상태와 입력 | 회차별 입력 수 | 합계 |
| --- | --- | --- | ---: |
| 1. 네 탭 순환 | 네 탭을 한 바퀴 예열하고 홈으로 복귀한다. 각 회차에서 피드 → 팟캐스트 → 프로필 → 홈 순서를 반복한다. | 5·6·7·8번을 두 차례 반복 | 8회, 52번 |
| 2. 홈↔피드 | 같은 앱 프로세스에서 각 회차를 홈에서 시작해 피드 → 홈 순서를 반복한다. | 5·6번을 네 차례 반복 | 8회, 44번 |

매회 홈으로 돌아와 700ms 대기하고 홈 본문을 확인한 다음 앱의 HWUI 통계를 초기화한다. 손을 누르는 시작 시각 사이의 목표가 **120ms**다. 한 번의 누름은 35ms를 목표로 하고, 마지막 손 뗌 주입이 끝난 뒤 450ms 대기해 프레임 통계를 읽는다. 마지막 목적지는 하단 메뉴 이름과 구분되는 본문 접근성 항목으로 검사한다. 예를 들어 피드는 ‘팔로잉’을 찾는다. 매 입력 사이에 화면 검사를 끼워 넣으면 빠른 입력의 간격이 달라지므로 중간 탭의 표시 여부를 검사하는 용도는 별도 녹화가 필요하다.

## 결과 읽기와 재집계

- `before.json`, `after.json`에서 Briefly APK·설치된 ART 메타데이터의 해시, 컴파일 상태, UID, 설치·갱신 시각, 데이터 경로와 디스플레이 조건을 대조한다. `settings-before.json`과 `settings-after.json`은 읽기 설정·관심 주제 화면에서 읽은 값의 해시다. 이는 두 화면의 설정 보존을 확인하며 전체 사용자 데이터베이스의 무결성 검사는 별도다.
- `fixed-…-4/`, `fixed-…-2/`에 각각 `runner.log`, 8개의 `*-result.txt`와 8개의 `*-hwui.txt`가 생긴다. 전자는 회차별 실제 입력 시작 시각·터치 주입 소요 시간·마지막 탭을, 후자는 초기화 이후 해당 앱의 Android HWUI 원본을 담는다.
- `summary.json`은 두 조건과 전후 보존 검사가 모두 성공했을 때 생성된다. `tap_start_interval_ms`의 중앙값·p95를 먼저 확인하고, `hwui_bucket_ms`의 중앙값·p95 및 `missed_deadlines / rendered_frames`를 함께 비교한다. HWUI 값은 그려진 프레임 시간의 히스토그램 구간이다. 실제 표시 FPS, 터치에서 첫 픽셀까지의 지연은 별도 계측이 필요하다.
- 잠금 화면, 다른 포그라운드 앱, 누락된 본문, 바뀐 조건, 기존 출력 폴더 등으로 중단되면 오류 메시지와 생성된 회차 로그를 확인한다. 원인을 해소한 뒤 새 출력 폴더로 실행하면 처음부터 같은 순서로 다시 측정한다.

완료한 실행은 기기 연결 없이 PowerShell에서 다시 집계할 수 있다. `$out`은 원본 두 폴더가 들어 있는 한 실행의 경로다.

```powershell
python tools/tab_burst.py summarize --input $out
python -m unittest discover -s tools -p test_tab_burst.py
```

빌드 간 비교에는 각 빌드에서 이 절차를 동일하게 실행한다. 같은 버전 이름이라도 APK나 ART 프로필이 다를 수 있으므로 설치 회차별 해시를 기록하고, 온도·충전 상태와 백그라운드 부하도 가능한 한 맞춘다. 이전 교차 실험의 기준·수정값과 재집계 예제는 [노트9 하단 탭 전환과 프레임 마감](note9-tab-deadlines.md)에 있다.

## 2026-11-30 새 체크아웃 검증

커밋 `1108fc012`의 추적 파일만 있는 체크아웃에서 앱 서명 키와 기존 빌드 산출물 없이 계측 APK를 빌드했다. 노트9에 이미 설치된 Briefly 0.2.5(7)를 유지해 두 시나리오를 차례로 실행했다. 아래는 이 설치본에서 한 번 완주한 결과다.

| 시나리오 | 입력 | 실제 시작 간격 중앙값 / p95 | HWUI 중앙값 / p95 | 프레임 마감 초과 | 마지막 본문 확인 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 네 탭 순환 | 52번 | 120 / 121ms | 15 / 28ms | 55/164 (33.54%) | 8/8회 |
| 홈↔피드 | 44번 | 120 / 121ms | 18 / 28ms | 67/138 (48.55%) | 8/8회 |

설치된 앱의 APK(`788e9f97…`)와 ART 메타데이터(`6b5ed21f…`), 컴파일 상태(`speed-profile / install-dm`), UID·설치 시각 및 두 설정 화면의 해시가 전후 일치했다. 계측 앱은 제거됐고 Briefly는 홈으로 돌아왔다. 이 측정은 도구의 재현성을 검증한 것이며, 별도 최적화의 전후 비교에는 두 설치본의 교차 측정이 필요하다. [이 실행의 회차별 원본과 설치 전후 기록](note9-tab-burst-2026-11-30.zip)

이후 같은 기기에서 48.6%를 재현하고 기존판과 수정 후보를 교차 설치했다. 홈↔피드와 네 탭의 초과 건수·프레임 시간·본문 검증은 [후속 실기기 비교](note9-tab-glyph-layer.md)에 있다.

`native-android/`에서 보관된 결과를 기기 없이 검산할 수 있다. ZIP에는 바로 집계할 수 있는 두 입력 조건의 로그와 저장 당시의 `summary.json`이 함께 있다.

```powershell
$sample = 'build/sample-' + (Get-Date -Format 'yyyyMMdd-HHmmss')
Expand-Archive -LiteralPath qa/note9-tab-burst-2026-11-30.zip -DestinationPath $sample
python tools/tab_burst.py summarize --input $sample
```
