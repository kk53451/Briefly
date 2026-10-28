# Briefly React Native / Expo

2026-10-25 사용자 선택으로 시작한 모바일·웹 공통 클라이언트다. Expo SDK 58, React Native, Expo Router, expo-audio를 사용한다. 기존 Flutter와 백엔드는 그대로 두고 `client/`에서 샘플 한 회차의 읽기 → 같은 구간 듣기를 검증한다.

2026-10-27 사용자 재요청에 따라 Figma 다크 **30개 화면 상태**를 원본 데이터로 다시 구현하고 Note9 release APK에 설치했다. 임의 안내·카운터·잘못된 에셋을 제거하고 4개 탭, 원본 사진·카드·플레이어 구성을 복원했다. 추천 피드의 스와이프와 양쪽 화살표를 제공한다. [실제 Note9 / Figma 비교 HTML](../docs/qa/mimikyu/2026-10-27/index.html), [구현·측정 보고서](../docs/qa/mimikyu/2026-10-27/REPORT.md), [설치 및 캡처 근거](../docs/qa/mimikyu/2026-10-27/native/manifest.json)가 최신 기록이다. 기존 웹 중심 비교는 이전 이력이다. Mimikyu 99% 조건은 미달이며 완료 판정을 주장하지 않는다.

## 실행

Node 22 LTS 이상에서 이 디렉터리를 기준으로 실행한다.

```powershell
npm ci
npm run export:web
npm run preview
```

로컬 미리보기는 <http://127.0.0.1:8780>이다. 웹 개발 서버는 `npm run web`이며, 기사 직접 링크는 `/issues/seat`, `/issues/music`, `/issues/city`다. 정적 배포 시 각 경로를 해당 `.html` 파일에 연결하고 오디오 HTTP Range 요청을 지원해야 한다. `tools/serve.cjs`가 로컬 예시다.

네이티브 개발은 Android SDK/JDK 또는 macOS/Xcode를 준비한 뒤 `npm run android` / `npm run ios`로 진행한다. Android 스크립트는 아래 Note 전용 연결을 사용한다. 백그라운드 재생 검증은 개발 빌드에서 수행한다. 현재 앱 식별자는 `com.briefly.preview`, 딥링크는 `briefly-preview://`다.

**현재 실기기 대상은 Note만 사용한다. S9+는 다른 앱 테스트 중이다.** 설치·실행 전 모델과 serial을 확인하고 모든 ADB 변경 명령에 Note의 `-s <serial>`을 지정한다. Note가 보이지 않으면 다른 기기를 대신 선택하지 않는다.

**현재 Note에는 개발 서버 없이 실행되는 release APK가 설치돼 있다.** 최신 설치는 위 Mimikyu 매니페스트를 따른다. 이전 성능 비교는 [PERFORMANCE-UIUX-20261027.md](PERFORMANCE-UIUX-20261027.md)에 보존한다. 당시 하단 탭 p99는 113→97ms, 플레이어는 44→53ms로 전체 성능 개선은 미확인이었으며 26회 제한에서 성능 반복을 종료했다. 이번 시안 캡처는 성능 재측정이 아니다. Android 동기 속성 갱신 플래그와 Android 전용 Gesture Handler Pressable을 유지한다. 소스 저장만으로 설치 APK가 변경되지는 않는다.

재생 아이콘 중앙 정렬 보정도 유지했다. 현재 설치 파일은 [VALIDATION](VALIDATION.md)의 첫 절을 따른다. 이슈/뉴닉 디자인은 사용자 요청으로 다른 세션에서 진행한다.

2026-10-27 앞선 하단 곡선 수정의 보관 APK는 `C:/BrieflyReleaseEvidence/briefly-nav-curve-release.apk`이며 상세 검증은 [VALIDATION](VALIDATION.md)의 내비게이션 절에 있다. 현재 설치 파일과 구분한다.

Windows에서 arm64 debug APK 빌드까지 확인했다. 빌드 명령과 결과, 실제 기기에서 아직 확인하지 않은 항목은 [검증 기록](VALIDATION.md)에 정리했다. debug APK는 Metro 개발 서버가 필요하다.

2026-10-26에는 Note9(SM-N960N, Android 10)에 설치해 읽기→구간 듣기, 미니 플레이어, 탐색, 백그라운드·화면 꺼짐 재생, 시스템 미디어 제어, 재실행 시 위치 복원까지 확인했다. 이후 다른 세션과의 간섭을 줄이기 위해 **Note Wi-Fi ADB 5038 / Metro 8781 / 정적 웹 8780**으로 분리했다. 공유 ADB 5037, PC 8081, S9+에는 변경하지 않는다.

### Note 전용 실행

`tools/note-device.cjs`는 설치·포트 전달·실행 전에 모델 `SM-N960N`과 하드웨어 serial `280858a469217ece`를 모두 확인한다. 자동 기기 선택이나 공유 서버로의 fallback은 없다. 전용 서버는 USB 검색과 mDNS 자동 연결을 제외한다.

