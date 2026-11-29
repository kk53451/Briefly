# X 안드로이드에서 스크롤과 화면 전환이 자연스럽게 느껴지는 이유

2026년 11월 26일에 X 안드로이드 배포본 `com.twitter.android` **12.31.0-prod.01**의 홈 탭, 제스처, 미디어 선로딩, 스크롤 계측 코드를 조사했다. REA로 읽은 메서드와 원본 DEX의 호출 관계를 대조했다. 아래 수치는 코드 상수, 배포 프로필 집계, 기존 Briefly 실측에 각각 출처를 붙였다. **X를 실제 기기에서 실행해 얻은 FPS나 터치 지연 수치는 없다.**

## 1. 손가락이 두 탭 사이에 있을 때 표시선도 두 탭 사이에 있다

X의 홈 탭은 페이지 이동 중에 **출발 탭, 도착 탭, 진행률**을 함께 계산한다. Compose Pager에서 페이지 번호와 소수점 이동량을 읽고 진행률을 0~1로 제한한다. 출발 탭에 머물러 있으면 진행률은 0이다. 탭 표시선을 배치하는 코드가 이 값을 받아 두 탭의 **왼쪽 끝과 오른쪽 끝을 각각 보간**한다. 탭 제목의 길이가 달라도 위치와 폭이 함께 이어지는 이유다. 가로로 스크롤되는 탭 목록에는 이웃한 탭의 중심 사이를 보간해 현재 구간을 화면 안에 두는 경로도 있다. [Compose Pager의 상태 모델](https://developer.android.com/develop/ui/compose/layouts/pager)

예를 들어 설명용으로 첫 탭의 경계를 0~80px, 다음 탭의 경계를 80~200px로 놓자. 25%만큼 밀었을 때 표시선은 20~110px, 다시 10%로 돌아오면 8~92px가 된다. 손가락을 되돌리는 동작도 같은 값으로 표현된다. 분석한 빌드에는 표시선의 폭·오프셋 또는 색상에 **250ms**를 주는 애니메이션 경로도 있다. 이 값의 적용 범위는 해당 속성이며, 손가락으로 넘기는 화면 전체의 고정 전환 시간은 확인되지 않았다.

## 2. 서랍을 여는 의도와 새로고침할 만큼 당긴 순간을 구분한다

- **가로 서랍 제스처**는 최초 터치 위치와 시스템 제스처 영역의 시작 여백을 확인한다. 손가락이 처음 닿은 x좌표에서 얼마나 움직였는지 계산하고, Android의 `ViewConfiguration.getScaledTouchSlop()`에 도달한 뒤 열리는 방향까지 맞으면 시작 콜백을 한 번 보낸다. 오른쪽에서 왼쪽으로 읽는 레이아웃에서는 방향 판정을 뒤집는다. 시작을 알린 경우에만 손가락이 모두 떨어졌을 때 종료 콜백을 보낸다. 작은 손떨림이 곧바로 서랍 열기로 해석되는 일을 줄이는 구조다.
- **당겨서 새로고침**하는 공통 컴포넌트는 당김 진행률이 `1.0` 이상에 처음 도달하면 Compose의 햅틱 피드백을 한 번 호출한다. 그 위에서 손을 계속 움직여도 반복하지 않는다. 진행률이 다시 1.0 아래로 내려가면 다음 진동을 허용한다. 진동이 알려주는 것은 제스처의 기준선 통과 시점이다. 네트워크 요청 완료 시점과는 별도로 결정된다.

두 동작에서 참고할 부분은 사용자의 손이 계속 움직이는 동안 **언제 한 번만 반응할지**를 명확히 정했다는 점이다. 기기별 이동 기준은 Android에서 받고, X가 결정해야 하는 방향과 경계 통과 상태는 앱에서 관리한다.

## 3. 미디어를 미리 준비하면서 필요가 사라진 작업도 취소한다

| 경로 | 배포 코드에서 확인한 처리 | 체감에 연결되는 이유 |
| --- | --- | --- |
| 이미지 | 새 후보 집합을 이미 추적 중인 요청과 비교한다. 후보에서 빠지면 Coil의 `dispose()`를 호출해 제거하고, 계속 필요한 요청은 유지하며, 새 후보에만 요청을 만든다. 이 선로딩 경로의 요청 크기는 **64×64px**다. 절전 모드이면 목록 갱신을 건너뛴다. | 사용자가 빠르게 앞뒤로 넘길 때 같은 요청을 계속 새로 만들거나, 지나간 항목에 후속 작업이 쌓이는 일을 줄일 수 있다. 64×64는 이 경로의 이미지 요청 크기다. 실제 다운로드 바이트 수와 최종 표시 크기는 별도다. |
| 동영상 | 현재 재생 인덱스와 후보 인덱스의 차이를 구한다. 앞과 뒤의 범위를 따로 두고 Media3에 전달하는 준비 단계를 고른다. 가까운 후보에는 설정된 시간만큼의 로딩을, 다른 구간에는 트랙 선택 등 다른 준비 상태를 지정하는 분기가 있다. | 곧 볼 가능성이 있는 영상에는 일찍 비용을 쓰고, 가능성이 낮은 영상에는 작은 비용만 배정할 수 있다. 설정은 실행 시 주입되므로 사용자에게 실제로 적용된 영상 개수나 버퍼 길이는 이 자료로 확정할 수 없다. |

이미지 수와 영상 버퍼를 늘리면 디코딩, 메모리, 네트워크 비용도 늘어난다. 이 빌드에서 관찰한 최적화는 항목 간 거리와 여전히 유효한 요청을 기준으로 그 비용을 배분하는 방식이다. [Android Media3 선로딩 문서](https://developer.android.com/media/media3/exoplayer/preloading-media/preloadmanager)

## 4. 첫 실행과 첫 스크롤에 사용할 코드도 배포할 때 준비한다

원본 APK에는 60,041바이트의 ART Baseline Profile이 있다. 프로필에 기록된 DEX 10개의 CRC와 메서드 테이블 크기를 원본과 대조했다. 프로필의 **54,476개 DEX 메서드 항목** 중 18,648개가 `com.x` 또는 `com.twitter` 아래에 있다. 런처의 `MainActivity.onCreate`, `MainActivity.onStart`, 팔로잉 피드의 `com.x.home.following.a.emit`, 스크롤의 `com.x.urt.scroll.b.invokeSuspend`에는 모두 Hot·Startup·Post-startup 표시가 들어 있다. 개수는 DEX 항목 단위다.

Android 런타임은 이 정보를 이용해 지정된 실행 경로를 미리 컴파일할 수 있다. 사용자가 처음 홈에 들어가거나 처음 스크롤할 때 컴파일 작업이 입력·렌더링과 겹칠 가능성을 줄이는 방법이다. 특정 기기에서 어느 항목이 실제로 컴파일됐는지, 몇 ms를 절약했는지는 측정이 필요하다. [Android Baseline Profiles](https://developer.android.com/topic/performance/baselineprofiles/overview)

### 배포 프로필이 실제로 포함한 경로

11월 30일에 같은 해시의 기반 APK에서 프로필을 꺼내 Android SDK의 `profgen dumpProfile`로 다시 읽었다. 최상위 DEX 12개 중 10개에 대응하는 프로필 레코드가 있었다. 각 레코드의 체크섬·메서드 테이블 크기를 해당 DEX와 대조했다. 클래스 단독 규칙을 뺀 메서드 규칙 54,476개의 플래그 조합은 HSP 50,572개, P 3,616개, HP 175개, SP 109개, S 4개였다. H는 자주 실행되는 경로, S는 시작 중, P는 시작 후를 표시한다. 아래 수는 패키지 접두어로 분류했으며 한 메서드가 실행된 횟수나 CPU 사용량을 나타내지는 않는다. [검산값과 대표 메서드 12개](evidence/x-android-12.31.0-art-profile.json) · [Android 프로필 규칙 형식](https://developer.android.com/topic/performance/baselineprofiles/manually-create-measure)

| 경로 | 메서드 규칙 | 이 배포본에서 대조한 동작 |
| --- | ---: | --- |
| `com/x/home/tabbed/` · `com/x/home/following/` | 81 · 63 | 홈 페이지 구성과 팔로잉 정렬 이벤트 처리 |
| `com/x/ui/common/tabs/` · `com/x/navigation/` | 79 · 329 | 전자는 Pager 진행률·표시선 경로를 포함한다. 후자는 탐색 패키지 전체의 규칙 수다. |
| `com/x/ui/common/gestures/` · `com/x/ui/common/pulltorefresh/` | 18 · 6 | 제스처 처리와 새로고침 상태 관찰 |
| `com/x/media/imageloader/prefetch/` · `com/x/media/playback/preloadmanager/` | 8 · 30 | 이미지 선로딩 후보 갱신과 동영상 준비 단계 선택. 두 패키지의 모든 규칙에 HSP가 붙었다. |
| `com/x/urt/scroll/` · `com/x/perftown/` | 16 · 67 | 타임라인 스크롤 관찰과 프레임 콜백을 포함한다. |
| `androidx/compose/` · `androidx/media3/` · `coil3/` | 11,152 · 1,990 · 410 | 배포 프로필에는 앱이 호출하는 라이브러리 메서드도 들어간다. 규칙을 앱 팀과 라이브러리 중 누가 작성했는지는 이 결과로 식별할 수 없다. |

같은 배포본을 가진 경우 다음 PowerShell로 총계와 개별 메서드를 확인할 수 있다. Android SDK Command-line Tools 20.0에서 실행했다. 전체 텍스트는 로컬 임시 폴더에 생성한다.

```powershell
$apk = (Resolve-Path (Read-Host 'X 12.31.0-prod.01 기반 APK 경로')).Path
if ((Get-FileHash -Algorithm SHA256 $apk).Hash -ne '10a9cc7df96f6838fe7f767117fd9c969a0a2c6b103fd5e487e46a3d48fb7140') { throw '분석 표본 해시가 다릅니다.' }
$dir = New-Item -ItemType Directory -Path (Join-Path $env:TEMP ('x-profile-' + [guid]::NewGuid()))
$prof = Join-Path $dir.FullName 'baseline.prof'
$rules = Join-Path $dir.FullName 'rules.txt'
python -c "import pathlib,sys,zipfile; pathlib.Path(sys.argv[2]).write_bytes(zipfile.ZipFile(sys.argv[1]).read('assets/dexopt/baseline.prof'))" $apk $prof
& "$env:ANDROID_HOME/cmdline-tools/latest/bin/profgen.bat" dumpProfile --profile $prof --apk $apk --output $rules
if ($LASTEXITCODE -ne 0) { throw '프로필 변환에 실패했습니다.' }
(Select-String -LiteralPath $rules -Pattern '^[HSP]+L.+;->' | Measure-Object).Count
Select-String -LiteralPath $rules -Pattern '^[HSP]+Lcom/x/media/playback/preloadmanager/w;->a\('
```

## 5. 홈 스크롤을 독립된 구간으로 계측한다

홈 타임라인의 Compose 목록 상태는 X의 `perftown` 측정기로 연결된다. 스크롤 관찰 경로가 측정을 시작하고 정상 종료와 예외 종료 양쪽에서 정리한다. `Choreographer.FrameCallback` 구현은 다음 콜백을 예약하고 현재 순번과 `frameTimeNanos`를 수집기로 넘긴다. 같은 패키지에는 최근 **최대 30개**의 프레임 시각을 보관하고 **10회마다** 첫 시각과 마지막 시각의 차이에서 평균 콜백 빈도를 구하는 구현도 있다.

이 계측으로 실행 중 UI 프레임 콜백의 간격을 관찰할 수 있다. 한 프레임의 GPU 표시 완료 시각이나 손을 댄 순간부터 실제 픽셀이 바뀔 때까지의 지연을 알려면 별도 계측이 필요하다. APK 검사로 운영 중 X가 유지하는 FPS나 p95 수치를 알 수는 없다. [Android 프레임 측정 지표](https://developer.android.com/topic/performance/benchmarking/macrobenchmark-metrics#frametimingmetric)

## Briefly에서 무엇을 먼저 비교할까

Briefly의 Kotlin 카드 피드는 이미 진행 중인 애니메이션을 새 드래그로 다시 잡을 수 있고, 현재 카드와 바로 옆 카드만 구성한다. 사진도 표시 크기에 맞춰 샘플링하고 IO 스레드에서 디코딩하며 16MiB 캐시를 사용한다. 홈·피드 탭은 입력이 잠잠해진 뒤 다음 탭을 준비한다. [카드와 이미지 구현](../../native-android/app/src/main/java/kr/briefly/app/NewsScreen.kt) · [탭 준비와 유지](../../native-android/app/src/main/java/kr/briefly/app/MainActivity.kt)

비교할 가치가 가장 큰 동작은 **카드를 반쯤 밀었다가 반대로 되돌리고, 손을 놓은 직후 다시 잡는 경우**다. 화면 녹화에서 손가락과 카드·표시선이 같은 순간에 방향을 바꾸는지 보고, 같은 시나리오에서 느린 프레임과 다음 입력 전달 시간을 따로 기록하면 된다. 미디어는 빠르게 세 장을 넘겼다가 한 장 되돌리는 동안 어떤 요청이 계속 살아 있고, 어떤 비트맵이 다시 디코딩되는지 보면 선로딩을 더할 가치가 있는지 판단할 수 있다.

Briefly에는 이미 비교 기준이 있다. Galaxy Note9 60Hz에서 홈과 피드를 예열한 뒤 최적화 빌드 0.2.4와 0.2.5를 경로별 7회씩 번갈아 비교했다. **검색에서 홈으로 돌아와 첫 실제 콘텐츠가 확인된 시간의 중앙값은 254→71ms**, 다음 피드 탭 누름이 앱에 전달되는 시간은 **78→14ms**였다. 첫 수치는 PixelCopy에 걸린 시간까지 포함한다. 이 수치를 출발점으로 삼으면 애니메이션 모양과 사용자가 다음 동작을 할 수 있는 시점을 각각 평가할 수 있다. [Briefly 기기 측정 기록](../../native-android/qa/note9-retained-tabs.md)

## 분석 표본과 재확인 근거

- **배포본**은 XAPK 미러에서 받은 `com.twitter.android`, versionCode `312310001`이다. 기반 APK의 SHA-256은 `10a9cc7df96f6838fe7f767117fd9c969a0a2c6b103fd5e487e46a3d48fb7140`이다. Android SDK의 `apksigner`로 v3 서명이 유효함을 검증했고, 인증서 SHA-256 `0fd9a0cfb07b65950997b4eaebdc53931392391aa406538a3b04073bc2ce2fe9`가 X의 공식 앱 연결 목록과 일치했다. [X의 인증서 목록](https://x.com/.well-known/assetlinks.json) · [분석한 배포본](https://www.apkba.com/twitter/com.twitter.android/download/12.31.0-prod.01)
- **분석 방식**은 REA 6.10.1과 JADX의 정적 메서드 검사, Android SDK 도구를 이용한 원본 DEX 대조다. APK에는 Compose UI·Foundation 1.12.0 메타데이터가 있었다. 전체 APK의 JADX 인덱싱은 사용 가능한 힙 한도를 넘겨, 메서드 분석에는 원본과 바이트가 동일한 `classes5.dex`와 `classes.dex`를 각각 담은 작은 분석용 컨테이너를 사용했다. 원본 Kotlin과 난독화 매핑은 확보하지 않았으며 다른 X 버전과 실시간 실험 설정은 조사 범위 밖이다.
- **DEX 식별값**은 `classes5.dex`의 SHA-256 `7642549c28c01245d2ca247d591925ee1da0e96db6bb1642a0e422ce5c464919`, `classes.dex`의 SHA-256 `9762183b3791b9c406a89182f0fa579fbcbbdf33f7be7eb8333370f6cd2be49a`다. Baseline Profile SHA-256은 `b73e6dc7ae25f5f56464a437f41b084cab80d55cdccc383e8d9420fb293f7284`다.

| 관측 지점 | 배포본의 클래스·메서드 | REA Evidence ID 앞 16자리 |
| --- | --- | --- |
| 탭 진행률과 표시선 좌우 경계 | `com.x.ui.common.tabs.a.i`, `a.f`, 이 메서드가 선택한 `androidx.compose.material.g0.invoke` 분기 4 | `3d63a4f253f95ef2`, `5ccd815c318d9f88`, `0b3be576ee516b0f` |
| 표시선의 폭·오프셋 애니메이션, 인접 탭 가운데 맞춤 | `com.x.ui.common.tabs.y0.g`, `com.x.ui.common.tabs.w0.invoke` | `15be9173854d7ba7`, `5192f26bcc6142c3` |
| 가로 제스처와 새로고침 햅틱 | `com.x.ui.common.gestures.c.invokeSuspend`, `com.x.ui.common.pulltorefresh.b.emit` | `90bbf4ea0028f73c`, `d33d1cf4f5c50a41` |
| 이미지 요청 취소·유지, 동영상 준비 단계 | `com.x.media.imageloader.prefetch.a.a`, `com.x.media.playback.preloadmanager.w.a` | `5bfedd3aa8d78a03`, `9148b422c472ba49` |
| 홈 스크롤 관찰과 프레임 시각 | `com.x.urt.scroll.b.invokeSuspend`, `com.x.perftown.k.doFrame` | `df9e5f0b8287932d`, `e40bf22061b91309` |
| 원본 APK의 서명 레코드 | `inspect_apk_signature`, 서명자 조회 | `66593264e8b17e62`, `76c4e83ec9bdfe1f` |
