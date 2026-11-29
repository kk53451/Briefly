# X 안드로이드의 Kotlin 앱 구조

2026년 11월 26일, X 안드로이드 배포본 `com.twitter.android` **12.31.0-prod.01**을 REA로 조사했다. 홈에서 추천·팔로잉 탭이 열리는 경로와 팔로잉 정렬 변경을 따라갔다. 이 빌드에서는 **Android가 앱과 창을 띄우고, Decompose 컴포넌트가 탭과 기능 상태를 관리하며, Compose가 공용 타임라인을 그린다.** 데이터 조회와 설정 저장에도 각각 별도의 호출 경로가 있다.

## Kotlin이라는 근거

JetBrains는 2026년에 재작성된 X 안드로이드 앱을 100% Kotlin으로 소개한다. 실제 APK에서 `XApplication`과 `MainActivity` 둘 다 `kotlin.Metadata`를 갖고 있고, 홈에서 Kotlin 코루틴과 Flow를 쓰는 코드도 확인했다. 배포 메타데이터에는 Compose Runtime·UI 1.12.0과 kotlinx.coroutines 1.11.0이 기록돼 있다. ‘100%’는 JetBrains가 설명한 앱 구현에 대한 표현이다. APK에 포함된 외부 라이브러리 전체의 원본 언어 비율은 측정하지 않았다. 같은 글이 Android·iOS·웹 간 Kotlin Multiplatform 공유를 구체적으로 설명한 범위는 **X Chat의 비즈니스 로직**이다. [JetBrains의 Kotlin 정리](https://blog.jetbrains.com/kotlin/2026/08/kodees-kotlin-roundup-birthday-wishes-shipaton-2026-and-the-new-kotlin-ai-benchmark/)

## 앱을 켜서 홈을 볼 때

```mermaid
flowchart TD
    A["XApplication · 프로세스 초기화"] -.-> B["MainActivity · ComposeView에 UI 연결"]
    B -.-> C["홈 탭 부모 · 선택한 페이지와 자식 생명주기"]
    C --> F["추천 컴포넌트"]
    C --> G["팔로잉 컴포넌트"]
    F --> U["공용 타임라인 UI · Compose"]
    G --> U
    G --> S["팔로잉 정렬 상태와 설정 저장"]
    G --> T["공용 타임라인 컴포넌트 · 갱신과 페이징"]
    R["홈 저장소 · Apollo 작업 어댑터"] --> T
```

점선은 Android의 실행 순서와 홈 경로 진입을 요약한다. 실선은 조사한 코드에서 확인한 구성·전달 관계다.

| 위치 | 실제로 맡는 일 |
| --- | --- |
| `com.x.android.XApplication` | 매니페스트가 지정한 Application이다. 프로세스 시작 시 첫 게시물 표시 추적을 준비하고, 알림 등 Android 서비스가 사용할 의존성을 연결한다. |
| `com.x.android.main.MainActivity` | 런처 Activity다. 일반 표시 경로의 `onCreate`가 Activity Compose 브리지에 루트 UI 함수를 넘긴다. 브리지 안에서 `ComposeView.setContent`가 실제로 호출된다. |
| `com.x.home.tabbed` | 홈 부모가 Decompose의 페이지 목록과 선택 인덱스를 읽고 상태 변경을 구독한다. Essenty 생명주기 관찰자도 등록한다. 부모의 Compose 코드는 자식의 타입을 보고 추천·팔로잉 등에 맞는 화면 함수를 선택한다. [Decompose의 페이지 탐색 모델](https://arkivanov.github.io/Decompose/navigation/pages/overview/) |
| `com.x.home.foryou` · `com.x.home.following` | 각 탭의 선택과 동작을 소유한다. 두 탭의 화면 경로를 추적하면 같은 `com.x.urt.ui.b.g`로 연결된다. 이 공용 렌더러에는 해당 탭의 타임라인 컴포넌트, Compose 목록 상태, 화면별 콜백 등이 전달된다. |
| `com.x.urt` · `com.x.models.timelines.items` | 공용 타임라인 로직과 항목 모델이다. 팔로잉 컴포넌트는 목록 위치와 타입이 있는 항목 모델을 현재 타임라인 자식에게 넘기고, 그 항목을 표시할 presenter를 돌려받는다. |
| `com.x.repositories.home` · `com.x.repositories.urt` | 홈 저장소가 데이터 어댑터를 공용 타임라인 저장소에 연결한다. 추적한 어댑터는 Apollo 인터페이스를 구현한 타입 있는 작업 객체를 생성한다. 이 경로에서 확인한 것은 작업 객체의 생성까지다. 네트워크 호출 시점과 게시물의 디스크 캐시 정책은 실행 측정이 필요하다. |

덕분에 **어떤 게시물을 어떤 순서로 보여줄지**와 **게시물 목록을 화면에 어떻게 그릴지**가 서로 다른 코드에 놓인다. 추천과 팔로잉은 구성과 데이터 선택을 달리하면서 스크롤 목록 표현을 공유한다.

## 팔로잉 정렬을 바꿀 때

사용자가 팔로잉 정렬을 바꾸는 경우에는 화면·상태·데이터의 경계가 더 분명하게 보인다.

1. **이벤트를 받는다.** 팔로잉 컴포넌트 `com.x.home.following.m.B`가 `ChangeSorting`에 해당하는 이벤트에서 새 정렬값을 꺼낸다.
2. **다음 방문에 사용할 설정을 저장한다.** `following.h.e`는 Android `SharedPreferences`에 정렬값의 이름을 기록한다. 값이 없으면 기존 키를 삭제한다.
3. **현재 화면의 상태를 바꾼다.** 컴포넌트가 `MutableStateFlow`의 현재 상태를 읽고 정렬값을 바꾼 새 상태로 갱신한다. 랭킹 정렬 기능의 활성화 여부는 유지한다. 저장된 설정과 지금 UI가 관찰하는 상태가 다른 역할을 한다.
4. **새 정렬을 타임라인 구성에 전달한다.** 컴포넌트가 새 정렬을 담은 자식 구성을 라우터에 전달한다. 자식 생성 경로에서는 정렬에 맞는 홈 저장소와 갱신·페이징 객체를 공용 타임라인 컴포넌트에 공급한다.
5. **같은 목록 렌더러를 사용한다.** 팔로잉 화면은 현재 타임라인과 목록 상태를 공용 Compose UI에 넘긴다. 정렬이 추가되더라도 공용 목록을 매번 새로 구현할 필요가 없는 구조다.

이 경로에서 관찰한 패턴은 **UI 이벤트 → 기능 컴포넌트의 상태 변경 → 상태에 맞는 화면 표시**다. 패키지 이름과 일부 객체 이름이 보존돼 있어 책임을 구분할 수 있다. 회사 내부의 Gradle 모듈 경계, 전사 아키텍처 명칭, 모든 화면의 상태 관리 방식까지 APK로 확정할 수는 없다.

## Briefly와 대응되는 지점

Briefly의 `NewsFeed`에는 이미 탭 선택, 카드 위치, 드래그·정착 동작이 있다. X 구조를 참고한다면 **저장할 피드 선택·정렬은 기능 상태가 소유하고, 손가락이 카드를 움직이는 동안의 위치는 Compose가 소유하는 경계**가 실용적이다. 목록에 전달하는 기사 데이터와 콜백을 명시하면 같은 카드 렌더러를 서로 다른 뉴스 탭에 재사용할 수도 있다. [Briefly의 NewsFeed](../../native-android/app/src/main/java/kr/briefly/app/NewsFeed.kt) · [앞선 모션·최적화 분석](x-android-interaction-performance-2026-11-26.md)

## 분석 근거

앞선 조사에서 Android v3 서명과 X의 공개 인증서 지문을 대조한 기반 APK와 동일한 SHA-256 `10a9cc7df96f6838fe7f767117fd9c969a0a2c6b103fd5e487e46a3d48fb7140`을 재확인했다. Android SDK로 원본 매니페스트와 DEX를 읽고, REA 6.10.1과 JADX로 아래 메서드들을 확인했다. 메서드 단위 검사는 원본 DEX를 바이트 그대로 담은 분석용 컨테이너에서 수행했다. 기기 실행이나 실제 계정의 요청은 측정하지 않았다. [X의 Android 앱 인증서](https://x.com/.well-known/assetlinks.json)

| 확인 지점 | 원본 메서드 | REA Evidence ID 앞 16자리 |
| --- | --- | --- |
| 프로세스 및 UI 진입 | `XApplication.onCreate`, `MainActivity.onCreate` | `013bf0f8e99a1a8f`, `5d322a8bd97e0aab` |
| 홈의 페이지 연결과 자식별 화면 선택 | `com.x.home.tabbed.a.b`, `com.x.home.tabbed.a.g` | `f1cd3910cbb87d24`, `626be1fa0ca68da2` |
| 정렬 변경과 설정 저장 | `com.x.home.following.m.B`, `com.x.home.following.h.e` | `020afc5ead03650f`, `d743feeeb810bc63` |
| 공용 타임라인 렌더링과 항목 presenter 위임 | `com.x.home.following.y.invoke`, `com.x.home.following.m.s` | `cb71d8714067ca48`, `7a21b45ac059ed5c` |
| 홈 저장소의 Apollo 작업 생성 | `com.x.repositories.home.n.invoke` | `c53f1f0b05998f67` |