```powershell
# 현재 로컬 .expo/note-device.json에도 저장되어 있다. IP 변경 시 갱신한다.
$env:BRIEFLY_NOTE_ENDPOINT = '<NOTE_WIFI_IPV4>:5556'
npm run device:note -- connect
npm run start:note
# 별도 터미널에서, APK를 빌드한 뒤:
npm run device:note -- install
npm run device:note -- open
npm run device:note -- status
```

`start`, `start:usb`는 `start:note`의 호환 별칭이다. `web`도 Metro 8781을 사용한다. 이미 서버가 있으면 재사용하고 다른 포트를 자동 선택하지 않는다. 각 실행의 환경변수만 설정하며 전역 ADB 설정을 변경하지 않는다. Note의 `tcp:8081`과 `tcp:8781`은 모두 PC 8781로 전달된다. 기기 내부 8081 전달은 다른 PC 서버나 S9+의 전달 규칙과 독립적이다.

Note 재부팅으로 Wi-Fi ADB가 꺼졌다면 USB로 연결한 **Note만** 다음 순서로 준비한다. 첫 두 출력이 위 모델·serial과 다르면 중단한다. `adb`는 Android SDK의 platform-tools 경로를 사용한다.

```powershell
adb -P 5037 -s 280858a469217ece shell getprop ro.product.model
adb -P 5037 -s 280858a469217ece shell getprop ro.serialno
adb -P 5037 -s 280858a469217ece shell ip -f inet addr show wlan0
adb -P 5037 -s 280858a469217ece tcpip 5556
# 확인한 Wi-Fi IP로 BRIEFLY_NOTE_ENDPOINT 설정 후 device:note -- connect
```

공유 서버 `kill-server`, 전체 adb/node/java 종료, 전체 reverse 삭제는 금지한다. Wi-Fi 연결에는 PC와 Note가 같은 연결 가능한 네트워크에 있어야 한다. 전용 서버에 장애가 생겨도 소유가 확인된 5038 프로세스만 복구 대상으로 삼는다.

이전 debug APK의 개발 메뉴 `Change Bundle Location`은 `127.0.0.1:8081`이다. ‘Unable to load script’나 Expo CLI 연결 경고가 나면 PC의 8781 서버와 **Note의** reverse 규칙부터 확인한다. 전달 규칙을 다시 설정한 뒤 앱을 재실행하면 된다. 전체 ADB 서버를 재시작할 필요는 없다.

## 구현한 흐름

