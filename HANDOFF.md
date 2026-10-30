# Briefly 작업 인계 — Note9 UI QA · 2026-10-31

> **현재 작업을 이어갈 때는 [2026-10-31 최신 HANDOFF](docs/handoff/2026-10-31-ui-qa.md)를 먼저 읽으세요.** 이번 사용자 요청으로 `D:/Github/Briefly/client/`의 React Native / Expo 앱 작업을 계속했습니다. 아래의 별도 저장소 이전 계획·옛 설치본·디자인 시스템 기록은 과거 이력이며 현재 설치본 정보가 아닙니다.

새 채팅을 시작할 때는 [복사용 시작 프롬프트](docs/handoff/2026-10-31-ui-qa.md#새-채팅용-시작-프롬프트)를 그대로 붙여 넣으면 됩니다.

- 브랜치: `codex/briefly-brand-mobile-revision`, 원격: `origin` (`kk53451/Briefly`). 다른 작업을 포함한 모든 커밋 가능한 변경을 목적별로 정리했습니다. 기존 이력·원본 캡처·승인 변경은 보존했습니다.
- [기존 비교 HTML](http://127.0.0.1:8780/qa/qa-compare/2026-10-27-221533/index.html#notification-preferences), [보고서](docs/qa/qa-compare/2026-10-27-221533/REPORT.md), [수정 재검 근거](docs/qa/qa-compare/2026-10-27-221533/updates/2026-10-31-findings-fixes/audit.json).
- 인기 그리드 CNN/BBC 두 열의 폭을 균등하게 맞췄습니다. 이후 다크30상태 전수 재검에서 발견한 **P2 1건·P3 9건을 수정**했습니다. 수정·공통 영향 **14상태를 Note9에서 재촬영**했고 나머지16상태는 이전 전수 재검 증거로 명시해 보존했습니다. 새 설치본30상태 전수 통과를 뜻하지 않습니다.
- 현재 APK: `C:/BrieflyReleaseEvidence/qa-findings-fixes-20261031/briefly-qa-findings-fixes-release.apk`. SHA256 `91eedf0630869a808d6fdb8b9480610c6865a7b1017674565ac520408cd3e73e`. 제품 소스 커밋 `6653b357c`, QA 증거 커밋 `c80a6a1c7`. 캡처 당시의 이전 커밋 표기는 촬영 이력으로 유지했습니다.
- lint·typecheck, 단위12건, 관련 웹 시나리오18건, 웹 export, arm64 release 빌드와 Note9 설치·시각 재검을 확인했습니다. iOS·실서비스 인증/푸시/댓글 게시·새 음원 재생·모션 품질·프레임 성능은 이번 검증 범위 밖입니다.
- Note9 **SM-N960N / serial `280858a469217ece`만** 사용합니다. 전용 ADB5038·Metro8781·웹8780, 연결 주소는 `client/.expo/note-device.json`에서 읽습니다. S9+·공유 ADB5037·다른 세션 프로세스는 변경하지 않습니다.
- 다음 작업은 기존 HTML을 보며 사용자 피드백을 받는 것입니다. 새 요청 없이 다른 화면을 일괄 수정하거나 전체 캡처를 반복하지 않습니다. 승인된 카드 크기·하단 화살표·복귀 모션·카테고리 이모지 제거·이미지 준비 후 전환·WebP·Android 안전 영역을 유지합니다.

---

# 과거 인계 보존 — 디자인 시스템 0.3

> **2026-10-29 원본 보존:** 기존 작업 브랜치의 미커밋 코드·UI·디자인 자료를 목적별 커밋으로 보존하는 Git 정리를 진행했습니다. 후속 마이그레이션 작업은 별도 저장소에서 이어갑니다. 현재 폴더의 환경 파일·가상환경·실험 원문·로컬 출력물은 유지하며 공개 커밋에서 제외합니다. [정리 기록](docs/maintenance/original-repository-cleanup-2026-10-29.md)과 [노트북 서버 계획](docs/plans/briefly-home-laptop-server-2026-10-28.md)을 기준으로 저장소 역할과 남은 구현을 구분하세요. 아래 내용은 기존 작업의 인계·검증 기록입니다.

> **2026-10-27 UIUX 성능 후속 · 최신 설치:** 재생 시간 Context/작은 컨트롤 구독을 분리하고 전체 화면 전환의 opacity·캐시 토글을 제거했다. Note release의 하단 네 탭 순환 p99 **113→97ms**, 플레이어 접기·펼치기 **44→53ms**로 전체 개선은 미확인이다. 워밍업·기능 확인까지 **26회 제한 소진, 추가 반복 중지**. 이슈/뉴닉 디자인은 사용자가 다른 세션에 맡겨 이번 UI 변경은 복원했다. 설치 APK는 `C:/BrieflyReleaseEvidence/briefly-ux-performance-20261027-release.apk`. [최신 수치·한계·검증](client/PERFORMANCE-UIUX-20261027.md)을 먼저 읽는다. 웹 8780·공유 ADB 5037·S9+는 유지했다.

> **2026-10-26 재생 아이콘 정렬 · 최신 설치:** 문자 기호를 `PlaybackIcon` SVG로 교체해 전체·미니·시안의 재생/일시정지를 중앙에 맞췄다. Note release의 네 상태를 캡처해 픽셀 중심과 버튼 동작을 확인했다. 현재 APK는 `C:/BrieflyReleaseEvidence/briefly-play-alignment-release.apk`. [검증 기록](client/VALIDATION.md) 첫 절 참고. 아래 p99는 아이콘 보정 직전 APK의 측정값이다.

> **2026-10-26 p99 후속 개선 · 최신:** Note release 두 배치 합산 탭 p99 **61 → 48ms**, 50ms 초과 49/2,203 → 16/2,137. 글자색의 매 프레임 Fabric 갱신과 큰 배경 합성을 줄이고 Android 동기 속성 갱신 + Android 전용 Gesture Handler Pressable을 적용했다. 중간 드래그의 가로 띠도 수정했다. 캐시는 시트가 보이는 동안 유지한다. 대본 페이드 제거·UI 비동기 묶기 실험은 제외했다. **16.7ms 목표는 미달**이다. [최종 구성·APK·측정 기록](client/PERFORMANCE-P99.md)을 우선한다. S9+·공유 ADB·기존 서버는 유지했다.

> **2026-10-26 Note 릴리스 성능 검증:** Note에는 현재 로컬 release APK가 설치돼 있어 PC Metro 없이 실행된다. 드래그 중 표지·제목/진행선 겹침을 수정하고 제목 transform·전환 중 텍스처 캐시를 적용했다. 느린 드래그 p90 26ms → 20~21ms, 탭 p90 30~36ms 잔여 지연. 60fps 보장으로 설명하지 않는다. 드래그 취소·재잡기·재생 유지도 검증했다. C: 전용 복사본에서 빌드했으며 원본 작업 폴더는 D: 그대로다. [측정·빌드·설치 기록](client/PERFORMANCE.md)을 먼저 읽는다. S9+·공유 ADB 5037은 유지했다.

> **2026-10-26 기존 플레이어 통합 완료:** `PlayerNavigator` + `PlayerFrame`을 루트에 배치해 미니/전체 플레이어를 하나의 지속되는 시트로 통합했다. 기존 읽기→듣기·`/player`·뒤로가기·현재 이슈 읽기에 적용됐고, 아래 시안 기록보다 이 상태를 우선한다. 읽기 화면의 스크롤/출처 상태와 오디오 엔진을 유지한다. 브라우저 21개·계약 7개, 최종 보정 후 핵심 6개, Note의 기본 전환·재생 유지·탐색을 검증했다. [적용 문서 10절](docs/design/briefly-motion-application-2026-10-26.md#10-기존-플레이어-통합--2026-10-26), [VALIDATION](client/VALIDATION.md)을 읽는다. iOS 실기기·release 성능 완료로 표현하지 않는다.

> **2026-10-26 직접 조작 시안:** 모션 연구·적용 문서를 검토해 설정 → **플레이어 모션 시안** (`/motion-preview`)을 추가했다. 같은 표지·제목의 확장/축소, 손잡이 드래그·경계 저항·재잡기, 기존 오디오 유지가 구현됐다. Gesture Handler는 SDK 58 권장 **~3.3.0** 직접 의존성으로 맞추고 Note APK를 재빌드했다. 기존 `/player`를 전역 전환 호스트로 통합한 상태는 아니다. [적용 제안 9절](docs/design/briefly-motion-application-2026-10-26.md#9-구현한-시안--2026-10-26)과 [검증 기록](client/VALIDATION.md)을 읽고 이어간다.

> **후속 작업 · 2026-10-25:** 사용자가 Expo로 모바일·웹 기술 검증을 선택해 `client/`에서 샘플 1회차의 읽기·실제 음성 구간 재생을 구현했다. [클라이언트 실행·범위·다음 작업](client/README.md)을 먼저 함께 읽는다. 아래는 이전 디자인 세션의 보존 기록이며 현행 디자인 0.3은 유지한다. 새 작업 위치는 `D:\Github\Briefly`다. 실제 Flutter/백엔드/DB 전환이나 배포는 수행하지 않았다.

> **실기기 지정 및 세션 격리:** Note9 `280858a469217ece`만 사용한다. S9+는 다른 세션에서 테스트 중이다. Note는 Wi-Fi ADB **5038**, Metro **8781**, 정적 웹 **8780**을 사용하며 `client/tools/note-device.cjs`가 모델·serial을 검증한다. 공유 ADB **5037** 재시작이나 전체 adb/node 종료는 금지한다. `npm run start:note`, `npm run device:note -- status|connect|install|open`을 사용한다. 연결 설정·재부팅 후 복구는 [클라이언트 README](client/README.md)를 따른다.

> **2026-10-26 의존성 점검:** SDK 58 호환 범위를 유지하고 Reanimated **4.7.1** / Worklets **0.13.0**을 직접 의존성으로 설치했다. 재빌드 APK를 격리된 Note 연결로 설치·실행했다. 주요 업그레이드 보류 사유, 검사 결과와 CLI 보안 감사 잔여 항목은 [VALIDATION](client/VALIDATION.md)을 따른다.

> **2026-10-26 모션 적용:** `client/src/ui/motion.tsx`에 공통 눌림·화면 진입·선택 이동·출처 펼침·미니 플레이어·진행선 모션을 구현했다. reduced motion 동적 반영, 오디오 유지와 정적 HTML 가시성을 검증했다. 웹 검사 14개와 Note의 핵심 조작을 통과했다. Note debug의 프레임 지연과 웹 번들 증가가 남아 있으므로 배포 빌드 성능 검증 완료로 설명하지 않는다. 상세는 위 VALIDATION의 모션 절을 따른다.

> **2026-10-26 확인:** 사용자 승인 후 Note9(SM-N960N, Android 10)에 APK 설치와 핵심 실기기 검증을 마쳤다. 읽기→구간 듣기, 미니 플레이어, 탐색, 백그라운드·화면 꺼짐, 미디어 키, 딥링크·위치 복원이 통과했다. 정지 중 구간 변경 시 시스템 제목·위치가 남던 문제도 수정했다. 남은 중단 시나리오와 iOS 범위는 [검증 기록](client/VALIDATION.md)을 따른다. 이전 설치 정책 거절은 현재 차단 요인이 아니다.

작성일: **2026-10-25, Asia/Seoul**. 이 문서는 다음 세션이 대화 전체를 다시 읽지 않고 현재 결정을 유지하며 작업을 이어가기 위한 인계 문서다.

**현재 결론: 확정 A 로고 + 가벼워진 한국어 타이포 + 흑백 UI + 원본 컬러 사진 + 한국어 024회 커버 + 같은 커버에서 이어지는 플레이어 배경.** 최신 구현은 `docs/revision/briefly-system/`이다. 원본 영문 재현은 `docs/revision/briefly-kit-exact/`에 따로 있다. 둘을 혼동하지 않는다.

## 1. 다음 세션이 먼저 알아야 할 상태

- 작업 위치: `C:\Users\PC\Documents\ChatGPT\Brifly` — 실제 폴더 철자는 **Brifly**, 브랜드와 GitHub 저장소 이름은 **Briefly**다.
- 작업 브랜치: `codex/briefly-brand-mobile-revision`.
- 원격: `origin`, `https://github.com/kk53451/Briefly.git`.
- 디자인 산출물 전체 저장 기준 커밋: **`9f070e14b4cbd88cdf6dcd60b240fcd199b273d6`** (`design: preserve Briefly 0.3 system and kit comparison history`). 로컬과 원격이 같은 커밋임을 확인했다.
- 위 커밋은 이전 미커밋 작업 전체, 탐색 기록, 원본 재현, 최종 시스템, 비교 이미지, 검증 결과를 포함한다. 1,323개 파일 변경이다.
- 이 인계 문서는 그 커밋 이후 문서 커밋으로 저장한다. 따라서 위 해시는 인계 문서 자체의 최신 HEAD를 뜻하지 않는다. 실제 HEAD는 `git log -1`로 확인한다.
- 인계 작성 시작 시 작업 트리는 깨끗했다. 로컬과 GitHub에는 **`master`와 위 작업 브랜치 두 개만** 있었다. `git fetch origin --prune`와 `git ls-remote --heads origin`으로 확인했다. 삭제할 불필요한 브랜치는 없었고 새 브랜치를 만들지 않았다.
- worktree는 이 저장소 한 개였다. 별도 관리 worktree나 연결된 PR은 없었다. 이번 보관 작업에서는 PR 생성·master 병합·배포를 하지 않았다.
- 사용자 마지막 디자인 요청인 **검색창 및 다른 화면의 버튼·카드 내부 텍스트 정렬 재비교와 수정은 완료**했다. 마지막 요청은 이 문서를 자세히 작성하고 푸시하는 것이다. 새로운 제품 구현 작업을 임의로 시작할 필요는 없다.

### 새 세션 시작 순서

1. `git status --short`, `git branch --show-current`, `git log -3 --oneline`으로 실제 상태를 확인한다. 이후 사용자가 만든 변경을 덮어쓰지 않는다.
2. 이 문서 → [현행 시스템 README](docs/revision/briefly-system/README.md) → [디자인 규칙](docs/revision/briefly-system/DESIGN_SYSTEM.md) → [토큰](docs/revision/briefly-system/tokens.json)을 읽는다.
3. 최근 화면 이슈를 다룬다면 [검색창 검토](docs/revision/briefly-system/SEARCH_REVIEW.md), [버튼·카드 정렬 검토](docs/revision/briefly-system/CONTENT_ALIGNMENT_REVIEW.md), [전체 검증](docs/revision/briefly-system/FINAL_REVIEW.md)을 읽는다.
4. 8774 서버가 살아 있는지 확인한 뒤 최신 화면을 연다. 이전 탭이 여러 개 있으므로 URL을 확인하고 기존 최신 탭을 재사용한다.
5. 원본과 비교해야 할 때만 `briefly-kit-exact`의 계약·PNG·보고서로 내려간다. 기존 데이터가 있으므로 Figma 파일을 새로 만들거나 키트를 다시 다운로드하는 것으로 시작하지 않는다.

## 2. 사용자 결정과 문서 우선순위

**사용자의 나중 지시가 기존 문서의 ‘확정 BI’ 기록보다 우선한다.** 현재 시스템의 `tokens.json`, `DESIGN_SYSTEM.md`, `ASSET_GUIDE.md`가 현행 기준이다. 상위 리비전 문서 안에는 당시의 결론을 보존한 여러 날짜의 배너가 함께 있다.

현재 결정:

1. 브랜드명 **Briefly**와 **짧은 회차 안에서 같은 이슈를 읽고 듣는 경험**을 유지한다.
2. 기존 Flutter 팔레트, 리비전 코발트 팔레트, Softpress 워드마크, 기존 앱 아이콘의 확정 상태는 폐기했다.
3. News & Podcast UI Kit를 실제 레이아웃·컴포넌트 형태·정보 위계·읽기와 재생 패턴의 기준으로 쓴다. 분위기만 참고해 새 스타일을 만드는 접근은 사용자가 거듭 거절했다.
4. 키트 변수에 블루가 있어도 브랜드 주색으로 자동 선택하지 않는다. **A 로고와 UI는 흑백**이다. 고정 포인트 컬러를 새로 추가하지 않는다.
5. **사진·일러스트·커버는 원래 색을 살린다.** 흑백 UI라는 이유로 모든 이미지를 grayscale 처리하지 않는다.
6. 로고 6개 시안 중 사용자가 **A안 ‘한 문장의 B’**를 선택했다. 이제 ‘미선택’ 또는 ‘재선택 필요’가 아니다. B–F는 보존 기록이다.
7. 한국어가 원본보다 지나치게 굵다는 피드백을 반영한 타이포가 현재 승인 기준이다. 원본 영문 weight를 한국어에 다시 그대로 복사하지 않는다.
8. 키트 영문 커버를 **Briefly 024회 한국어 커버**로 바꿨다. 같은 회차를 가리키는 커버와 플레이어 배경은 같은 이미지를 사용한다.
9. 원본 화면·글꼴·효과의 실제 비율을 측정해 맞춘 뒤 한국어로 적응한다. 과거 반복 정체 중단 조건을 이유로 남은 차이를 방치하지 말라는 지시가 있었다. 그렇다고 측정 결과를 과장하거나 기준을 몰래 바꾸면 안 된다.
10. 이전 탐색은 지우거나 덮어쓰지 않고 별도 폴더·history·before 캡처로 남긴다.

### 완료된 흐름을 시간 순서로 압축하면

초기 키트 기반 재설계 → 임의 색 사용에 대한 사용자 수정 → 키트 실제 화면 재검토 → Mimikyu 설치와 원본 계측 → 글꼴·블러·반사·곡선 효과 재현 → 한국어 화면과 새 로고 6안 → 하단 내비게이션 수정 → **A 확정** → 한국어 굵기 보정 → 전체 시스템 정리 → **흑백 UI/컬러 이미지 정책 확정** → 한국어 회차 커버 제작 → 0.3 문서·에셋 통합 → 검색창 크기·내부 정렬 수정 → 다른 버튼·카드 내부 정렬 수정 → GitHub 보관 → 이 인계 문서.

### 옛 문서를 읽을 때 주의

- `docs/revision/README.md`, `CURRENT_STATE.md`의 옛 0.1/0.2, 로고 미선택, 이전 팔레트 문구는 과거 기록이다. 상단 0.3 배너와 현행 시스템을 우선한다.
- `briefly-kit-exact/README.md`, `REPORT.md`, `PROVENANCE.md`에도 원본 재현 당시의 ‘로고 미확정’·이전 캡처 방식 설명이 남아 있다. 로고 결정은 이 문서와 현행 시스템, 최종 원본 측정 조건은 `REPORT.md`의 최신 측정 절을 따른다.
- 루트 README는 **기존 Python/Flutter 제품의 실행 설명**이다. 그곳의 8~10분 목표와 디자인 샘플의 5:12는 서로 다른 맥락이다.
- 상위 리비전 문서의 Expo/React Native, Cloud Run, 새 발행 데이터 모델 등은 기술 제안이다. 이번 디자인 작업으로 스택 교체나 배포가 승인·완료된 것이 아니다.

최초 요청의 배경 문서는 [리비전 README](docs/revision/README.md), [기존 코드 진단](docs/revision/CURRENT_STATE.md), [이전 v2 README](docs/revision/briefly-v2/README.md), [이전 v2 DESIGN](docs/revision/briefly-v2/DESIGN.md)다. 제품·기술 배경을 다시 볼 때 참고하되 그 안의 폐기된 BI를 현행으로 되살리지 않는다.

## 3. 범위와 현재 제품 구현의 경계

이번에 실제로 수정한 것은 `docs/revision/` 아래 **디자인 문서, SVG/PNG 에셋, 정적 HTML/CSS/JS 프로토타입, 비교·검증 도구**다.

- Flutter 앱 제품 코드, 백엔드 파이프라인, DB 스키마·데이터, Supabase 설정, 배포는 바꾸지 않았다.
- 기존 제품은 `backend/`의 Python 배치와 `flutter/` 앱이다. 디자인 프로토타입이 기존 제품에 자동 적용되는 구조가 아니다.
- 최신 시안은 **375×812 고정 비교 프레임**이다. 실제 320/430px 반응형 제품 구현은 아직 아니다. 문서의 작은 기기 대응 규칙은 후속 구현 지침이다.
- 재생은 **무음 타이머**다. 실제 오디오 파일, 백그라운드·잠금 화면 재생, 뉴스 발행 서비스가 연결되어 있지 않다.
- 기사·출처는 한국어 편집 예시다. 출처 시트의 항목을 실제 취재 원문이나 검증된 뉴스로 설명하지 않는다.
- 검색은 샘플 3개 이슈 안에서 동작한다. 저장·재생 위치는 브라우저 로컬 상태다. 서버 계정이나 DB 쓰기는 없다.
- 키트의 뉴스사·채널 구독을 제품 요구사항으로 옮기지 않았다. 로그인·결제·채널 구독을 임의 추가하지 않는다.

## 4. 기준 에셋과 출처

### 로컬 키트

`docs/design/assets/news-podcast-ui-kit/`

먼저 볼 파일: `index.html`, `manifest.json`, `metadata/variables.json`, `metadata/styles.json`, `metadata/components.json`, `screens/light/`, `screens/dark/`.

사용자가 제공한 에셋 규모는 라이트·다크 화면 **50장**, 컴포넌트 이미지 **283개**, 컴포넌트 세트 **42개**, 변수 **267개**, 텍스트 스타일 **95개**, 아이콘 **6,239개**다. 컴포넌트 PNG는 실행 가능한 위젯이 아니므로 구현은 별도로 했다.

Drive 원본 폴더: <https://drive.google.com/drive/folders/1bL06mdSPkwgIJyNDgY8Hv6wW1IirTjUA>. 이전 세션에서 원본 ZIP을 다시 다운로드했고 저장소 ZIP과 SHA-256이 일치했다는 사용자 확인이 있다. 이 인계 작업에서 다시 다운로드한 것은 아니다. 현재 작업에 필요한 자료는 로컬과 Git 브랜치에 있다. 이번 보관은 GitHub를 사용했으며 새 Drive 업로드는 하지 않았다.

### Figma와 불변 계약

- 원본: <https://www.figma.com/design/D0l6pgIQRqw9YkdiHLkplv/>
- 파일 키: `D0l6pgIQRqw9YkdiHLkplv`, 페이지: `379:15944`.
- 계약: [figma-data.json](docs/revision/briefly-kit-exact/designs/figma-data.json).
- 계약 SHA-256: `ad5b2d4a11ff8535b9f222cdfd3bdf4eb2cc9698f90472da2ec5b1a0bfade46f`. 2026-10-25 로컬에서 다시 확인했다.
- `designs/figma-rest-contract.json`은 Mimikyu 형식의 파생 계약, `data.js`는 브라우저용 데이터다.
- 원본 추출 계약과 키트 PNG를 한국어 수정에 맞춰 다시 쓰지 않는다. 한국어 적응은 `content.js`와 제품 보정 계층에서 한다.
- 이전 작업에서 Figma 원본 읽기·일부 벡터/아이콘 추출을 했으며 Figma 파일 신규 생성·수정은 하지 않았다.
- 앱은 실제 텍스트·HTML/CSS·SVG·이미지·커버 재질 계산으로 렌더링한다. 원본 전체 화면 PNG는 비교용이며 앱 배경으로 대체한 것이 아니다.

### 사용한 스킬

- `frontend-design`: `C:/Users/PC/.codex/skills/frontend-design/SKILL.md`.
- `logo-generator`: `C:/Users/PC/.codex/skills/logo-generator/SKILL.md`.
- `mimikyu`: `C:/Users/PC/.codex/skills/mimikyu/SKILL.md` — **이미 설치되어 있다**.
- Mimikyu 출처: <https://github.com/3x-haust/Mimikyu>, 설치 커밋 `93a68e80e92358add24a5aa285246a2ddd681d85`, 원본 스크립트 `C:/Users/PC/.mimikyu/scripts/`.
- 공식 skill-installer를 통해 설치했고 원격 install.sh를 실행한 것은 아니다. 세부 출처는 [PROVENANCE.md](docs/revision/briefly-kit-exact/PROVENANCE.md).
- 다음에 디자인 변경을 맡으면 해당 스킬을 읽고 적용한다. Figma 직접 읽기·쓰기에는 작업 종류에 맞는 Figma 스킬을 먼저 읽는다. 현재 로컬 자료로 할 수 있는 작업에 새 Figma 파일을 만들 필요는 없다.

## 5. 폴더 지도와 편집 기준

| 위치 | 의미 / 편집 원칙 |
|---|---|
| `docs/revision/briefly-system/` | **현행 0.3**. 다음 작업의 시작점 |
| `docs/revision/briefly-kit-exact/` | 영문 원본 재현·공유 렌더러·15프레임 측정. 공유 렌더러 변경은 한국어 화면에도 영향 |
| `docs/revision/briefly-kit-led/` | 이전 키트 기반 탐색. 보존 기록 |
| `docs/revision/briefly-kit-reset/` | 이전 재검토·중립색 탐색. `archive/plum-v01/` 포함, 현행 아님 |
| `docs/revision/briefly-v2/`, `bi-exploration/` | 폐기된 방향을 포함한 이전 BI 탐색. 현행 확정 근거로 쓰지 않음 |
| `docs/design/assets/news-podcast-ui-kit/` | 원본 화면·이미지·아이콘·메타데이터 |
| `flutter/assets/fonts/` | 프로토타입이 Pretendard를 참조하는 기존 폰트 위치. 파일 참조가 있다고 Flutter UI를 수정한 것은 아님 |

현행 폴더 내부:

| 파일/폴더 | 역할 |
|---|---|
| `README.md`, `DESIGN_SYSTEM.md` | 현재 사용법·디자인 결정 |
| `tokens.json` | 편집 가능한 의미 토큰, 한국어 weight 매핑, 컴포넌트 규칙, 선택 A, 회차 정보 |
| `tokens.css`, `tokens.js` | `tools/build-system.cjs` 생성물. 직접 따로 수정하지 않음 |
| `ASSET_GUIDE.md`, `assets-manifest.json` | 현재 제작용 에셋 14개·해시·출처·보존 기록 |
| `brand/` | 배포/사용용 A SVG, 흰색 파생 버전, 한국어 커버 별칭, manifest |
| `logos/`, `logo-data.js` | A–F SVG·탐색 설명. 선택 A의 원본도 여기 있으며 다른 안은 기록 |
| `covers/edition-024/` | 한국어 커버 SVG·PNG·출처 manifest |
| `content.js` | 원본 데이터의 한국어 문구·글꼴·회차·이미지 적응, `ISSUES` 샘플 |
| `app.html` | 실제 단일 화면 진입점 |
| `system.css` | 제품 공통 스타일·읽기·버튼·검색·시트·정렬 |
| `navigation.js` | 오늘/이슈/듣기/설정 공통 내비게이션 |
| `refinements.js` | 표면별 로고, 회차 재생, 테마 표시, 검색창, 카드·버튼 내부 정렬 |
| `interactions.js` | 읽기↔듣기, 저장, 출처/대본/회차 시트, 검색, 글자 확대, 무음 타이머 |
| `COMPONENT_MAP.md`, `SCREEN_PLAN.md` | 원본과 Briefly 의미의 대응·제품 흐름 |
| `SCREEN_AUDIT.md`, `FINAL_REVIEW.md` | 화면별 검토·검증 범위·제약 |
| `TYPOGRAPHY_REVIEW.md`, `SEARCH_REVIEW.md`, `CONTENT_ALIGNMENT_REVIEW.md` | 사용자 피드백별 수정 이유와 수치 |
| `tools/` | 생성·검증 도구. 상당수가 이 PC의 런타임 경로를 사용 |
| `verification/` | JSON 검증 결과. 각 파일의 실행 시점·범위를 구분 |
| `previews/` | 최신 화면과 비교 보드, 이전 캡처 |
| `history/system-0.2-before-finalization/` | 0.3 통합 직전 문서·에셋 사본 |
| `.gitattributes` | 해시 대상 에셋의 바이트를 Git 줄바꿈 변환에서 보호 |

`app.html`의 스크립트 순서는 **exact data → logo-data → tokens → content → exact renderer → navigation → refinements → interactions**다. 원본 데이터 적응 전에 렌더러를 실행하도록 바꾸면 안 된다.

기존 before 자료: `previews/typography-before/`, `screen-audit-before/`, `search-before/`, `content-alignment-before/`. 재검증 시 이 폴더를 새 결과로 덮어써 ‘수정 전’ 증거를 잃지 않는다.

## 6. 확정 BI와 에셋 사용

### A 로고

- 이름: **한 문장의 B**. Playfair Display **700** 윤곽선을 사용한 B 심벌과 Briefly 워드마크다.
- 사용자 선택일: 2026-10-25. 현재 `tokens.json.logo.selected`는 `a`다.
- 제작용: `brand/briefly-symbol.svg`, `briefly-wordmark.svg`, `briefly-lockup.svg`, `briefly-app-icon.svg`.
- 흰색: `briefly-symbol-white.svg`, `briefly-wordmark-white.svg`, `briefly-lockup-white.svg`.
- A는 검정/흰색만 사용한다. 커버의 색을 로고에 입히지 않는다. 원본 경로·자간·비율을 바꾸거나 작은 크기라는 이유로 임의 획 보강을 하지 않는다.
- 작은 발행자 심벌은 16/20/24px, 읽기 헤더 워드마크 영역은 97×28px. 앱 아이콘은 100×100 viewBox와 내부 여백을 유지한다.
- 설정·저장·재생은 기능 아이콘을 쓴다. 설정 아이콘을 B 로고나 프로필 이미지로 대체하지 않는다.
- 로고 비교에서 B–F를 미리 보는 동작은 확정 로고 변경이 아니다. `tools/build-logos.py`를 무심코 재실행해 A 원본을 바꾸지 않는다.

### 한국어 024회 커버

| 항목 | 현재 값 |
|---|---|
| 회차/날짜 | 024회 / 2026-10-24 |
| 제목 | 오늘을 다시 읽다 |
| 주제 | 여행 · 음악 · 도시 |
| 길이 | 5분 12초 / 312초 |
| 크기 | SVG/PNG 1024×1024 |
| 위쪽 바탕 | `#17363D` — 회차 아트의 색, UI 브랜드 토큰 아님 |
| 로고 | 기존 A 워드마크 경로를 그대로 흰색으로 사용 |
| 제목/메타 | Noto Serif KR Variable 500 / Pretendard Variable 400, 윤곽선화 |
| 아래 일러스트 | 키트 `illustrations/people.png`, 원래 색 유지 |

원본은 `covers/edition-024/cover.svg`, 런타임은 같은 픽셀의 `cover.png`. 글자 윤곽과 이미지가 SVG에 내장되어 있다. 편집 가능한 문구·배치의 생성 소스는 `tools/build-edition-cover.py`다.

- `brand/briefly-cover.svg`는 현행 한국어 SVG와 동일한 별칭이다.
- `logos/a-cover.svg`는 **이전 단색 표지**다. 지우지는 않지만 제품에서 사용하지 않는다.
- 상세 180px, 플레이어 72px, 미니 44px, 헤더 16px의 커버는 같은 PNG를 쓴다.
- 이슈를 바꾸면 이슈 제목·대본·구간이 바뀌고 같은 회차 표지는 유지된다. 미니의 반복 커버는 레이아웃용 같은 회차 표본이다.
- 사진은 이슈별 원본 색을 유지한다. 모든 화면에 회차 커버를 억지로 끼워 넣지 않는다.
- 커버 날짜를 오늘 날짜로 자동 교체하지 않는다. 샘플 회차의 고정 날짜다.

## 7. 팔레트·타이포·재질 수치

### 색

| 의미 | Light | Dark |
|---|---|---|
| canvas | `#F5F5F5` | `#171717` |
| surface | `#FFFFFF` | `#262626` |
| 본문 | `#000000` | `#FFFFFF` |
| 보조 문장 | `#595959` | `#BFBFBF` |
| 경계 | `#D9D9D9` | `#434343` |
| 주요 행동 | 검정 면 / 흰 문장 | 흰 면 / 검정 문장 |
| 비활성 문장 | `#8C8C8C` | `#595959` |
| 하단 툴바 | 검정 면 / 흰 아이콘 | 검정 면 / 흰 아이콘 |

성공·저장·오류는 아이콘과 구체적인 문장, ARIA 상태로 전달하며 새로운 상태 포인트 컬러를 넣지 않는다. 표준 토큰 대비 값은 `verification/contrast.json`에 있다. 이 값이 모든 사진·커버 배경의 대비를 보증하지는 않는다.

### 글꼴

| 역할 | 한글 | 크기/행간/굵기 |
|---|---|---|
| 메타 | Pretendard | 12/16/400 |
| 보조 문장 | Pretendard | 14/20/400 |
| 본문 | Pretendard | 16/24/400 |
| 카드 제목 | Pretendard | 16/24/500 |
| 버튼 | Pretendard | 16/24/400 |
| 검색 결과 | Pretendard | 16/24/500 |
| 플레이어 제목·대본 | Pretendard | 18/28/600 |
| 섹션 | Pretendard | 20/32/600 |
| 읽기 큰 제목 | Noto Serif KR Variable | 24/32/500 |

- 원본 영문은 Plus Jakarta Sans, Playfair Display, Aa 표시는 Slabo 13px다.
- 한국어 UI 매핑은 **400→400, 500→400, 600→500, 700→600**. 원본 명조 600→한국어 명조 500.
- CSS `font-weight`와 `font-variation-settings`의 `wght`를 함께 맞춘다. 합성 굵기는 사용하지 않는다.
- 명조 파일은 `briefly-system/assets/fonts/NotoSerifKR-Variable.ttf`, CSS family 이름은 `Briefly Serif KR`. 이전 `flutter/assets/fonts/NotoSerifKR-Bold.otf`로 돌리지 않는다.
- Pretendard는 `flutter/assets/fonts/PretendardVariable.ttf`를 `/fonts/` 경로로 읽는다.
- A 로고의 700은 한국어 제목 500과 다른 역할이다. 타이포 굵기 보정을 이유로 로고를 얇게 바꾸지 않는다.
- SF Pro Text Semibold는 원본 비교의 기기 상태 표시줄에만 사용한다. 브랜드 글꼴이 아니다. 출처 기록은 exact/PROVENANCE.md의 후속 절을 본다.
- 글꼴 로딩이 끝나기 전에 찍힌 대체 글꼴 화면을 승인하지 않는다.

### 간격·곡률·아이콘·플레이어

- 4px 단위, 4/8/12/16/24/32px 간격. 화면 여백 16px, 기사 여백 24px.
- 카드·대본 radius16, 작은 커버 radius4, pill의 일반 토큰 888. **검색창의 실제 원본 곡률은24px**로 별도 보존한다.
- 기기 시안 외곽 radius40은 프레젠테이션 값이다. 실제 브라우저 전체를 둥글게 만들라는 뜻이 아니다.
- 원본 Solar 선형 아이콘과 광학 크기를 유지한다. SVG 내장 opacity를 부모에서 다시 곱하지 않는다. 기능의 터치 영역은 최소44px를 확보한다.
- 플레이어 재질: **같은 커버 이미지 → Figma blur100에 대응하는 CSS 반경50 → 검정20% 오버레이**.
- 유리 대본: 343×385, 흰색10%, radius16, 1.5px 그라데이션 테두리. alpha `0.2 → 0.0001 → 0.0001 → 0.05`; 위치·행렬은 원본 계약을 유지한다.
- 반사 경계를 포함한 블러 계산을 공유 렌더러에서 처리한다. 임의 단색 배경이나 미리 캡처한 전체 플레이어 이미지로 대체하지 않는다.
- 하단: 52px 곡선 cap + 56px toolbar + 34px 안전 영역. 재생64px, 타임라인4px, 손잡이12px.
- 원본에는 시간에 따른 액체 굴절 셰이더가 없다. 사용자가 언급한 리퀴드 인상은 반투명·블러·그라데이션 stroke·곡선 cap을 재현한 것이다. 새 장식 애니메이션을 임의 추가하지 않는다.
- 미래 대본 흰색20%는 원본 시각 상태다. 전체 대본 시트와 같은 이슈 읽기에서 불투명 문장으로 내용을 제공한다. 커버 변경 시 대비는 다시 검토한다.
- 시트는 사용자 행동에 180ms 반응하고 reduced motion을 존중한다.

## 8. 화면 대응과 제품 흐름

| 경로 | 의미 | 원본 Light | 원본 Dark |
|---|---|---|---|
| `home` | 오늘의 회차 | 8201:25542 | 8201:26057 |
| `feed` | 이슈 피드 | 8203:6419 | 8201:27041 |
| `read` | 같은 이슈 읽기 | 8201:27868 | 8201:25514 |
| `edition` | 회차 상세 | 8201:29335 | 8201:29605 |
| `player` | 해당 구간 듣기 | 8201:28985 | 8201:28848 |
| `mini` | 미니 플레이어 | 8201:28587 | 8201:28928 |
| `search` | 회차·이슈 검색 | 원본 없음, 별도 적응 | 8201:27736 |
| `settings` | 설정·보관함 | 8201:29925 | 8201:29502 |

원본 15프레임과 한국어 16화면의 개수가 다른 이유는 검색 라이트를 추가 적응했기 때문이다.

키트 의미 대응: 발행자/언론사→Briefly, 프로그램→회차, 에피소드→이슈 구간, 댓글→출처, 날씨→회차 길이. 오늘 회차 → 이슈 읽기 → 같은 구간 듣기 → 출처 → 저장을 우선한다.

샘플 `ISSUES`:

| index/id | 짧은 제목 | 구간 |
|---|---|---|
| 0 / `seat` | 자리 하나를 바꾸는 일 | 0–104초, 0:00부터 |
| 1 / `music` | 음악이 공간의 분위기가 될 때 | 104–213초, 1:44부터 |
| 2 / `city` | 도시의 빈 공간을 다시 읽기 | 213–312초, 3:33부터 |

읽기 본문은 스크롤하고 글자 크기16/19/22를 제공한다. 기본 본문 폭327px, 플레이어 대본 폭311px. 저장, 출처, 전체 대본, 구간 목록, 10초 이동, seek, 테마 선택의 프로토타입 동작이 있다.

로컬 상태 키는 `briefly-system-saved`, `briefly-system-time`(localStorage), `briefly-system-playing`(sessionStorage)다. 화면이 과거 저장 상태나 재생 위치를 보여줄 수 있다. 재현 검증은 새 브라우저 context를 사용하는 기존 검증 도구로 하고 사용자의 저장 상태를 무작정 지우지 않는다.

## 9. 최근 수정 — 다시 되돌리면 안 되는 부분

### 하단 내비게이션

- `navigation.js`의 공통 컴포넌트다. 오늘·이슈·듣기·설정 네 목적지.
- x=8+90n, 각89×44, 간격1px, 아이콘24. 라벨은 한국어12/16/400으로 중앙 정렬.
- 선택100%, 비선택50%, `aria-current="page"`. 검색은 오늘, 미니는 듣기 소속이다.
- 기본 y734, 원본 다크 미니는 y668. 테마별 원본 미니 위치 차이는 비교를 위해 남긴 것이다.
- 읽기와 전체 플레이어의 행동 툴바는 이 4개 목적지 내비게이션과 별도다.

### 검색창

- 원본 외곽 x16/y48, height44, radius24. home width263, search width343, dark mini width303.
- 아이콘20 + gap8 + 한국어16/24/400 문구를 **실제 폭으로 한 묶음 중앙 정렬**한다. placeholder opacity0.5.
- 빈 입력·비포커스는 중앙. 포커스 또는 값이 있으면 왼쪽 inset16. 다시 비고 blur하면 중앙 복귀.
- 예전 고정143px 문구 폭, −42px 글자 이동, 임의 아이콘 x64 보정을 제거했다.
- 빈 native search input의 장식·취소 영역으로 마지막 글자가 잘리지 않게 처리했다. 값이 있을 때의 취소 영역은 유지한다.
- 중복 투명 검색 hit 버튼은 제거했다. 원본 pill 표면은 유지한다.
- 검색 라이트 표면은 홈 라이트에서 적응했다. 별도 원본 라이트 Figma 화면이 있는 것처럼 말하지 않는다.

### 카드·버튼 내부 정렬

- `refinements.js`의 `alignLocalizedContent()`에서 처리한다. `.card-copy-stack`은 제목/설명이 **둘 다 있는** `Frame 787`/`Frame 4699`에만 적용한다.
- 원본 외곽 상자는 유지하고 번역된 제목의 실제 줄 수에 따라 설명을 바로 아래에 쌓는다. gap은 원본4px 또는0px.
- 단일 제목만 있는 작은 카드는 원본의 세로 중앙 정렬을 유지한다. 모든 텍스트를 일괄 위 정렬하지 않는다.
- 날짜·시간 메타는 원본 텍스트 영역의 오른쪽 끝에 맞춘다.
- 구간 시간 pill: **77×28 면, 아이콘16 + gap6 + 실제 문구** 묶음을 중앙에 둔다.
- 출처: 아이콘20 + gap8 + ‘출처 2’를 오른쪽 끝에 둔다. 원본117px 영문 그룹의 빈 폭에 문구가 남지 않게 했다.
- 플레이어 회차 헤더: 작은 커버16 + gap8 + 실제 한국어 제목 묶음을 중앙에 둔다.
- 플레이어 이슈 제목: 원본 y124에서 시작하며 메타와4px 간격. 두 줄 상자 중앙에 한 줄 제목을 내려놓지 않는다.
- `.product-button`: line24 + 상하 padding11 + border2 = 실제48px. 예전 padding12로50px가 되던 부분을 수정했다.
- 원래 맞았던 피드 읽기319×44, 회차 전체 듣기295×48, 설정 라벨x64·line24는 유지했다.
- 내부 그룹을 대체할 때 원본 자식은 숨기고 `data-replaced-by`로 구분한다. 그래서 원본 유지 상자 검사의 개수는 과거825→검색 수정815→현재799가 됐다. 개수 감소를 측정 실패로 오해하지 않는다. 새 조합은 별도 검사한다.

## 10. 실행 환경과 화면 열기

### 확인된 로컬 런타임

- OS/shell: Windows / PowerShell.
- Node: `C:/Users/PC/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node.exe`, 확인 버전 **v24.19.0**.
- Python: `C:/Users/PC/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe`, 확인 버전 **3.12.14**.
- Node 모듈: `C:/Users/PC/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/` — Playwright와 sharp 사용.
- FontTools: `%TEMP%/briefly-brand-fonttools`에 있으며 인계 작성 시 확인했다. 임시 디렉터리이므로 다음 세션에도 있다고 가정하지 말고 확인한다.
- Python 이미지 계측은 Pillow/NumPy를 사용한다. Mimikyu 원본 도구는 저장소 밖의 `.mimikyu/scripts/`에 있으므로 새 PC에서는 별도 준비가 필요하다.
- 서버 자체는 Node 기본 모듈만 사용한다. 화면을 보기 위해 npm install이나 커버 재생성을 먼저 할 필요는 없다. 생성된 에셋이 이미 Git에 있다.
- 검증/생성 스크립트 상당수에 이 PC의 절대 의존성 경로가 있다. 다른 PC에서 바로 재현 가능하다고 과장하지 않는다. 경로 이식은 별도 작업이다.

### 서버

인계 작성 시 **8774(현행)**와 **8773(원본 대조)**가 127.0.0.1에 listen 중이었다. 프로세스 수명은 보장하지 않으므로 다음 세션에서 재확인한다. 8771/8772는 옛 탐색 주소이며 현재 기준으로 사용하지 않는다.

```powershell
Set-Location 'C:\Users\PC\Documents\ChatGPT\Brifly'
$brieflyNode = 'C:/Users/PC/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node.exe'
$brieflyPython = 'C:/Users/PC/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe'
Get-NetTCPConnection -State Listen -LocalPort 8773,8774 -ErrorAction SilentlyContinue

# 8774가 비어 있을 때 별도 터미널에서 실행. 이미 실행 중이면 중복 기동하지 않는다.
& $brieflyNode docs/revision/briefly-system/serve.cjs 8774

# 원본 대조가 필요하고 8773이 비어 있을 때 별도 터미널에서 실행.
& $brieflyNode docs/revision/briefly-kit-exact/serve.cjs 8773
```

위 서버 명령은 foreground이므로 한 터미널에서 연속 실행하는 배치가 아니다. 백그라운드 실행에 `Start-Process`를 쓴다면 `-WindowStyle Hidden`을 지정하고 작업 디렉터리를 저장소로 맞춘다. 서버는 loopback으로만 열어 둔다.

현행 서버는 `/exact/`를 `briefly-kit-exact/`, `/kit/`를 로컬 UI 키트, `/fonts/`를 Flutter 폰트 디렉터리로 매핑한다. `file://`로 app.html만 열면 이 루트 경로가 동작하지 않는다. 캐시 헤더는 no-cache다.

### 주요 URL

| 목적 | URL |
|---|---|
| 최신 디자인 시스템·전체 화면 | <http://127.0.0.1:8774/> / `#screens` |
| A와 로고 탐색 기록 | <http://127.0.0.1:8774/#identity> |
| 단일 앱 예시 | <http://127.0.0.1:8774/app.html?screen=home&theme=light> |
| 전체 플레이어 | <http://127.0.0.1:8774/app.html?screen=player&theme=dark&issue=1> |
| 키트/현재/이전 전체 비교 | <http://127.0.0.1:8774/comparison.html> |
| 검색창 비교 | <http://127.0.0.1:8774/search-review.html> |
| 버튼·카드 정렬 비교 | <http://127.0.0.1:8774/content-alignment-review.html> |
| 타이포 비교 | <http://127.0.0.1:8774/typography.html> |
| 팔레트·BI | <http://127.0.0.1:8774/bi-review.html> |
| 한국어 커버·실제 플레이어 적용 | <http://127.0.0.1:8774/cover-review.html> |
| 공통 컴포넌트 | <http://127.0.0.1:8774/components.html> |
| 통합 검증 화면 | <http://127.0.0.1:8774/final-review.html> |
| 원본 영문 1:1 비교·겹침 | <http://127.0.0.1:8773/> |

`app.html`의 screen은 위 8개, theme은 light/dark, issue는0/1/2다. 로고를 따로 지정하지 않으면 A가 기본이다. 비교를 위한 `logo=b` 등은 확정 상태를 바꾸지 않는다.

## 11. 재생성과 검증 방법

### 생성 순서

토큰만 바꾸었다면:

```powershell
& $brieflyNode docs/revision/briefly-system/tools/build-system.cjs
```

커버 문구·배치를 바꾸었다면:

```powershell
$env:PYTHONPATH = Join-Path $env:TEMP 'briefly-brand-fonttools'
$env:PYTHONIOENCODING = 'utf-8'
& $brieflyPython docs/revision/briefly-system/tools/build-edition-cover.py
& $brieflyNode docs/revision/briefly-system/tools/export-edition-cover.cjs
& $brieflyNode docs/revision/briefly-system/tools/build-system.cjs
```

- 각 단계 성공을 확인하고 다음 단계로 진행한다. 생성 CSS/JS·PNG·brand 사본을 독립 편집하지 않는다.
- 커버 생성기는 기존 `brand/briefly-wordmark-white.svg`와 두 폰트를 입력으로 쓴다. 이미 저장된 A 에셋을 먼저 지우지 않는다.
- **새 회차 데이터가 완전히 자동화된 상태는 아니다.** 커버 생성기의 024회 문구, `content.js`의 여러 날짜·메타 치환, `interactions.js`의312초, 일부 카드의1:44 등이 샘플 값으로 남아 있다. `tokens.json.edition`만 바꾸면 모든 문구·시간·그림이 자동 동기화된다고 가정하지 않는다. 실제 새 회차 구현 시 이 지점을 데이터 기반으로 정리해야 한다.
- `ISSUES` 실제 구간 길이는104/109/99초지만 일부 원본 카드의 길이 문자열은1:44로 고정 치환되어 있다. 이는 현재 샘플 어댑터의 한계이며 이번 인계 작성에서는 화면을 추가 변경하지 않았다.

### 한국어 시스템 검증

8774 서버가 켜진 상태에서 실행한다. 아래 명령은 저장소 루트 기준이며 기존 결과 JSON/최신 PNG를 갱신한다. 문서만 수정했을 때 모두 반복 실행할 필요는 없다.

```powershell
# 전체16화면 캡처. 특정 화면만 확인할 때 check.cjs 뒤에 home, edition 등을 전달 가능.
& $brieflyNode docs/revision/briefly-system/tools/check.cjs
& $brieflyNode docs/revision/briefly-system/tools/check-system.cjs
& $brieflyNode docs/revision/briefly-system/tools/check-typography.cjs
& $brieflyNode docs/revision/briefly-system/tools/check-navigation.cjs
& $brieflyNode docs/revision/briefly-system/tools/check-search.cjs
& $brieflyNode docs/revision/briefly-system/tools/check-content-alignment.cjs
& $brieflyNode docs/revision/briefly-system/tools/check-flow.cjs
& $brieflyNode docs/revision/briefly-system/tools/check-pages.cjs
& $brieflyNode docs/revision/briefly-system/tools/check-final.cjs
```

- `check.cjs`를 먼저 실행해야 비교 보드·전체 contact sheet가 최신 화면 PNG를 사용한다.
- `check-search.cjs`와 `check-content-alignment.cjs`는 보존된 before 캡처와 원본 PNG를 함께 읽어 비교 보드를 만든다.
- `check-final.cjs`는 에셋 해시·A 경로·SVG/PNG·커버 바인딩을 검사하고 `previews/system-03-all-screens.png`를 다시 만든다.
- 스크린샷은 `body[data-product-ready="true"]`를 기다린다. 폰트·이미지 decode 후 **requestAnimationFrame 두 번**을 기다리는 현재 처리를 한 번으로 되돌리지 않는다. 이전에는 내비게이션이 그려지기 전 캡처될 수 있었다.
- 통과한 자동 측정만 보지 말고 변경 영역을 실제 브라우저 이미지로 확인한다. 내장 브라우저 조작은 해당 세션의 도구 지침을 따르고 탭 ID가 유지된다고 가정하지 않는다.

### 저장된 최신 한국어 검증 결과

| 검사 | 저장 결과 / 범위 |
|---|---|
| `screens.json` | 8경로×2테마=16화면, 로드·콘솔 오류 없음 |
| `system-audit.json` | 원본 유지 비텍스트799개 상자, 최대 차이 약0.01554px, 터치·선택·로고 검사 통과 |
| `typography.json` | 한국어233구간의 weight/가변축·실제 글꼴·넘침 검사 통과 |
| `navigation.json` | 12상태,89×44 슬롯·중앙·선택·마우스/키보드 이동 통과 |
| `search-alignment.json` | 5상태의 외곽·아이콘·문구·입력 동작 통과, 가로 중심 차이0.0078125px |
| `content-alignment.json` | 16화면: 스택14, 아이콘/문구16, 오른쪽 메타16, 플레이어 제목2, 피드 버튼4, 설정 라벨10, 주요 버튼4. 정렬 허용오차0.03px 이내 |
| `flows.json` | 같은 이슈 읽기/듣기·출처·저장·검색·확대·seek·테마 통과 |
| `pages.json` | 갤러리·컴포넌트·비교 페이지 상태 전환/재질 프리뷰 검사 통과 |
| `final-consistency.json` | 현행14에셋 SHA-256, A 윤곽 유지, 커버 SVG/PNG 픽셀 동일,16화면 및3이슈×2테마 연결 통과 |

검색창 원본이 있는4상태에서 표면만 비교한 결과는 RGB 채널 오차8 이하 기준100%다. **아이콘·문구 영역을 제외한 표면 비교**이므로 전체 검색창 또는 한국어 화면100% 일치로 표현하지 않는다.

최신 확인용 이미지: `previews/system-03-all-screens.png`, `search-alignment-comparison.png`, `content-alignment-comparison.png`, `content-alignment-review.jpg`.

### 별도의 원본 영문 측정

상세 기준은 [REPORT.md](docs/revision/briefly-kit-exact/REPORT.md). **한국어 화면 검증과 별개**다.

- 15프레임 전체99.6365–99.8870%, 3×3영역 중 최저99.1085%. 모든 프레임·영역이 반올림 전99% 이상.
- CSS viewport375×812, DPR4 물리PNG1500×3248, Pillow BOX로 한 번375×812 정규화.
- Mimikyu compare.py의 RGB 최대 채널 차이30 이하. 텍스트·사진·경계를 제외하지 않았다.
- 1,253개 상자·285개 텍스트, 최대 상자 오차0.015537px. 보고서에 명시한 PNG 보정 계약을 적용한 로컬 구조 검사에서 미해결0.
- raw Figma와 PNG가 다른 글리프 오프셋·21 min 스타일 등이 있고 `referenceStyleCorrections`에 남아 있다. ‘아무 보정 없이 raw 계약과 완전히 동일’이라고 설명하지 않는다.
- Mimikyu 원본 verifier의 alpha·자동 줄바꿈·긴 본문 제외 문제를 보완한 **로컬 `verify-structure.cjs`**다. 원본 verifier 자체의 무수정 통과라고 설명하지 않는다.
- 옛 DPR1/JPEG 미통과 기록은 `REPORT-dpr1-history.md`, 옛 measurements/diffs에 보존했다. 최신 수치와 섞지 않는다.

원본 재현이 필요한 경우 8773을 실행하고:

```powershell
& $brieflyNode docs/revision/briefly-kit-exact/tools/capture-hidpi.cjs
& $brieflyPython docs/revision/briefly-kit-exact/tools/measure-hidpi.py
& $brieflyNode docs/revision/briefly-kit-exact/tools/verify-structure.cjs
```

## 12. Git 보관과 다음 커밋 주의점

- 사용자는 작업 내용을 Drive 또는 브랜치에 보관하고 불필요한 브랜치를 정리해 달라고 했다. **기존 작업 브랜치에 모두 커밋·푸시**하는 것으로 처리했다.
- 삭제할 브랜치가 없다는 점을 사용자에게 알렸다. 단순히 이름이 오래되었다는 이유로 master나 작업 브랜치를 삭제하지 않는다.
- `master`는 당시 `2e545b288c926ee649d19fd9c7b0b8b459562cf9`. 디자인 보관을 위해 master를 합치거나 이동하지 않았다.
- 최초 커밋 시 이 PC의 Git author 설정이 없어 실패했다. 기존 커밋의 작성자와 인증된 GitHub 사용자를 확인한 뒤 **해당 커밋 명령에만 `-c user.name=... -c user.email=...`**을 넣었다. 전역 Git 설정을 바꾸지 않았다. 다음 커밋에서도 필요하면 기존 author/인증 계정을 확인해 명령 한정으로 사용한다.
- `briefly-system/.gitattributes`의 `brand/**`, `covers/**`, `logos/*.svg`, `tokens.json/css/js`에 `-text`가 있다. 최초 stage에서 커버 manifest와 tokens.json의 CRLF→LF 변환으로 해시가 달라지는 것을 발견해 추가했다.
- 이후 **staged blob 기준 현행14개 SHA-256과 A 원본 동일성**을 확인했다. 이 규칙을 제거하거나 자동 줄바꿈 정리를 적용하면 `assets-manifest.json` 검증이 깨질 수 있다.
- 이전 탐색·실험 캡처도 기록으로 커밋했다. ‘파일이 많다’는 이유만으로 삭제·과거 커밋 재작성하지 않는다.
- 보관 커밋은 master 병합이 아니며 배포도 아니다. 이후 push 권한은 해당 세션의 사용자 요청과 변경 범위에 맞춰 판단한다.

## 13. 남은 제약과 다음 작업 선택

현재 요청된 디자인 시스템·로고·커버·정렬 작업과 GitHub 보관은 완료 상태다. 아래는 실패로 숨겨 둔 작업이 아니라 **프로토타입과 실제 제품 사이에 남은 범위**다.

- 실제 responsive 앱/웹 구현과 기존 Flutter에의 적용 또는 새 스택 채택.
- 실제 기사·출처·오디오·Edition/Issue 데이터 연결, 샘플의 고정 날짜·시간·문구 제거.
- 다른 회차 데이터와 커버를 추가할 때의 전체 동기화, 커버별 대비 검사.
- 실제 브라우저/모바일의 오디오·백그라운드·잠금 화면 동작.
- 테마별로 다른 원본 미니 플레이어 위치를 실제 제품에서 어떻게 통일할지 결정.
- 이 PC에 묶인 생성/검증 의존성을 다른 환경에 이식하는 패키징.
- 외부 서비스 설정·DB·백엔드·배포는 별도 요청이 있어야 진행한다.

다음 세션에서 사용자가 추가 화면 수정을 요청하면 **현재0.3과 최신 정렬 보정 위에서** 수정하고 관련 화면·테마·동작을 다시 검증한다. ‘색을 새로 제안’, ‘로고6안부터 다시 시작’, ‘Mimikyu 재설치’, ‘기존 미선택 상태로 복귀’로 되돌아가지 않는다.

사용자는 문서 요약만 하고 멈추거나 원본과의 실제 차이를 확인하지 않은 채 완료했다고 말하는 것을 원하지 않는다. 변경이 있으면 실제 화면, 원본 근거, 수치와 한계를 함께 남긴다. 이미 결정된 A·흑백 UI·컬러 커버에 대한 승인을 다시 요구하지 않는다.