**직접 조작 플레이어 통합:** 기존 ‘이 구간 듣기’·‘전체 듣기’·미니 플레이어에서 `/player`를 열면 같은 표지·제목이 이어지는 공통 시트가 펼쳐진다. 손잡이 드래그, 경계 저항, 속도를 반영한 정착과 재잡기, 뒤로가기/Escape, Reduce Motion을 적용했다. 접으면 읽던 스크롤·출처 펼침 상태가 유지되며 오디오 엔진은 계속 동작한다. 직접 `/player`로 진입했다면 접을 때 현재 이슈 읽기로 간다. 설정의 `/motion-preview`는 비교용으로 남아 있다. 구조와 검증은 [적용 문서 10절](../docs/design/briefly-motion-application-2026-10-26.md#10-기존-플레이어-통합--2026-10-26)을 따른다.

Reanimated 4.7.1로 화면 이동(180~280ms), 공통 버튼·카드의 눌림과 스프링 복원, 하단 메뉴 선택, 화면 모드 선택 테두리 이동, 미니 플레이어 펼침·접힘과 진행선, 구간 제목·대본 교체, 저장 반응, 출처 펼침을 구현했다. 오디오 엔진과 라우터를 모션 때문에 다시 만들지 않는다. OS의 애니메이션 줄이기 설정은 실행 중 변경도 반영하며, 정적 HTML은 JavaScript가 없어도 처음부터 본문을 표시한다. 공통 구현은 `src/ui/motion.tsx`다.

- 오늘 → 이슈 직접 링크 → 읽기 → 같은 이슈의 실측 오디오 구간 → 읽기로 복귀.
- 화면 이동에 유지되는 루트 오디오 엔진, 미니 플레이어, 재생/정지, 10초 이동, 탐색, 끝에서 다시 재생.
- 같은 회차·버전의 읽기 데이터와 음성 구간. 재생 위치가 다음 이슈로 넘어가면 제목과 대본도 변경된다.
- 기기 내 이슈 저장·글자 확대·라이트/다크/시스템 설정·재생 위치 복원. 새로 열 때 자동 재생하지 않는다.
- 샘플 3개 이슈 검색, 빈 결과, 출처 메모, 없는 페이지 처리.
- JavaScript 실행 전 HTML에도 기사 본문·제목·설명이 포함되는 정적 내보내기.

## 디자인과 데이터 기준

[확정 시스템 0.3](../docs/revision/briefly-system/DESIGN_SYSTEM.md)의 A 로고, 흑백 토큰, 한국어 글꼴 굵기, 원본 컬러 이미지와 한국어 024회 표지를 가져왔다. 화면은 React Native 컴포넌트로 구현했다. `assets/design/provenance.json`에 원본 경로와 이미지 해시가 있다. 기존 Figma 계약·검증 캡처는 수정하지 않는다.

375×812 고정 시안을 반응형으로 옮기는 **기술 검증 구현**이다. 기존 시안과 99% 픽셀 일치를 주장하지 않는다. 하단 탐색은 공통 위치로 통일했고, 대본은 스크롤 가능하게 구성해 재생 제어가 첫 화면에 보이도록 했다. 전체 UI의 원본 대조·재질 정밀 이식은 후속 단계다.

`src/data/edition.json`은 기존 시안의 한국어 편집 예시다. 실제 뉴스나 원문 기사 링크가 아니다. `tools/sync-design.cjs`는 확정 에셋·토큰과 이 fixture를 동기화하므로 fixture를 변경하기 전 생성 경계를 확인한다.

`assets/audio/edition-024.mp3`는 같은 제목·요약·본문을 **Microsoft Heami Desktop 로컬 음성**으로 읽은 검증용 오디오다. 외부 음성 API는 호출하지 않았다. 실측 길이는 **135.962585초**, 이슈 시작은 **0 / 51.184807 / 92.676281초**다. 디자인 원본의 312초·1:44 고정값과 구분한다. 표지 그림은 기존 확정 에셋이며, 화면의 재생 시간은 새 음성 실측값을 쓴다. 음성 품질·실제 뉴스 생산 파이프라인을 검증한 결과는 아니다.

`src/data/audio-manifest.json`은 연결할 회차/버전, PCM 프레임 수로 계산한 구간, 음성과 원고 해시를 보존한다. 재생 위치 저장 키에도 회차/버전이 포함된다. 다른 회차 오디오를 혼합하지 않는다.

## 검증

```powershell
npm run lint
npm run typecheck
npm test
npm run export:web
npm run test:web
npm run export:native
npx expo-doctor
```

브라우저 검사에는 Playwright Chromium이 필요하다. 없으면 `npx playwright install chromium`으로 준비한다. 결과와 캡처는 Git에서 제외한 `verification/`에 저장된다. Playwright가 로컬 정적 서버를 자동 실행하거나 8780의 기존 서버를 재사용한다.

이번 실행 결과와 해결한 문제, 남은 검증은 [VALIDATION.md](VALIDATION.md)에 정리했다.

검증 범위는 회차 버전·구간 불일치 거부, 음성과 원고 해시, HTML 직접 접근, 실제 재생 시간 증가, 화면 이동 중 재생 유지, 저장·설정 복원, 키보드 탐색, 완료 후 재생, 320/375/430/1280px × 라이트/다크의 화면 넘침이다. Android/iOS 번들 내보내기는 네이티브 실행 검증과 다르다.

## 에셋 재생성

일반 실행에는 저장된 에셋을 사용하며 재생성할 필요가 없다.

```powershell
npm run sync:design
python tools/build-fonts.py
# Windows, Microsoft Heami Desktop / Python / ffmpeg 필요
powershell.exe -NoProfile -ExecutionPolicy Bypass -File tools/build-sample-audio.ps1
```

FontTools로 원본 Pretendard 400/500/600, Noto Serif KR 500을 정적 인스턴스로 만들었다. 파생 내부 이름은 Briefly UI / Briefly Editorial이며 글리프 형태는 유지한다. 라이선스는 `assets/fonts/`에 동봉했다. 웹 폰트 전체 크기 최적화는 아직 수행하지 않았다.

## 다음 단계

1. Note9에서 남은 장시간 백그라운드·잠금 화면 버튼 터치·이어폰 해제·전화 중단을 검증하고, iOS에서도 동일한 재생 흐름을 확인한다. Note9의 기본 재생·탐색·화면 꺼짐·미디어 키·딥링크 재진입·위치 복원은 통과했다.
2. 원본 0.3과의 화면별 대조를 통해 네이티브 폰트, 곡선 툴바, 커버 블러, 터치·키보드 포커스를 보완한다.
3. Edition/Issue 읽기 계약을 실제 발행 데이터에 연결한다. 실제 뉴스·검증한 출처·오디오 구간이 같은 발행 버전을 가리켜야 한다.
4. 인증 복귀, 운영 데이터 오류/빈 상태, 실제 음성 엔진과 무인 배치를 검증한 뒤 전환 여부를 결정한다.

원격 DB 변경, 배포, 기존 Flutter 제거는 수행하지 않았다. Expo 전환 전체가 완료된 상태가 아니다.

기술 근거: [Expo 정적 렌더링](https://docs.expo.dev/router/web/static-rendering/), [Expo Audio와 백그라운드 설정](https://docs.expo.dev/versions/latest/sdk/audio/). 공급자 문서의 지원 표시와 실제 기기에서 검증한 결과를 구분한다.
