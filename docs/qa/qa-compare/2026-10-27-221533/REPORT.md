# Note9 P2·P3 수정 재검 · 2026-10-31

전수 재검에서 발견한 **P2 1건·P3 9건 해결**. 수정·공통 영향 **14상태를 새로 촬영하고 직접 비교**했다. 나머지16상태는 수정 전 전수 재검 캡처·판정을 보존한다. 이번 빌드의30상태 전수 통과를 의미하지 않는다. 잔여 발견 P2 0건·P3 0건.

[기존 비교 HTML](index.html), [검증 근거](updates/2026-10-31-findings-fixes/audit.json), [검사 결과](updates/2026-10-31-findings-fixes/checks.json), [새 캡처](captures/2026-10-31-findings-fixes/manifest.json).

## 변경과 해결 근거

### 해결 · P3 · 기사 하단·관련 기사

- 영역: 기사 마지막 본문과 마무리 문장 사이
- 재검: 이전 전수 재검 pair와 수정 후 pair를 직접 비교했다. 이전의 본문 뒤 넓은 빈 블록이 사라지고 마무리 문장이 통상 문단 간격으로 이어진다. 관련 기사 3개와 하단 툴바가 모두 보이며 새 겹침은 없다.
- 근거: [수정 전](captures/2026-10-31-full-audit/article-related-stories-bottom.png), [수정 후](captures/2026-10-31-findings-fixes/article-related-stories-bottom.png)

### 해결 · P3 · 홈·최신 뉴스 타임라인

- 영역: 최신 타임라인 첫 번째 한글 기사 제목과 요약 사이
- 재검: 수정 후 Note9에서 첫 번째 미·중 무역 기사 제목이 한 줄로 끝나고 바로 아래 두 줄 요약이 이어진다. 이전의 두 번째 제목 줄 예약 공간은 보이지 않는다. 두 번째 두 줄 제목과 이미지, 세 번째 한 줄 제목과 본문도 겹치지 않는다.
- 근거: [수정 전](captures/2026-10-31-full-audit/home-recent-timeline.png), [수정 후](captures/2026-10-31-findings-fixes/home-recent-timeline.png)

### 해결 · P3 · 홈·세계 뉴스

- 영역: 세계 대표 기사 한글 제목과 요약 사이
- 재검: 테슬라 이미지 아래 한국어 제목이 한 줄로 표시되고 요약이 일정한 간격으로 이어진다. 두 줄 제목 슬롯 때문에 남던 빈 줄은 보이지 않는다. 주요 뉴스 제목과 세 개 목록, 후속 카드가 자연스럽게 이어진다.
- 근거: [수정 전](captures/2026-10-31-full-audit/home-world.png), [수정 후](captures/2026-10-31-findings-fixes/home-world.png)

### 해결 · P3 · 온보딩·언론사 팔로우

- 영역: 미선택 상태의 흰 WSJ 언론사 타일 우측 상단 체크박스
- 재검: WSJ 흰 타일 우측 상단에 어두운 미선택 사각 표면과 밝은 테두리가 선명하게 표시된다. 검정·빨강·파랑 타일의 미선택 상자도 분리되며 선택된 뉴욕타임스·가디언·BBC의 파란 체크와 구분된다.
- 근거: [수정 전](captures/2026-10-31-full-audit/onboarding-publishers.png), [수정 후](captures/2026-10-31-findings-fixes/onboarding-publishers.png)

### 해결 · P2 · 언론사별 알림 설정

- 영역: 알림 제목 아래 설명 문구
- 재검: ‘소식을 받을 언론사를 선택하세요’ 설명이 다크 배경 위 회색 보조 텍스트로 읽힌다. 원본의 검정 설명을 그대로 따르지 않고 제품 가독성을 보정했다. 제목·설명·첫 설정 카드가 겹치지 않는다.
- 근거: [수정 전](captures/2026-10-31-full-audit/notification-preferences.png), [수정 후](captures/2026-10-31-findings-fixes/notification-preferences.png)

### 해결 · P3 · 기사 오디오 플레이어

- 영역: 상단 CNN 배지 형태
- 재검: 이전 전수 재검의 빨간 정사각형 배지가 수정 후에는 원형으로 클리핑된다. 원본 및 기사 읽기 화면의 원형 배지와 형태가 일치하며 CNN 글자나 옆 언론사 이름이 잘리지 않는다.
- 근거: [수정 전](captures/2026-10-31-full-audit/article-audio-player.png), [수정 후](captures/2026-10-31-findings-fixes/article-audio-player.png)

### 해결 · P3 · 댓글·답글 목록

- 영역: 댓글 본문과 반응 버튼 사이
- 재검: 이전 전수 재검 pair와 직접 비교했다. 최상위 댓글 및 첫 답글의 본문 뒤 넓은 빈 공간이 줄고 공감·비공감/댓글 제어가 내용 다음에 이어진다. 두 번째 답글 본문과 반응도 보이며 계층선·들여쓰기가 유지된다.
- 근거: [수정 전](captures/2026-10-31-full-audit/comments-thread.png), [수정 후](captures/2026-10-31-findings-fixes/comments-thread.png)

### 해결 · P3 · 팟캐스트 에피소드 목록

- 영역: 두 번째 에피소드의 한 줄 제목과 요약 사이
- 재검: 한 줄 수전 테 카후랑기 킹 제목 바로 다음에 요약이 이어진다. 두 줄 첫 제목도 요약 및 커버·재생/댓글 제어와 겹치지 않는다. 기존 카드 높이와 터치 영역은 유지했다.
- 근거: [수정 전](captures/2026-10-31-full-audit/podcast-episodes.png), [수정 후](captures/2026-10-31-findings-fixes/podcast-episodes.png)

### 해결 · P3 · 팟캐스트 플레이어

- 영역: 커버 기반 블러 배경과 대본 표면
- 재검: 이전 캡처의 갈색·연두 혼합이 줄고 대본 왼쪽 주황/오른쪽 청록 색 영역이 분리된다. 동일 에피소드 커버가 헤더·배경에 이어지며 대본과 제어가 보인다.
- 근거: [수정 전](captures/2026-10-31-full-audit/podcast-player.png), [수정 후](captures/2026-10-31-findings-fixes/podcast-player.png)

### 해결 · P3 · 팟캐스트 홈·하단 미니 플레이어

- 영역: 계속 듣기 카드의 한 줄 제목과 요약 사이
- 재검: 미국을 바꾼 1977년 전국 여성 회의 제목 바로 아래 요약이 이어져 두 번째 제목 줄의 빈 슬롯이 사라졌다. 계속 듣기 카드 크기·제어와 하단 메뉴·미니 플레이어·Android 안전 영역은 유지된다.
- 근거: [수정 전](captures/2026-10-31-full-audit/podcast-home-mini-player-bottom.png), [수정 후](captures/2026-10-31-findings-fixes/podcast-home-mini-player-bottom.png)

## 설치본·검증

APK SHA256 `91eedf0630869a808d6fdb8b9480610c6865a7b1017674565ac520408cd3e73e`. 소스227개·빌드 사본 해시 및 Note9 설치 해시 확인. 원본30개/새 캡처14개 해시 검증. 로컬 release 빌드 BUILD SUCCESSFUL in 1m 4s. 제품9파일과 기존 브라우저 검사1파일의 대기 조건을 수정했다.

- lint·typecheck 통과, 단위12/12. 웹 export 및 arm64 release 빌드 통과.
- 관련 브라우저18개 시나리오 통과. 첫 실행의 기사 오디오 검사는 승인된 이미지 준비 후 전환 중 CNN을 두 화면에서 탐색해 실패했다. 표시된 화면의 대본을 기다리도록 테스트만 수정한 후 해당 파일3개 시나리오 재검을 통과했다. 최초 실패 로그도 보존했다.
- Note9 SM-N960N / serial280858a469217ece / ADB5038.1080×2220,density420,DPR2.625,글자배율1.0. 촬영 2026. 10. 31. 오전 5:56:14 ~ 2026. 10. 31. 오전 5:58:00 (Asia/Seoul).
- 사용자 데이터·선택 유지. 관련 기사는 관찰한 스크롤 영역을 실제3회 스와이프해 하단을 맞췄고, 답글은 실제 Android 키보드를 열어 촬영했다. 게시하지 않았다. 크롭·마스킹·비율 강제 변환·픽셀 일치율 없음.

## 유지한 승인 변경

소개 제목·두 줄 로고 이동·관심 카드54dp·카테고리 이모지 제거·고정 주제와 밑줄·72dp 홈 탐색·추가 기사·인기 두 열 폭·피드 카드 크기와 하단 화살표·이전 카드 복귀 모션·WebP·이미지 준비 후 전환·로그인 원형 눌림·자동 홈 전환·Android 안전 영역을 유지했다. 이번 변경은 해당 흐름이나 공통 전환 엔진을 수정하지 않았다.

## 미검증과 보존 상태

라이트·iOS·실제 서버 인증/푸시/댓글 게시·새 음원 재생·모션 품질·프레임 성능은 이번 검증 범위 밖이다. 아래16상태는 이전 전수 재검 설치본 `c5913d1f74d3`의 보존 증거이며 새 설치본 검증으로 표시하지 않는다.

- 추천 피드 · /feed?tab=for-you
- 홈·인기 뉴스 그리드 · /?view=grid
- 홈·인기 뉴스 대표 카드 · /
- 온보딩·시작 · /welcome
- 온보딩·관심 주제 선택 · /onboarding?step=interests
- 팔로잉 피드 · /feed?tab=following
- 온보딩·피드 생성 중 · /onboarding?step=building&preview=true
- 읽기 설정 바텀시트 · /reading-settings
- 로그인 · /sign-in
- 주제 순서·표시 편집 · /topics
- 검색·인기 검색어 · /search
- 홈·스포츠 · /?view=sports
- 알림·빈 상태 · /notifications
- 재생목록·플레이어 · /playlist
- 팟캐스트·새 프로그램 탐색 · /shows
- 프로필·설정 · /settings

---

# 수정 전 전수 재검 및 과거 이력 보존

# Note9 다크30개 상태 전수 재검 · 2026-10-31

새 캡처 30/30, 직접 시각 검토 30/30. 차이 있음 10, 주요 이상 없음 20, 미검증 0. P1 0, P2 1, P3 9. 앱 코드 변경 없음.

## 동일 설치본과 검토 조건

APK SHA256 c5913d1f74d34fdc552ee8edf1e1208d6e62a9ff2538b7f8ba4545434cbf926f. 소스227개 해시·설치 해시·원본30개 해시·새 PNG30개 해시 검증. Note9 SM-N960N hardware serial280858a469217ece, 전용 ADB5038,1080×2220,density420,DPR2.625,글자배율1.0. 사용자의 선택·다크 설정·앱 데이터를 지우지 않았다. 캡처마다 앱만 다시 열어 초기 위치를 맞췄다.

캡처 2026. 10. 31. 오전 5:29:53 ~ 2026. 10. 31. 오전 5:33:52 (Asia/Seoul). 같은 논리 배율의 전체 원본/폰 화면을 비교했고 크롭·마스킹·픽셀 일치율은 사용하지 않았다. 관련 기사는 실제3회 스크롤로 하단을 맞췄으며, 댓글 입력은 실제 Android IME를 열고 게시하지 않았다. 피드 생성 주 비교는 preview=true 로딩 상태이며 서버 추천의 증거가 아니다. 기존 완료 화면·모션은 승인 이력으로 보존했다.

[전체 근거](updates/2026-10-31-full-audit/audit.json), [설치본](updates/2026-10-31-full-audit/apk-manifest.json), [새 캡처 매니페스트](captures/2026-10-31-full-audit/manifest.json).

## HTML 전수 점검에서 바로잡은 기록

- **캡처·빌드 일관성**: 이전 보고서는 1/30개만 현 설치본 근거였고 나머지는 이전 촬영본이었다. 전역 설치본 표기도 9d825226415b2c15a15f3d8ee266b7a3a9ab6adbb8586d81bc9678ace6e2efc8였다. 전용 Note9에서 동일 APK로30개를 새로 촬영하고 전역/화면별 빌드를 통일했다.
- **피드 생성 비교 상태**: 이전 주 비교는 Figma 로딩 상태와 승인된 완료 상태를 나란히 표시했다. 주 비교를 preview=true 로딩 상태로 맞췄다. 이전 완료 캡처·모션 영상은 이력으로 보존했다.
- **최신 판정과 수정 이력 혼합**: 과거 수정 설명·검증 수치·영상과 현재 캡처가 한 화면에 혼재했다. 현재 전수 재검 결과를 먼저 표시하고 이전 검토·승인 변경 및 영상은 보존 이력으로 구분했다. 이번 정지 검토를 모션/성능 통과로 전용하지 않는다.

## 현재 발견 사항

### P3 · 기사 하단·관련 기사 · 기사 마지막 본문과 마무리 문장 사이

- 기대: 긴 본문 다음에 짧은 마무리 문장이 자연스럽게 이어지고 관련 기사가 하단에 모인다.
- 관찰: 같은 하단 스크롤 상태에서 한국어 본문이 끝난 뒤 넓은 빈 공간이 남고 그 아래 마무리 문장이 표시된다. 관련 기사3개와 툴바는 모두 노출된다. ArticleScreen의 scrollToRelated 본문 minHeight:216과 일치한다.
- 영향: 읽기 흐름이 느슨해지고 관련 기사까지 불필요한 세로 공간이 생긴다.
- 제안: 한국어 실제 본문 높이에 맞게 최소 높이를 점검하고 문단 간격으로 조정한다.
- 근거: [원본](references/article-related-stories.png), [Note9](captures/2026-10-31-full-audit/article-related-stories-bottom.png)

### P3 · 홈·최신 뉴스 타임라인 · 최신 타임라인 첫 번째 한글 기사 제목과 요약 사이

- 기대: 한글 제목이 한 줄로 끝나면 요약이 불필요한 빈 줄 없이 자연스럽게 이어져야 한다.
- 관찰: 새 Note9 캡처의 첫 번째 무역 기사 제목은 한 줄인데 요약 앞에 넓은 빈 간격이 남는다. client/src/app/index.tsx의 RecentNews 제목 height:48 설정과 일치한다. 원본 두 줄 영문 제목에는 같은 빈 줄이 드러나지 않는다.
- 영향: 짧은 제목과 요약의 연결감이 약해지고 타임라인 정보 밀도가 낮아진다. 본문이나 하단 메뉴 가림은 없다.
- 제안: 제목 높이를 실제 줄 수에 맞추고 타임라인 항목 간 여백과 제목/요약 간격을 분리해 조정한다.
- 근거: [원본](references/home-recent-timeline.png), [Note9](captures/2026-10-31-full-audit/home-recent-timeline.png)

### P3 · 홈·세계 뉴스 · 세계 대표 기사 한글 제목과 요약 사이

- 기대: 한 줄 제목과 요약이 내용 길이에 맞는 일정한 간격으로 이어져야 한다.
- 관찰: 새 Note9 캡처에서 테슬라 한글 제목은 한 줄로 끝나지만 요약이 두 줄 제목 슬롯 다음에 시작해 빈 줄처럼 보이는 공간이 남는다. client/src/app/index.tsx의 WorldNews 제목 height:48 설정과 일치한다.
- 영향: 대표 이미지·제목·요약의 시각적 연결이 느슨하다. 주요 뉴스 목록과 하단 탐색은 가리지 않는다.
- 제안: 대표 기사 제목의 고정 높이를 내용 기반으로 조정하고 이미지/제목/요약의 간격을 재검토한다.
- 근거: [원본](references/home-world.png), [Note9](captures/2026-10-31-full-audit/home-world.png)

### P3 · 온보딩·언론사 팔로우 · 미선택 상태의 흰 WSJ 언론사 타일 우측 상단 체크박스

- 기대: 타일 배경색과 무관하게 체크 영역과 미선택 상태를 구분할 수 있어야 한다.
- 관찰: 새 Note9 캡처에서 흰 WSJ 타일 위 미선택 체크박스의 외곽선이 거의 보이지 않는다. client/src/ui/CommunityParts.tsx의 KitCheckbox는 투명 배경에 kit.border(#FFFFFF1A)를 사용해 흰 이미지 위에서 경계가 사라진다. 선택된 흰 뉴욕타임스 타일의 파란 체크는 보인다.
- 영향: 어디가 선택 상태를 나타내는 영역인지 파악하기 어려우며 타일에 따라 미선택 표시의 가시성이 달라진다. 전체 카드 터치와 하단 진행은 가리지 않는다.
- 제안: 체크박스 뒤 고정 대비 표면이나 타일 배경과 구분되는 외곽선을 적용하되 기존 선택 상태와 카드 배치는 유지한다.
- 근거: [원본](references/onboarding-publishers.png), [Note9](captures/2026-10-31-full-audit/onboarding-publishers.png)

### P2 · 언론사별 알림 설정 · 알림 제목 아래 설명 문구

- 기대: 다크 모드의 설명 문장은 배경에서 읽을 수 있어야 한다.
- 관찰: 새 Note9 캡처에서도 “소식을 받을 언론사를 선택하세요”가 검은 글자로 표시되어 어두운 배경과 거의 구분되지 않는다. notification-settings.tsx의 color:"#000"과 일치한다. 원본 영문 설명도 저대비여서 원본에서 이어진 제품 가독성 문제다.
- 영향: 언론사별 스위치 목적을 설명하는 안내를 읽기 어렵다.
- 제안: 승인된 다크 모드 보조 텍스트 색을 적용하고 실제 배경 대비를 확인한다.
- 근거: [원본](references/notification-preferences.png), [Note9](captures/2026-10-31-full-audit/notification-preferences.png)

### P3 · 기사 오디오 플레이어 · 상단 CNN 배지 형태

- 기대: 원본 및 같은 앱의 기사 읽기 화면과 같이 CNN 배지를 원형으로 표시한다.
- 관찰: 현재 실기기 오디오 화면의 CNN 배지는 빨간 정사각형이다. 바로 비교한 기사 읽기 화면에서는 원형이다. DesignAudioPlayer 헤더 Image에는 원형 클리핑이 없다.
- 영향: 핵심 제어 가림은 없으나 읽기/듣기 화면 사이 브랜드 배지 형태가 일관되지 않는다.
- 제안: 오디오 헤더 이미지에도 읽기 화면과 같은 원형 클리핑을 적용한다.
- 근거: [원본](references/article-audio-player.png), [Note9](captures/2026-10-31-full-audit/article-audio-player.png)

### P3 · 댓글·답글 목록 · 댓글 본문과 반응 버튼 사이

- 기대: 원본처럼 댓글 본문 다음 반응 제어가 촘촘하게 이어진다.
- 관찰: 한국어 최상위 댓글은 적은 줄로 끝나지만 좋아요/댓글 버튼 앞에 넓은 빈 공간이 남는다. 첫 답글 본문 아래에도 빈 공간이 보인다. comments.tsx의 깊이별 본문 minHeight:120/100과 일치한다.
- 영향: 목록 정보 밀도가 낮아지고 댓글과 반응/답글 사이 시각적 거리가 늘어난다. 내용/입력창 가림은 없다.
- 제안: 한국어 본문 줄 수와 반응 버튼 간격을 기준으로 고정 최소 높이를 조정한다.
- 근거: [원본](references/comments-thread.png), [Note9](captures/2026-10-31-full-audit/comments-thread.png)

### P3 · 팟캐스트 에피소드 목록 · 두 번째 에피소드의 한 줄 제목과 요약 사이

- 기대: 한 줄 한국어 제목 다음에 요약이 자연스럽게 이어진다.
- 관찰: 두 번째 “수전 테 카후랑기 킹의 잊힐 뻔한 예술”은 한 줄로 끝나지만 다음 요약 앞에 빈 줄처럼 남는 공간이 보인다. EpisodeRow의 제목 height:48·lineHeight:24 고정과 일치한다.
- 영향: 짧은 제목에서 제목과 설명의 연결감이 약해지고 정보 묶음이 느슨해진다. 제어 가림은 없다.
- 제안: EpisodeRow 제목 높이를 실제 줄 수에 맞추고 카드/목록 전체의 간격과 터치 영역은 별도로 유지한다.
- 근거: [원본](references/podcast-episodes.png), [Note9](captures/2026-10-31-full-audit/podcast-episodes.png)

### P3 · 팟캐스트 플레이어 · 커버 기반 블러 배경과 대본 표면

- 기대: 원본의 주황색 왼쪽·청록색 오른쪽 대비가 있는 커버 기반 배경을 유지한다.
- 관찰: 새 Note9 캡처의 대본 배경은 갈색·연두색 영역이 넓고 오른쪽 청록색 대비가 약해 원본보다 탁하다. 대본과 제어는 읽히며 가림은 없다.
- 영향: 원본의 밝은 유리 표면과 색 분리 인상이 약해진다.
- 제안: Android 결과를 기준으로 커버 크롭·블러와 오버레이 농도를 대조해 보정한다.
- 근거: [원본](references/podcast-player.png), [Note9](captures/2026-10-31-full-audit/podcast-player.png)

### P3 · 팟캐스트 홈·하단 미니 플레이어 · 계속 듣기 카드의 한 줄 제목과 요약 사이

- 기대: 한 줄 한국어 제목 다음에 요약이 자연스럽게 이어진다.
- 관찰: “미국을 바꾼 1977년 전국 여성 회의”가 한 줄로 끝나지만 요약 앞에 두 번째 제목 줄 공간이 남는다. EpisodeRow의 제목 height:48·lineHeight:24 고정과 일치한다.
- 영향: 짧은 제목에서 제목과 설명의 연결감이 약해지고 정보 묶음이 느슨해진다. 제어 가림은 없다.
- 제안: EpisodeRow 제목 높이를 실제 줄 수에 맞추고 카드/목록 전체의 간격과 터치 영역은 별도로 유지한다.
- 근거: [원본](references/podcast-home-mini-player-bottom.png), [Note9](captures/2026-10-31-full-audit/podcast-home-mini-player-bottom.png)

## 화면별 결과

| 화면 | 실제 라우트 | 결과 |
| --- | --- | --- |
| 기사 상세 | /article | 주요 이상 없음 |
| 기사 하단·관련 기사 | /article?related=1 | 차이 있음 |
| 추천 피드 | /feed?tab=for-you | 주요 이상 없음 |
| 홈·인기 뉴스 그리드 | /?view=grid | 주요 이상 없음 |
| 홈·인기 뉴스 대표 카드 | / | 주요 이상 없음 |
| 홈·최신 뉴스 타임라인 | /?view=recent | 차이 있음 |
| 온보딩·시작 | /welcome | 주요 이상 없음 |
| 홈·세계 뉴스 | /?view=world | 차이 있음 |
| 온보딩·관심 주제 선택 | /onboarding?step=interests | 주요 이상 없음 |
| 온보딩·언론사 팔로우 | /onboarding?step=publishers | 차이 있음 |
| 팔로잉 피드 | /feed?tab=following | 주요 이상 없음 |
| 온보딩·피드 생성 중 | /onboarding?step=building&preview=true | 주요 이상 없음 |
| 읽기 설정 바텀시트 | /reading-settings | 주요 이상 없음 |
| 로그인 | /sign-in | 주요 이상 없음 |
| 주제 순서·표시 편집 | /topics | 주요 이상 없음 |
| 검색·인기 검색어 | /search | 주요 이상 없음 |
| 홈·스포츠 | /?view=sports | 주요 이상 없음 |
| 알림·빈 상태 | /notifications | 주요 이상 없음 |
| 언론사별 알림 설정 | /notification-settings | 차이 있음 |
| 기사 오디오 플레이어 | /article-player | 차이 있음 |
| 댓글·답글 입력·키보드 | /comments?issue=chatgpt&reply=sample-1 | 주요 이상 없음 |
| 댓글·답글 목록 | /comments?issue=chatgpt | 차이 있음 |
| 팟캐스트 에피소드 목록 | /episodes?show=curiosity | 차이 있음 |
| 팟캐스트 홈 | /podcasts | 주요 이상 없음 |
| 팟캐스트 플레이어 | /podcast-player | 차이 있음 |
| 팟캐스트 홈·하단 미니 플레이어 | /podcasts?mini=1 | 차이 있음 |
| 재생목록·플레이어 | /playlist | 주요 이상 없음 |
| 팟캐스트·새 프로그램 탐색 | /shows | 주요 이상 없음 |
| 프로필·설정 | /settings | 주요 이상 없음 |
| 팟캐스트 프로그램 상세 | /show?id=loudest | 주요 이상 없음 |

## 승인 변경과 미검증 범위

한국어·A 로고·소개 제목 굵기·로고 이동·관심 카드54dp·카테고리 이모지 제거·고정 탭과 밑줄·홈 탐색 바72dp·추가 기사·피드 카드 크기와 아래 화살표·이미지 준비 후 전환·Android 안전 영역은 승인/플랫폼 차이로 구분했다. 인기 그리드 두 열 정렬은 해결 상태를 유지한다.

라이트·iOS·서버 인증/푸시/댓글 게시·실제 추천/새 음원 재생·모션 품질·프레임 시간 성능은 이번 정지 화면 재검에서 미검증이다. 이전 성능/모션 검사를 이번 검사의 결과로 재사용하지 않는다. 이 요청은 전수 비교이므로 앱 수정은 수행하지 않았다.

---

# 이전 보고서 보존 · 아래 내용은 당시 기록

# 최신 Note9 다크 시안 비교

## 범위와 근거

새 캡처 30/30, 직접 시각 검토 30/30. 차이 있는 화면 8, 주요 이상 없음 22, 미검증 0. 30은 화면 상태 수이며 제품 페이지 수가 아니다. 7개 묶음, 다크만 비교했다. 최초 비교 당시 제품 코드 변경 없음. 이후 온보딩 소개 제목 1건 보정은 아래 추가 검증에 기록했다.

APK SHA-256: 9d825226415b2c15a15f3d8ee266b7a3a9ab6adbb8586d81bc9678ace6e2efc8. 2026-10-27 비교 당시 소스 파일 해시가 해당 설치본 소스 매니페스트와 일치함을 확인했다. Git 726395b91580550f4cefdc226f4a40851dc0f661; 작업 트리는 미커밋 변경 및 추적되지 않은 client가 있어 커밋만으로 설치본을 식별하지 않는다.

캡처 2026-10-27T13:16:27.721Z ~ 2026-10-27T13:21:35.806Z (UTC). Note9 SM-N960N Android10/API29,1080×2220, density420/DPR2.625, 논리411.43×845.71dp, 글자배율1.0. 원본은 각 PNG 실제 크기를 확인했다. 전체 원본과 전체 폰 캡처를 같은 논리 표시 배율로 놓았고 크롭·마스킹·비율 강제 변환·픽셀 일치율은 사용하지 않았다.

샘플 콘텐츠, 사용자의 기존 선택과 설정을 보존했다. 빌드 생성 중은 preview 상태이며 실제 서버 처리 완료를 의미하지 않는다. 댓글은 실제 Android 키보드를 열어 촬영하고 게시하지 않았다.

## 발견 사항

### P3 · 기사 하단·관련 기사 · 기사 마지막 본문과 짧은 마무리 문장 사이

- 기대: 원본은 긴 본문 다음에 짧은 마무리 문장이 이어지고 관련 기사 3개가 하단에 모인다.
- 관찰: 수동으로 끝까지 스크롤한 실제 화면에서도 한국어 본문 뒤에 넓은 빈 공간이 남고, 그 뒤 짧은 마무리 문장이 표시된다. 관련 기사 3개와 툴바는 모두 보인다.
- 영향: 읽기 흐름이 느슨해지고 관련 기사까지 불필요한 세로 공간을 차지한다. 핵심 제어 가림은 없다.
- 제안: 영문 행 수를 기준으로 남긴 본문 최소 높이를 한국어 내용에 맞게 점검하고, 문단 간격을 일관되게 조정한다.
- 근거: [원본](references/article-related-stories.png), [실제](captures/article-related-stories-bottom.png)

### P3 · 홈·인기 뉴스 그리드 · 인기 뉴스의 두 열 카드 행

- 기대: 두 카드 행이 위아래 가로 카드와 같은 좌우 콘텐츠 경계에 맞춰진다.
- 관찰: Note9의 넓은 논리 화면에서 두 열 카드 행의 오른쪽 끝만 안쪽으로 들어가 오른쪽 여백이 왼쪽보다 커 보인다. 위아래 가로 카드는 오른쪽 경계까지 채운다. src/app/index.tsx의 gridCard 고정 width:164 설정과 일치한다.
- 영향: 카드 행의 정렬이 어긋나고 넓어진 화면을 활용하지 못해 제목이 더 좁게 줄바꿈된다.
- 제안: 두 열 행의 가용 폭을 균등 분배하되 기존 간격과 최소 카드 폭을 유지한다. 375dp 및 Note9 논리 폭에서 함께 비교한다.
- 근거: [원본](references/home-hot-grid.png), [실제](captures/home-hot-grid.png)

### P3 · 홈·최신 뉴스 타임라인 · 첫 번째·세 번째 타임라인 기사 제목과 요약 사이

- 기대: 한국어 제목이 한 줄일 때도 제목과 요약이 자연스럽게 이어진다.
- 관찰: 현재 한국어 제목은 한 줄인데 두 줄 높이가 남아 제목 아래 빈 줄처럼 보이는 간격이 생긴다. src/app/index.tsx의 타임라인 제목 height:48과 일치한다.
- 영향: 짧은 제목 아래 여백이 두드러져 기사 묶음이 덜 밀착돼 보인다. 본문 가림이나 진행 차단은 없다.
- 제안: 제목 영역을 실제 줄 수에 맞추고 타임라인 항목 간 간격으로 리듬을 유지하는 한국어 배치를 검토한다.
- 근거: [원본](references/home-recent-timeline.png), [실제](captures/home-recent-timeline.png)

### P3 · 홈·세계 뉴스 · 대표 기사 제목과 요약 사이

- 기대: 원본의 제목·요약 계층을 유지하면서 한국어 한 줄 제목 아래 불필요한 빈 줄을 줄인다.
- 관찰: 한국어 제목은 한 줄로 표시되지만 요약은 두 줄 제목 공간 다음에서 시작해 빈 간격이 눈에 띈다. src/app/index.tsx의 제목 height:48 설정과 일치한다.
- 영향: 대표 이미지 아래 기사 정보의 연결감이 약해진다. 주요 뉴스와 하단 메뉴는 가리지 않는다.
- 제안: 고정 제목 높이 대신 내용 기반 높이를 사용하고 대표 기사와 주요 뉴스 사이 여백을 재확인한다.
- 근거: [원본](references/home-world.png), [실제](captures/home-world.png)

### P2 · 언론사별 알림 설정 · 알림 제목 아래 설명 문구

- 기대: 제품 다크 모드의 안내 문장은 배경에서 읽을 수 있는 대비를 가져야 한다.
- 관찰: “소식을 받을 언론사를 선택하세요”가 어두운 배경 위 검은색으로 표시되어 거의 읽히지 않는다. 원본 Figma의 영문 설명도 같은 저대비이므로, 새 재현 오류가 아닌 원본에서 이어진 가독성 문제다.
- 영향: 사용자가 언론사별 스위치의 목적을 설명하는 안내를 읽기 어렵다.
- 제안: 원본을 그대로 복제한 검은 글자 대신 승인된 다크 모드 보조 텍스트 색을 적용하고 대비를 검증한다.
- 근거: [원본](references/notification-preferences.png), [실제](captures/notification-preferences.png)

### P3 · 기사 오디오 플레이어 · 상단 CNN 배지

- 기대: 원본은 CNN 글자 뒤 빨간 배지를 원형으로 표시한다.
- 관찰: 실제 오디오 화면은 빨간 사각형 CNN 배지를 표시한다. 같은 앱의 기사 읽기 화면에서는 원형 배지가 보인다.
- 영향: 핵심 조작에는 영향이 없으나 기사와 오디오 화면 사이 브랜드 배지 형태가 달라진다.
- 제안: 기사 오디오 상단 CNN 배지에도 읽기 화면과 같은 원형 클리핑을 적용한다.
- 근거: [원본](references/article-audio-player.png), [실제](captures/article-audio-player.png)

### P3 · 댓글·답글 목록 · 최상위 댓글 본문과 반응 버튼 사이

- 기대: 원본은 댓글 본문 다음에 반응 버튼이 비교적 촘촘하게 이어진다.
- 관찰: 실제 한국어 댓글 본문은 더 적은 줄로 끝나지만 반응 버튼 앞에 넓은 빈 공간이 남는다.
- 영향: 스크롤 영역의 정보 밀도가 낮아지고 첫 답글까지의 시각적 거리가 늘어난다. 내용이나 입력창이 가려지지는 않는다.
- 제안: 한국어 본문 높이를 기준으로 반응 버튼 간격을 점검하고, 고정 슬롯의 남는 공간이 필요하지 않다면 줄인다.
- 근거: [원본](references/comments-thread.png), [실제](captures/comments-thread.png)

### P3 · 팟캐스트 플레이어 · 커버 기반 블러 배경과 대본 표면

- 기대: 원본은 대본 오른쪽 청록색과 왼쪽 주황색 밝기가 강하게 나뉘는 커버 기반 배경이다.
- 관찰: 실제 배경은 청록색 대비가 약하고 갈색·연두색 영역이 넓게 보여 대본 카드의 색감이 더 탁하다.
- 영향: 컨트롤 가림이나 흰 글자 식별 문제는 관찰되지 않지만 원본의 밝은 유리 표면 인상이 약해진다.
- 제안: Android 블러 결과를 기준으로 커버 크롭 위치와 오버레이 농도를 원본에 대조해 보정한다. 플랫폼 차이를 이유로 전체 일치율로 판정하지 않는다.
- 근거: [원본](references/podcast-player.png), [실제](captures/podcast-player.png)


## 화면별 대응

| 화면 | 라우트 | 대응 | 시각 결과 |
| --- | --- | --- | --- |
| 기사 상세 | /article | 대응 | 주요 이상 없음 |
| 기사 하단·관련 기사 | /article?related=1 | 대응 | 차이 있음 |
| 추천 피드 | /feed?tab=for-you | 대응 | 주요 이상 없음 |
| 홈·인기 뉴스 그리드 | /?view=grid | 대응 | 차이 있음 |
| 홈·인기 뉴스 대표 카드 | / | 대응 | 주요 이상 없음 |
| 홈·최신 뉴스 타임라인 | /?view=recent | 대응 | 차이 있음 |
| 온보딩·시작 | /welcome | 대응 | 주요 이상 없음 |
| 홈·세계 뉴스 | /?view=world | 대응 | 차이 있음 |
| 온보딩·관심 주제 선택 | /onboarding?step=interests | 대응 | 주요 이상 없음 |
| 온보딩·언론사 팔로우 | /onboarding?step=publishers | 대응 | 주요 이상 없음 |
| 팔로잉 피드 | /feed?tab=following | 대응 | 주요 이상 없음 |
| 온보딩·피드 생성 중 | /onboarding?step=building&preview=true | 대응 | 주요 이상 없음 |
| 읽기 설정 바텀시트 | /reading-settings | 대응 | 주요 이상 없음 |
| 로그인 | /sign-in | 대응 | 주요 이상 없음 |
| 주제 순서·표시 편집 | /topics | 대응 | 주요 이상 없음 |
| 검색·인기 검색어 | /search | 대응 | 주요 이상 없음 |
| 홈·스포츠 | /?view=sports | 대응 | 주요 이상 없음 |
| 알림·빈 상태 | /notifications | 대응 | 주요 이상 없음 |
| 언론사별 알림 설정 | /notification-settings | 대응 | 차이 있음 |
| 기사 오디오 플레이어 | /article-player | 대응 | 차이 있음 |
| 댓글·답글 입력·키보드 | /comments?issue=chatgpt&reply=sample-1 | 대응 | 주요 이상 없음 |
| 댓글·답글 목록 | /comments?issue=chatgpt | 대응 | 차이 있음 |
| 팟캐스트 에피소드 목록 | /episodes?show=curiosity | 대응 | 주요 이상 없음 |
| 팟캐스트 홈 | /podcasts | 대응 | 주요 이상 없음 |
| 팟캐스트 플레이어 | /podcast-player | 대응 | 차이 있음 |
| 팟캐스트 홈·하단 미니 플레이어 | /podcasts?mini=1 | 대응 | 주요 이상 없음 |
| 재생목록·플레이어 | /playlist | 대응 | 주요 이상 없음 |
| 팟캐스트·새 프로그램 탐색 | /shows | 대응 | 주요 이상 없음 |
| 프로필·설정 | /settings | 대응 | 주요 이상 없음 |
| 팟캐스트 프로그램 상세 | /show?id=loudest | 대응 | 주요 이상 없음 |

## 의도된 차이와 제한

한국어 글꼴과 줄바꿈, A 로고, 사용자 승인 카드 크기·하단 화살표, 카테고리 이모지 제거, Android 시스템 바·실제 키보드·safe area는 원본과 달라도 그 자체로 결함 처리하지 않는다. 선택 상태는 기존 사용자 값을 유지했다. 구체적 화면 상태와 의도된 차이는 comparison.json에 기록했다.

미구현 0, 범위 제외 0, 미검증 0. 라이트, iOS, 서버 인증·푸시·댓글 게시·실제 추천, 오디오 기능 및 동적 성능은 이번 정지 화면 검토 범위 밖이다. 과거 성능·픽셀 결과를 현재 시각 비교 통과로 전용하지 않는다.

다음 조치는 위 발견 사항에 대한 수정 범위 결정이다. 이번 요청은 비교이므로 제품을 수정하지 않았다.

## 산출물 검증

130개 이미지·문서·앵커 참조, 이미지60개, 그룹7개, 상태30개 및 결과 집계를 검사했다. Codex 앱 브라우저에서 첫 묶음, 미검증0 표시, 긴 화면명과 실제 이미지 확대·닫기를 확인했다. TypeScript·ESLint도 통과했다. 제품 코드와 원본 시안은 변경하지 않았다.

## 온보딩 소개 제목 굵기 보정 · 2026-10-28

- 사용자 요청으로 `client/src/app/welcome.tsx`의 하단 소개 제목 “손끝에서 만나는 / 세상의 모든 소식.”에만 `fontWeight: "700"`을 추가했다. 공통 명조 스타일과 상단 인사말은 유지했다. 글자 크기24·행간32·줄바꿈·절대 위치·버튼·Android 안전 영역을 변경하지 않았다.
- lint·typecheck 통과. BUILD SUCCESSFUL in 1m 21s. 소스와 빌드 복사본의 222개 파일 해시가 일치하며, 직전 설치본 대비 변경 파일은 `src/app/welcome.tsx` 하나다.
- Note9 SM-N960N / serial `280858a469217ece` / 전용 ADB5038에서 새 release 설치 및 APK SHA-256 일치를 확인했다. 새 APK: `ad85c83a72bca15f1d37844de05d10f017a93bd81146749db6e4660720d7f37e`. [설치 매니페스트](updates/2026-10-28-welcome-title/apk-manifest.json), [소스 매니페스트](updates/2026-10-28-welcome-title/source-manifest.json).
- 2026. 10. 28. 오후 4:27:51 KST에 `/welcome` 한 상태만 재촬영했다. [새 실제 캡처](captures/2026-10-28-welcome-title/onboarding-welcome.png), [수정 전 캡처](captures/onboarding-welcome.png), [배치 검증](captures/2026-10-28-welcome-title/layout-verification.json). 이전 PNG·XML·캡처 메타데이터는 보존했다.
- UI XML의 인사말·제목·설명·시작 버튼 bounds가 모두 수정 전과 동일하다. 제목 외 앱 영역과 Android 하단 탐색 바의 픽셀 차이는0이며, 상단 OS 상태표시줄은 시각·아이콘 변화로 별도 취급했다. 제목이 실제로 더 굵게 표시됨을 새 PNG에서 확인했다. 이 검사는 전체 Figma 픽셀 일치율이나 동적 성능 판정이 아니다.
- 기존 비교 HTML에서 온보딩 소개의 실제 이미지만 새 캡처로 연결하고 수정 전 링크를 추가했다. 나머지29개 캡처와 기존 P2 1건·P3 7건은 유지한다. 다른 화면과 제스처·모션·서버 기능은 이번 변경에서 재검증하지 않았다.

## 온보딩 언론사 로고 반대 방향 이동 · 2026-10-28

- `client/src/ui/WelcomeLogos.tsx`를 추가하고 `client/src/app/welcome.tsx`의 두 로고 줄에 연결했다. Reanimated4.7.1의 shared value·linear timing·무한 반복을 사용하며, 위 줄은 왼쪽·아래 줄은 오른쪽으로 동일한18dp/s 속도다. 주기 폭은 마지막 간격을 포함하고 동일 로고 묶음을 이어 반복 경계에서 빈 구간이 생기지 않도록 했다. 새 의존성은 없다.
- 기존120dp 타일·16dp 간격·중앙 정렬 시작 위치·세로 위치·굵은 한글 소개 제목·버튼·Android 안전 영역을 유지했다. 기존 Image 래퍼와 memory-disk 캐시를 사용하고 이미지 onDisplay 이후 이동한다. 화면 포커스를 잃으면 취소하며 모션 줄이기 설정은 정지 배치로 반영한다. 다른 화면 코드는 변경하지 않았다.
- lint·typecheck·웹45경로 export 통과. `client/test/browser/welcome-logos.spec.ts`의4개 시나리오로 양방향14~22dp/s 범위·고정 제목/버튼·시작 버튼 이동, 정적/실시간 모션 줄이기, 이미지 준비 대기, 실제 반복 경계의 최대16dp 간격을 확인했다. 최초 검사에서 테두리 안쪽118dp 이미지를 타일로 측정한 두 검사 선택자를120dp 바깥 타일로 고쳐 해당2개를 재검증했다.
- 별도 읽기 전용 검토에서320·375·411.43·960dp의 두 방향 이동 기하와 취소·이미지 준비 경로를 확인했다. 이 계산은 실제 성능 측정을 대신하지 않는다.
- BUILD SUCCESSFUL in 48s. 소스와 C: 빌드 복사본223개 파일 해시 일치. 직전 APK 대비 변경 파일은 위 앱 소스2개이며, 새 Note9 설치 APK SHA-256은 `eb8c888e2f8d9c67a670fe325645e00fdc9d22f37aba184b2b514115de455bc3`다. [설치 매니페스트](updates/2026-10-28-welcome-logos/apk-manifest.json), [소스 매니페스트](updates/2026-10-28-welcome-logos/source-manifest.json). SM-N960N / serial280858a469217ece / ADB5038만 사용했다.
- 2026. 10. 28. 오후 4:45:19 KST [새 정지 캡처](captures/2026-10-28-welcome-logos/onboarding-welcome.png), [Note9 28초 녹화](captures/2026-10-28-welcome-logos/note9-welcome-logos.mp4), [기기·영상 조건](captures/2026-10-28-welcome-logos/video.json), [방향·배치 검증](captures/2026-10-28-welcome-logos/motion-verification.json). 원시 녹화는 C: 증거 폴더에 보존하고 HTML용 H.264 영상은720×1480 비율과28.018초 길이를 유지했다.
- 영상0.5→2.5초의 로고 행 대응 이동은 위−63px·아래+63px로, 녹화 배율과 기기 밀도를 적용하면 각각 약−18/+18dp/s다. 정지 PNG의 인사말·제목/설명/버튼·Android 하단 탐색 바 영역은 직전 굵기 보정 캡처와 픽셀 차이0이다. 움직이는 로고 영역과 시각이 달라진 OS 상태표시줄은 이 정적 비교에서 제외했다. UI XML은 이번 캡처에서 확보되지 않아 PNG 영역 검증을 사용했다.
- 기존 HTML에 해당 상태의 새 PNG와 재생 가능한 실제 녹화만 반영했다. 모션 적용 전 캡처와 최초 캡처를 모두 보존했다. 다른29개 화면 및 기존 P2 1건·P3 7건은 수정하지 않았다. Android 프레임 시간·iOS 실기기 성능은 이번 검증 범위가 아니다.

## 온보딩 관심 주제 카드 높이 보정 · 2026-10-28

- 사용자 요청으로 `client/src/app/onboarding.tsx`의 관심 주제 카드 높이만48→54dp로 늘렸다. 공유 row 스타일과 언론사 선택 화면은 변경하지 않았다. Note9의379.43dp 가로폭에서 더 납작해 보이던 비율을 보정했으며, 가로폭·8dp 간격·이미지·선택 상태·검색·제목·하단 계속 버튼·Android 안전 영역은 유지했다.
- lint·typecheck·웹45경로 export 및 기존 온보딩 선택/저장/계속 진행 브라우저 검사1건 통과. BUILD SUCCESSFUL in 54s. 소스와 C: 빌드 복사본223개 파일 해시 일치, 직전 설치본 대비 변경 파일은 위 소스1개다. [소스 매니페스트](updates/2026-10-28-interests-card-height/source-manifest.json), [설치 매니페스트](updates/2026-10-28-interests-card-height/apk-manifest.json).
- Note9 SM-N960N / serial280858a469217ece / ADB5038에 설치하고 APK SHA-256 `1f674ed54dfecafe20c9224dbb3b2342416ce6929e0dbfac1208e88911f8c558` 일치를 확인했다. 2026. 10. 28. 오후 5:19:44 KST에 관심 주제1개 상태만 [재촬영](captures/2026-10-28-interests-card-height/onboarding-interests.png)했다. [기존 캡처](captures/onboarding-interests.png)와 원본·메타데이터는 보존했다.
- [배치 검증](captures/2026-10-28-interests-card-height/layout-verification.json): 첫 카드 bounds는 `[42,646][1038,772]`에서 `[42,646][1038,788]`로 바뀌었다. 물리 픽셀 반올림에 따라 완전히 보이는 카드 높이는141~142px(54dp)이다. 제목·검색·이전·계속 버튼 bounds는 동일하며, 상단 앱 영역(63~604px)과 하단 고정 버튼/Android 내비게이션 영역(1926~2220px)의 픽셀 차이는0이다. 시각이 바뀌는 OS 상태표시줄과 변경된 리스트 영역은 이 정적 비교에 포함하지 않았다. 전체 화면 픽셀 일치율 판정이 아니다.
- 목록을 끝까지 스크롤해 마지막 라이프 항목이 계속 버튼 위에 완전히 보임을 확인하고 최초 위치로 복귀했다. [끝 위치 캡처](captures/2026-10-28-interests-card-height/scroll-bottom.png), [UI XML](captures/2026-10-28-interests-card-height/scroll-bottom.xml). 비즈니스·엔터테인먼트 선택 상태를 유지했다.
- 기존 HTML의 관심 주제 실제 이미지만 갱신했다. 소개 로고 영상과 나머지28개 상태 및 기존 P2 1건·P3 7건은 유지한다. 다른 화면을 재촬영하거나 일괄 수정하지 않았다.

## 피드 생성 placeholder 반복 모션 · 2026-10-28

- 사용자 요청으로 `client/src/ui/FeedBuildingPlaceholder.tsx`를 추가해 `client/src/app/onboarding.tsx`의 피드 생성 모형에 연결했다. Reanimated로 회색 막대 opacity1↔0.45를900ms씩 반복한다. 포커스 이탈 시 취소하고 실시간 모션 줄이기 설정 시 정지한다. 기존 제목·로고·막대 크기·위치·Android 안전 영역과 일반 흐름의1800ms 완료 이동은 유지했다. 새 의존성 없음.
- lint·typecheck·웹45경로 export 및 release 빌드49초 통과. 소스/빌드 복사본224개 파일 해시 일치. 기존 온보딩 선택 저장/완료 검사 통과. 새 반복/배치와 실시간 모션 줄이기2개 브라우저 검사 통과. 최초 배치 검사는 화면 진입 모션 중 위치를 샘플링해 실패했으며, 진입이 끝난 첫 맥동 이후로 측정 시점을 보정했다.
- Note9 SM-N960N / serial280858a469217ece / ADB5038에서 설치 APK SHA256 `b3a722a2c0e311f4ac5536d04dcc60fe131c9411683289b6f84f93684f70764a` 일치 확인. [설치 매니페스트](updates/2026-10-28-feed-building-motion/apk-manifest.json), [소스 매니페스트](updates/2026-10-28-feed-building-motion/source-manifest.json).
- [새 캡처](captures/2026-10-28-feed-building-motion/onboarding-building-feed.png), [12초 실제 녹화](captures/2026-10-28-feed-building-motion/note9-feed-building.mp4), [영상 조건](captures/2026-10-28-feed-building-motion/video.json), [모션 검증](captures/2026-10-28-feed-building-motion/motion-verification.json). preview=true로 여러 주기를 촬영했으며 일반 완료 이동 시간은 늘리지 않았다. 영상60개 샘플(5fps)의 막대 내부 밝기는37~55로 반복 변하고, 정지 캡처의 제목/상단 앱 영역 및 하단 안전 영역은 이전과 픽셀 차이0이다. 동적 프레임 성능이나 서버 처리 완료 판정은 아니다.
- 기존 HTML의 피드 생성 상태만 갱신하고 [이전 캡처](captures/onboarding-building-feed.png)를 보존했다. 다른29개 상태와 P2 1건/P3 7건은 유지했다.

## 피드 생성 모션 개선: 흐르는 shimmer · 2026-10-28

- 사용자 피드백으로 막대 전체의 밝기 반복을 제거했다. `client/src/ui/FeedBuildingPlaceholder.tsx`에서 고정된 막대 표면 위에64dp 그라데이션 띠를 Reanimated로 왼쪽→오른쪽 이동한다. 주기1.8초, 줄별270ms 지연이며 끝에서는 띠가 클립 밖으로 나간 후 다음 주기를 시작한다. 기존 react-native-svg를 사용하며 새 의존성은 없다. 로고·제목·막대 크기·배치·Android 안전 영역과 일반 온보딩1800ms 완료 이동 유지. 포커스 이탈 취소 및 모션 줄이기 설정 시 빛 숨김.
- lint·typecheck·웹45경로 export·릴리스 빌드1분1초 통과. 소스/빌드 복사본224개 파일 해시 일치. 직전 설치본 대비 변경 앱 소스는 위 컴포넌트1개. 빛의 오른쪽 이동/줄별 시차/고정 배치·실시간 모션 줄이기·기존 온보딩 진행/저장 브라우저 검사3건 통과.
- Note9 SM-N960N / serial280858a469217ece / ADB5038 설치 APK SHA256 `805528eb1e8309675ecc3377fd5baa4f630919d8a44596b183ec629bed3f3146` 일치. [설치 매니페스트](updates/2026-10-28-feed-building-shimmer/apk-manifest.json), [소스 매니페스트](updates/2026-10-28-feed-building-shimmer/source-manifest.json).
- [새 실제 캡처](captures/2026-10-28-feed-building-shimmer/onboarding-building-feed.png), [새12초 영상](captures/2026-10-28-feed-building-shimmer/note9-feed-shimmer.mp4), [움직임 검증](captures/2026-10-28-feed-building-shimmer/motion-verification.json). Native 영상의0.2초 간격4개 샘플에서 첫 막대의 밝은 위치가405→448→491→534px로 오른쪽 이동했다. 정지 PNG의 상단 앱/제목과 하단 안전 영역은 최초 캡처와 픽셀 차이0이다. OS 상태표시줄은 제외했으며 동적 프레임 성능 판정은 아니다. preview=true로 여러 주기를 녹화했고 일반 완료 시간은 유지했다.
- [이전 밝기 반복 영상](captures/2026-10-28-feed-building-motion/note9-feed-building.mp4)과 [이전 PNG](captures/2026-10-28-feed-building-motion/onboarding-building-feed.png), 최초 캡처를 모두 보존했다. 기존 HTML의 피드 생성 상태만 갱신하며 다른29개 상태와 P2 1건/P3 7건은 유지한다.

## Shimmer 속도 조정

주기1800→1200ms(1.5배), 줄별180ms. lint/typecheck·웹 export·모션 검사2건 통과. Note9 설치 해시 4c37ac73711912649439ca915928ba38091902d5e8f2c34de9d295d0b7c800cc 확인,8초 영상 갱신. 이전12초 영상과 PNG 보존.

## 피드 생성 완료 모션 · 2026-10-28

- `client/src/ui/FeedBuildingScreen.tsx`에 로딩→준비 완료→홈 흐름을 구성하고 `client/src/app/onboarding.tsx`에 연결했다. 로딩1800ms 뒤 placeholder를 제거하고 완료 문구와 파란 원/체크를480ms 동안 표시한다. 완료 단계850ms 후 기존 로컬 온보딩 완료 저장과 홈 이동을 실행한다. 서버 추천 완료를 의미하지 않는다. 포커스 이탈 시 타이머/애니메이션 취소, 모션 줄이기 반영. 1200ms shimmer와 기존 선택 화면/안전 영역 유지.
- lint/typecheck·웹45경로 export·브라우저5건 통과. 완료 표시 후 홈 이동과 저장, 완료 preview 유지 및 reduced motion, 기존 shimmer/온보딩 흐름을 검증했다. 릴리스43초 빌드, 소스/빌드 복사본225개 파일 해시 일치. [소스 매니페스트](updates/2026-10-28-feed-completion/source-manifest.json), [설치 매니페스트](updates/2026-10-28-feed-completion/apk-manifest.json). Note9 SM-N960N / serial280858a469217ece / ADB5038만 사용하며 설치 SHA256 36a8922a83309664356e13c4d6d8d0a64f27bd3dfc017a941a21dd74d39270ee 일치 확인.
- [일반 흐름 실제 녹화](captures/2026-10-28-feed-completion/note9-feed-completion.mp4)는 preview 없이 로딩→완료→홈을 포함한다. Android10초 녹화 제한을 사용했지만 실제 인코딩 길이는ffprobe 기준4.75475초다. [영상 메타데이터](captures/2026-10-28-feed-completion/video.json). 영상2.5초 프레임에서 완료 문구/체크,4초 프레임에서 홈을 확인했다. [홈 UI XML](captures/2026-10-28-feed-completion/home-after.xml). 동적 프레임 성능 판정은 아니다.
- [로딩 캡처](captures/2026-10-28-feed-completion/onboarding-building-feed.png), [완료 캡처](captures/2026-10-28-feed-completion/onboarding-feed-ready.png). 정지 완료 캡처는 preview=complete로 유지했다. 기존 HTML의 피드 생성 상태만 갱신하고 이전 영상·PNG와 다른29개 상태 및 P2 1건/P3 7건을 보존했다. 최초 Figma에는 완료 단계가 없어 사용자 요청으로 추가한 동작이다.

## 완료 화면 중립색·명시적 버튼 이동 · 2026-10-28

- 사용자 피드백으로 `client/src/ui/FeedBuildingScreen.tsx`의 파란 배경을 흰 체크/회색 표면과 테두리로 바꿨다. 자동 홈 이동 타이머를 제거하고 완료 후 화면 하단에 기존 KitButton 스타일의 내 피드 보기 버튼을 표시한다. 버튼을 눌러야 온보딩 저장과 홈 이동이 실행된다. 로딩1800ms·체크480ms·shimmer1200ms와 Android 안전 영역 유지.
- lint/typecheck·웹45경로 export·브라우저5건 통과. 버튼 전 완료 화면 유지, 클릭 후 이동/선택 저장, 모션 줄이기와 기존 shimmer 검증. 릴리스52초, 소스/빌드 복사본225개 파일 해시 일치. 직전 대비 앱 소스1개 변경. [소스 매니페스트](updates/2026-10-28-feed-ready-button/source-manifest.json), [설치 매니페스트](updates/2026-10-28-feed-ready-button/apk-manifest.json). Note9 SM-N960N / serial280858a469217ece / ADB5038 설치 SHA256 b41f9dfdc946f7a968f92706d87ade641491b46daadf426fdff062d838d573e6 확인.
- [완료 캡처](captures/2026-10-28-feed-ready-button/onboarding-feed-ready.png), [로딩 캡처](captures/2026-10-28-feed-ready-button/onboarding-building-feed.png), [일반 흐름13.17초 영상](captures/2026-10-28-feed-ready-button/note9-ready-button.mp4). 실제 기기에서 완료 후 기다린 상태를 XML로 확인한 다음 버튼을 눌러 홈을 확인했다. [배치 근거](captures/2026-10-28-feed-ready-button/layout-verification.json): 버튼 bounds[42,1947][1038,2073]은 기존 계속 버튼과 동일. [버튼 전](captures/2026-10-28-feed-ready-button/held-ready.xml), [버튼 후 홈](captures/2026-10-28-feed-ready-button/home-after-tap.xml).
- 기존 HTML의 이 상태만 갱신하고 [이전 자동 이동 영상](captures/2026-10-28-feed-completion/note9-feed-completion.mp4)과 이전 PNG/메타데이터, 다른29개 상태 및 P2 1건/P3 7건을 보존했다. 완료 상태는 사용자 요청으로 추가한 단계라 기존 Figma 로딩 원본과 상태 차이를 명시했다.

## 로딩→완료 순차 전환 · 2026-10-28

- 사용자 피드백으로 `client/src/ui/FeedBuildingScreen.tsx`의 문구/placeholder 즉시 교체를720ms Reanimated handoff로 바꿨다. 로딩 문구와 줄은 위로18dp 이동·축소·퇴장하고, 완료 문구와 체크는14dp 아래에서 나타난다. 체크 그리기는180ms 늦게 시작하고 하단 버튼은 후반에12dp 올라오며 표시된다. 버튼은 완료 후 활성화하되 disabled 기본 opacity가 최종 순간에 밝기를 바꾸지 않도록 고정했다. 자동 이동 없음·중립색·안전 영역·1200ms shimmer 유지. 줄이기 설정에서는 즉시 전환한다.
- lint/typecheck·웹45경로 export·브라우저6건 통과. 새 검사는 실제 중간 opacity와 버튼 비활성→활성 및 제목/버튼 정착을 확인했다. 기존 선택 저장/진행과 reduced motion도 통과. 최종 릴리스1분28초, 소스/빌드 복사본225개 파일 해시 일치, 앱 소스1개 변경. [소스 매니페스트](updates/2026-10-28-feed-ready-handoff/source-manifest.json), [설치 매니페스트](updates/2026-10-28-feed-ready-handoff/apk-manifest.json). Note9 SM-N960N / serial280858a469217ece / ADB5038 설치 SHA256 7bfbdae900579527d133b04146bc5abeae485d39ddfaa342ab16fe33d50178ad 확인.
- [최종 실제 영상](captures/2026-10-28-feed-ready-handoff-final/note9-ready-handoff.mp4), [완료 캡처](captures/2026-10-28-feed-ready-handoff-final/onboarding-feed-ready.png), [로딩 캡처](captures/2026-10-28-feed-ready-handoff-final/onboarding-building-feed.png). 전환 중간 프레임은 C: 증거 폴더에10fps로 보존했다. 초기 실기기 검사에서 마지막 버튼 밝기를 추가 보정했고 초기 녹화도 별도 보존했다. 실제 일반 흐름에서 완료 화면에 머문 뒤 버튼을 눌러 홈으로 이동했다. 하단 버튼 bounds[42,1947][1038,2073] 유지. [버튼 전](captures/2026-10-28-feed-ready-handoff-final/held-ready.xml), [버튼 후](captures/2026-10-28-feed-ready-handoff-final/home-after-tap.xml). 영상은 시각 증거이며 프레임 성능 판정은 아니다.
- 기존 HTML의 해당 상태만 갱신하고 [이전 영상](captures/2026-10-28-feed-ready-button/note9-ready-button.mp4)/PNG와 다른29개 상태 및 P2 1건/P3 7건을 유지했다.


## 완료 후 부드러운 자동 홈 이동 · 2026-10-28

- 사용자 요청으로 하단 CTA를 제거했다. 로딩1800ms→기존 완료 전환720ms→체크900ms 후 자동 완료 저장/홈 이동. 홈 이미지가 준비될 때까지 완료 화면을 유지하고,600ms 동안 이전 화면이 사라지며 홈이18dp 아래에서 등장한다. 하단 내비게이션도 fade-in. 기존 중립색 체크, shimmer1200ms, WebP/이미지 준비 게이트와 안전 영역 유지.
- lint/typecheck·웹45경로 export·관련 브라우저12건·릴리스28초 빌드 통과.225개 파일의 소스/빌드 복사본 해시 일치, Note9 설치 SHA256 02ef8d7982c0e3ba120d1f1e724dfb4f6147fc4dad34d0b6f6a0e5a1f62be361 일치. [매니페스트](updates/2026-10-28-feed-auto-home/apk-manifest.json), [검사](updates/2026-10-28-feed-auto-home/browser-results.json).
- [실제 영상](captures/2026-10-28-feed-auto-home-final/note9-auto-home.mp4), [프레임](captures/2026-10-28-feed-auto-home-final/transition-strip.png), [자동 홈 도착](captures/2026-10-28-feed-auto-home-final/home-after-auto.xml). 정지 PNG는 preview=complete, 영상은 일반 자동 이동. 모션 줄이기 검사 포함. 초기 검사에서 발견한 worklet의 React 프레임 캡처를 제거한 뒤 재빌드/재설치/재녹화해 네이티브 홈 도착까지 확인했다. 초기 시도와 이전 버튼 영상은 보존. 다른29개 상태와 P2 1건/P3 7건 유지.


## 자동 홈 전환 가로 흔들림 제거 · 2026-10-28

- 공통 ScreenTransition의8dp 가로 이동이 홈 crossfade와 겹친 원인 확인. client/src/ui/motion.tsx에서 /onboarding→/ 조합만 해당 이동을 생략했다. 이미지 준비 게이트·600ms 페이드/18dp 세로 등장과 다른 경로 전환은 유지.
- lint/typecheck·웹45경로 export·브라우저7건 통과. Crossfade 프레임별 translateX 절댓값0.01px 미만 검사. 소스/빌드225개 파일 해시 일치. 릴리스54초 빌드 및 Note9 설치 해시 ab9ce35a44b84ef243d5f60bf4747bbb4e9e85b78badd6df4c309f905bceafdb 일치. [검사](updates/2026-10-28-feed-home-no-slide/browser-results.json), [매니페스트](updates/2026-10-28-feed-home-no-slide/apk-manifest.json).
- [새 Note9 영상](captures/2026-10-28-feed-home-no-slide/note9-no-slide.mp4), [전환 프레임](captures/2026-10-28-feed-home-no-slide/transition-strip.png), [자동 홈 도착](captures/2026-10-28-feed-home-no-slide/home-after-auto.xml). 기존 영상/캡처와 다른29개 기록 보존. P2 1건/P3 7건 유지.


## 홈 전환 깜빡임 수정 · 2026-10-28

- 이전 Note9 녹화에서 홈 한 프레임 선노출→완료 화면 복귀→재등장을 확인했다. progress=1 상태로 새 화면을 공개한 뒤 layout effect에서0으로 초기화한 순서 오류다. ScreenSwap reveal에서 먼저0으로 초기화하고 그 뒤 화면을 공개한다. 준비된 홈을 불투명하게 유지하고 canvas 배경을 가진 이전 화면만 fade-out하여 이중 opacity의 밝기 하강도 제거했다. 가로 이동 제거와 이미지 준비 후 전환은 유지.
- lint/typecheck·웹45경로 export·브라우저7건 통과. Note9 설치 해시 bcf8befdb4ca79d77ef6efd540534fbcded69f45154fb08419ef0557369f23a8 일치. [매니페스트](updates/2026-10-28-feed-home-no-flash/apk-manifest.json), [검사](updates/2026-10-28-feed-home-no-flash/browser-results.json).
- [새 영상](captures/2026-10-28-feed-home-no-flash/note9-no-flash.mp4), [전환 프레임](captures/2026-10-28-feed-home-no-flash/transition-strip.png), [자동 홈 도착](captures/2026-10-28-feed-home-no-flash/home-after-auto.xml). 원본/이전 캡처·영상 및 다른29개 기록 보존. P2 1건/P3 7건 유지.

- 추가 네이티브 프레임 검증: 동일ROI를60fps로 샘플링한 홈 전환4.400–5.133초45샘플에서 밝기1→54 단조 증가, 프레임 간 하락0건. 이전의 순간 선노출(+58)→복귀(−58)는 새 녹화에서 관찰되지 않았다. [수치 근거](updates/2026-10-28-feed-home-no-flash/native-frame-verification.json), [상세 프레임](updates/2026-10-28-feed-home-no-flash/native-transition-detail.png). 이는 녹화 샘플의 해당 전환 검증이며 전체 성능 판정은 아니다.


## 홈 탐색 바 높이·하단 간격 조정 · 2026-10-28

- 사용자 승인으로 홈 경로의 앱 탐색 바 하단 패딩16dp를 추가해56→72dp로 높였다. 대표 카드 화면의 스크롤 끝 패딩은24→8dp, 다른 카테고리/그리드 패딩과 다른 경로의 바 높이는 유지. 카드·제목·이미지/모션·Android 안전 영역 유지.
- 같은 Note9 수정 전후 초기 위치 비교: 앱 바 bounds[0,1947][1080,2094]→[0,1905][1080,2094], 마지막 카드[42,1471][1038,1807] 동일. 카드와 바의 간격140→98px(53.33→37.33dp), 하단 시스템 영역126px 동일. [검증](captures/2026-10-28-home-nav-spacing/layout-verification.json), [수정 전](captures/2026-10-28-home-nav-spacing/before-home-hot-featured.png), [수정 후](captures/2026-10-28-home-nav-spacing/home-hot-featured.png).
- lint/typecheck·웹45경로 export·기존 홈 동작8건 통과(정방향/역방향/빠른 카테고리 전환, 모션 줄이기, 작은 화면 스크롤, 리사이즈). BUILD SUCCESSFUL in 1m 54s,225개 소스/빌드 파일 해시 일치, Note9 설치 SHA256 ab3f7687f09dd98870297d707cba01cd7a59007aeb5c953d16171ad36d3b1d54 일치. [설치본](updates/2026-10-28-home-nav-spacing/apk-manifest.json), [검사](updates/2026-10-28-home-nav-spacing/browser-results.json).
- 기존 HTML의 홈 대표 카드 상태만 새 증거로 갱신. 이전 캡처·다른29개 상태 기록과 P2 1건/P3 7건 유지. 다른 화면을 새 빌드로 재검토한 결과는 아니다.


## 로그인 로딩·원형 완료 체크 모션 · 2026-10-28

- 사용자 요청으로 피드 ReadyMark를 CompletionMark로 추출하여 재사용했다. 피드80dp·중립색·180ms지연/480ms그리기 유지, 로그인48dp. SignInButton phase(idle/loading/success)는 요청 소유자가 제어한다. 향후 인증 요청 시작/성공 응답에서 loading/success로 연결하면 되고 성공 표시 후 홈 이동을 실행한다.
- 이번에는 /sign-in?preview=motion에서만1100ms 가상 응답→320ms 버튼 원형 축소/체크→1100ms 완료 표시 후 이미지 준비를 기다려600ms 홈 전환. /sign-in?preview=complete는 촬영용 완료 상태 유지. 일반 /sign-in은 기존 이메일/비밀번호 검증 및 인증 미연결 안내 그대로이며 로그인 성공을 가장하거나 자격 정보를 저장/전송하지 않는다.
- lint/typecheck·웹45경로 export·브라우저16건 통과(신규 로그인4, 피드7, 기존 community5). BUILD SUCCESSFUL in 1m 17s,227개 소스/빌드 파일 해시 일치, Note9 설치 SHA256 9363c23068f9078ed01119bb5217f50473701bb34c40d9f5f65be0270c7e66f9 확인. [매니페스트](updates/2026-10-28-sign-in-motion/apk-manifest.json), [검사](updates/2026-10-28-sign-in-motion/browser-results.json).
- [Note9 실제 모션 미리보기 영상](captures/2026-10-28-sign-in-motion/note9-sign-in-motion.mp4), [완료 상태](captures/2026-10-28-sign-in-motion/sign-in-complete.png), [버튼 배치 검증](captures/2026-10-28-sign-in-motion/layout-verification.json), [미리보기 후 홈](captures/2026-10-28-sign-in-motion/home-after-preview.xml). 원본/이전 캡처·다른29개 기록과 P2 1건/P3 7건 유지. 실제 로그인 서버 연동은 미검증이다.


## 로그인 직후 지연 확인 · 2026-10-28

- 앱 소스227개와 설치 APK SHA256를 대조했고 같은 버전이다. 제품 코드는 수정하지 않았다. Note9 전용 ADB5038에서 로그인 미리보기3회 무녹화 계측과1회 녹화 대조를 수행했다.
- 기존 원본160프레임과 HTML용70프레임의 PTS를 비교했다. 로딩 시작2.51~3.3초 구간 원본47프레임의 간격 중앙값16.789ms/최대18.811ms, HTML은19프레임/약42.126ms로 시간 해상도가 낮아졌다. 원본 스피너는 첫 표시 후 프레임마다 변화하여 이 영상에서 시작 직후 정지했다고 단정한 이전 설명을 정정한다.
- 무녹화 gfxinfo3회의 p99 구간은 각각16/44/24ms였다. 2회에서 jank가 집계됐고 그중 한 회의 초기 수집 프로파일은36.1/39.6ms로 기기 쪽 간헐적 지연도 관찰됐다. 녹화 대조는 p99 28ms. Android10에서 PROFILEDATA는 회당2개 관리 UI 프레임만 기록하여 전체 모션이나 정확한 탭→최초표시 지연/JS·GPU 원인은 단정하지 않는다.
- HTML 영상은 재인코딩 없이 원본 프레임/PTS가 모두 일치하는 remux로 교체했다. [이전 압축 영상](captures/2026-10-28-sign-in-motion/note9-sign-in-motion.mp4), [원본 시간 보존 영상](captures/2026-10-28-sign-in-motion/note9-sign-in-motion-original-timing.mp4), [측정 결과](updates/2026-10-28-sign-in-onset-check/findings.json), [원시 gfxinfo](updates/2026-10-28-sign-in-onset-check/run-2-gfxinfo.txt). 다른29개 화면·원본·이전 캡처·P2/P3 집계는 유지했다.
- 방법 참고: [Android dumpsys](https://developer.android.com/tools/dumpsys#gfxinfo), [Android slow rendering](https://developer.android.com/google/play/vitals/render).


## 로그인 직후 렌더링·눌림 복원 수정 · 2026-10-28

- 확인한 코드 경로: 화면 최상위 phase 변경이 전체 폼을 다시 렌더링하고, 로딩 SVG/Circle을 탭 후 새로 마운트하며 라벨 폭/자식 수를 변경했다. native disabled 변경은 공통 MotionPressable의 pressed=0 초기화로 복원 spring을 끊었다.
- 수정: SignInAction에 요청 상태를 국한하고 버튼/IME 제출을 같은 busy guard로 연결했다. idle/loading 내용을 탭 전에 고정 배치하고120ms opacity handoff로 전환한다. native는 pointerEvents·접근성 disabled·phase guard로 입력을 차단해 release spring을 유지하고, web은 disabled prop을 유지한다. 공통 motion/피드 체크·이미지 준비 후 홈 전환·Android 안전 영역은 그대로다.
- 한 쌍의 atrace에서 입력 처리 이후 첫400ms의 Record View#draw 최대6.309→0.960ms, 첫 DrawFrame 시작113.844→76.411ms를 관찰했다. 전체 입력→디스플레이 지연이나 분포 개선의 증거로 확대하지 않는다.
- 최종 설치본 무녹화3회 PROFILEDATA 초기 최대104.97/28.16/21.11ms. 첫 회에는66.67ms scheduling 지연이 포함돼 간헐적 지연은 남는다. 회당2개 managed frame뿐인 Android10 자료이며 이 수정으로 모든 jank/60fps를 보장하지 않는다. [전후 계측·한계](updates/2026-10-28-sign-in-onset-fix/findings.json).
- lint/typecheck·웹45경로·브라우저18건 통과(IME 공통 제출, 사전 마운트된 로딩 노드 유지, 배치, reduced motion, 기존 로그인 검증/피드 회귀 포함). BUILD SUCCESSFUL in 40s, 소스/빌드227개 해시 및 설치 APK SHA256 e56928fc8e13684f343633f578ab2f577bf8ac071057c46e7d20ca1f743218c4 일치. [검사](updates/2026-10-28-sign-in-onset-fix/browser-results.json), [설치본](updates/2026-10-28-sign-in-onset-fix/apk-manifest.json).
- [새 Note9 영상](captures/2026-10-28-sign-in-onset-fix/note9-sign-in-onset-fix.mp4)은 원본150프레임과 PTS가 모두 일치하는 stream-copy remux다. [수정 전 영상](captures/2026-10-28-sign-in-motion/note9-sign-in-motion-original-timing.mp4), [새 정지 캡처](captures/2026-10-28-sign-in-onset-fix/sign-in.png), [폼 위치 유지](captures/2026-10-28-sign-in-onset-fix/layout-verification.json). 실제 인증은 미연결이며 명시적 모션 미리보기만 촬영했다. 기존 캡처/다른29개 화면 및 최초 P2/P3 집계 유지.


## 로그인 로딩 원 슬라이드·완료 원 눌림 · 2026-10-28

- 사용자 요청으로 SignInButton만 수정했다. 사전 배치된 로딩 원이 가운데에서 왼쪽 자리로360ms 이동하고, 문구가 오른쪽으로 자리 잡는다. 기존120ms opacity 교체를 슬라이드와 함께 바꿨다. 완료 체크는 공용 컴포넌트를 유지하며 로그인 전용 wrapper가380ms 뒤140ms 동안 세로82%/가로104%·아래2dp로 눌린 뒤 spring으로 복원한다. reduced motion에서는 이동/압축/회전을 생략한다.
- 공유 CompletionMark와 피드·홈 전환은 수정하지 않았다. 로그인 요청 상태 분리·사전 마운트·중복 차단·키보드 공통 제출·Android 안전 영역 유지. 일반 로그인은 여전히 인증 미연결 안내이고 영상은 명시적 모션 미리보기다.
- lint/typecheck·웹45경로 export 통과. 브라우저19건 중 최초18건 통과, 기존 피드의 중간 opacity 구간 확인1건은 시간 창을 놓쳐 재검통과했다. 새 슬라이드 이동·압축/복원·reduced motion 검사가 포함된다. [초회 검사](updates/2026-10-28-sign-in-slide-press/browser-results-initial.json), [재검](updates/2026-10-28-sign-in-slide-press/browser-results-recheck.json), [검증 요약](updates/2026-10-28-sign-in-slide-press/verification.json).
- BUILD SUCCESSFUL in 1m 6s,227개 소스/빌드 해시와 설치 APK SHA256 5ca0963594d212d2d77c6fab975dfb8386890fae4d9bec9ddde51bece3981837 일치. [설치본](updates/2026-10-28-sign-in-slide-press/apk-manifest.json). [새 Note9 영상](captures/2026-10-28-sign-in-slide-press/note9-sign-in-slide-press.mp4)은 원본186프레임과 시간 정보를 모두 보존한 remux다. [수정 전 영상](captures/2026-10-28-sign-in-onset-fix/note9-sign-in-onset-fix.mp4), [폼 배치 유지](captures/2026-10-28-sign-in-slide-press/layout-verification.json). 이전 캡처·다른29개 기록·P2/P3 집계 유지. 이번에는 프레임 지연을 새로 계측하지 않았고, 이전105ms 예외는 과거 빌드의 결과다.


## 완료 체크 원형 유지·자동 버튼 눌림 정정 · 2026-10-28

- 사용자 정정으로 세로82%/가로104% 찌그러짐과 아래2dp 이동을 되돌렸다. 로그인 전용 wrapper는 원형/중심을 유지하고 전체scale1→0.9→1·opacity1→0.88→1로 버튼처럼 자동 눌림/복원한다. 체크가 그려진 뒤600ms 시점에120ms 눌리고 overshootClamping spring으로 복원한다. reduced motion에서는 움직임을 생략한다.
- 로딩 원의 가운데→옆 슬라이드, 공유 CompletionMark/피드, 폼 상태 분리·사전 배치, 중복 실행 차단·키보드 제출, 이미지 준비 후 홈 이동·Android 안전 영역 유지. 실제 인증은 미연결이고 명시적 모션 미리보기만 촬영했다.
- lint/typecheck·웹45경로·브라우저12건 통과. 원형비율 유지·세로이동 없음·축소 후 원복·reduced motion·기존 로그인 검증/취소 흐름을 확인했다. [검증](updates/2026-10-28-sign-in-round-press/verification.json), [검사 결과](updates/2026-10-28-sign-in-round-press/browser-results.json).
- BUILD SUCCESSFUL in 1m 3s, 소스/빌드227개 및 설치 APK SHA256 cdb1cb1b5b8913f5d552acc8621db577cc9bfa2631dbdc1cd6e106fbe13ceca8 일치. [설치본](updates/2026-10-28-sign-in-round-press/apk-manifest.json). [새 Note9 영상](captures/2026-10-28-sign-in-round-press/note9-sign-in-round-press.mp4)은 원본168프레임과 시간 정보를 모두 보존했다. [이전 영상](captures/2026-10-28-sign-in-slide-press/note9-sign-in-slide-press.mp4), [배치 유지](captures/2026-10-28-sign-in-round-press/layout-verification.json). 이전 캡처·다른29개 화면과 최초 P2/P3 집계 보존. 이번 빌드의 프레임 시간은 새로 계측하지 않았다.


## 홈 탭 선택 강조 · 2026-10-29

- 사용자 승인으로 선택 탭 아래24×2dp 밑줄을 추가했다. 선택600/opacity1을 유지하고 비선택500/opacity를0.5→0.68로 높였다. Reanimated200ms 이동, 모션 줄이기 즉시 정착. 카테고리 이모지는 추가하지 않았다.
- 기존48dp 탭 행·44dp 터치 영역·카테고리 전환·카드·탐색 바·Android 안전 영역 유지. 동일 Note9 직전/수정 후9개 앵커 bounds 일치: [배치 검증](captures/2026-10-29-home-tab-indicator/layout-verification.json). 다른 화면의 제품 스타일은 수정하지 않았다.
- lint/typecheck·웹45경로·브라우저11건 통과(신규 밑줄3건과 기존 카테고리8건). [검증](updates/2026-10-29-home-tab-indicator/verification.json), [브라우저 결과](updates/2026-10-29-home-tab-indicator/browser-results.json).
- BUILD SUCCESSFUL in 58s, 소스/빌드227개 및 Note9 설치 SHA256 4b27ea4a1b658f9b668c33e21ba35b1a409f537df4410c7622f286ec3cb7c74e 일치. [설치본](updates/2026-10-29-home-tab-indicator/apk-manifest.json). [실제 탭 영상](captures/2026-10-29-home-tab-indicator/note9-home-tabs.mp4)은102개 프레임·시간 정보를 보존했다. 프레임 시간 성능은 새로 측정하지 않았다.
- 홈 대표 카드 캡처만 갱신했다. [동일 기기 수정 직전](captures/2026-10-29-home-tab-indicator/before-home-hot-featured.png), [이전 비교 캡처](captures/2026-10-28-home-nav-spacing/home-hot-featured.png)와 나머지29개 화면 기록 및 최초 P2/P3 집계는 보존했다.


## 탭 위치 고정·스크롤용 샘플 기사 · 2026-10-29

- 선택에 따라 스포츠/세계 탭 목록·폭을 교체하던 분기와 ScrollView key 및 강제202dp스크롤을 제거했다. 기존6개 탭 목록/폭/순서를 고정하고 밑줄·대비·카드·안전 영역은 유지했다.
- 과학·건강 각각8개, 비즈니스·문화 각각4개 기사. 기존 첫기사 유지, 새14개 가상기사에 [샘플]/Briefly 샘플/가상기사설명을 명시하고 상세 라우트에 연결했다.
- lint/typecheck·웹59경로·브라우저13건 통과. 스포츠→과학 동일 탭 bounds, 과학 마지막 샘플기사 상세 진입 검증. [검증](updates/2026-10-29-home-tabs-stable/verification.json).
- BUILD SUCCESSFUL in 44s 및 설치APK해시 a1d2152dfe3390af8d2a461522095a22f6501bcee8c4997a5242070b51455e0b 일치. [Note9 실제 전환·스크롤 영상](captures/2026-10-29-home-tabs-stable/note9-home-tabs.mp4), [과학 스크롤](captures/2026-10-29-home-tabs-stable/science-after-scroll.png). 원본200프레임·시간 보존. 이전 캡처·영상 및 다른29개 비교 기록과 최초 P2/P3집계 유지. 프레임시간 재계측 없음.


## 모든 카테고리 기사 확장 · 2026-10-29

- 인기·최신·세계·스포츠·과학·건강·비즈니스·문화에 각각8개 기사. 기존 상단 레이아웃·탭 고정·안전 영역 유지, 후속 목록을 추가했다.
- [샘플]/Briefly 샘플 표시를 제거하고 제목·요약·이미지를 다양화했다. 실제 보도 수집이 아닌 로컬 가상 편집 fixture이며 상세 라우트가 연결된다.
- lint/typecheck·브라우저21건 통과. 모든8개 카테고리의 고유 기사8개·스크롤·마지막 기사 상세 진입 검증. [검증](updates/2026-10-29-home-category-fixtures/verification.json).
- BUILD SUCCESSFUL in 1m 12s 및 설치APK SHA256 926e6126401131c39e2135c98fa6dcd0dda94555f66a26218d44c4c9584764c8 일치. [Note9 영상](captures/2026-10-29-home-category-fixtures/note9-home-tabs.mp4), [스크롤 캡처](captures/2026-10-29-home-category-fixtures/science-after-scroll.png). 이전 캡처·영상과 다른29개 비교 기록 및 최초 P2/P3 집계 보존. 프레임시간 재계측 없음.


## 인기 그리드 두 열 폭 균등 보정 · 2026-10-31

- CNN·BBC 카드의 width164/flexShrink1을 flex1/minWidth0으로 변경했다. 카드2개가 가용 폭을 균등 분배하며 위아래 가로 카드의 좌우 경계와 일치한다. 높이270dp·간격12dp 유지. 제품 수정 파일은 client/src/app/index.tsx 한 개다.
- lint/typecheck·웹80경로·브라우저2건(375dp/412dp 정렬·간격·높이·상세 진입) 통과. BUILD SUCCESSFUL in 2m 14s. 소스/빌드227개 해시 및 설치 APK SHA256 c5913d1f74d34fdc552ee8edf1e1208d6e62a9ff2538b7f8ba4545434cbf926f 일치. [검증](updates/2026-10-31-home-grid-width/verification.json), [설치본](updates/2026-10-31-home-grid-width/apk-manifest.json). 기존 lockfile의 peer/dev 메타데이터 차이는 유지했고 패키지 버전은 바꾸지 않았다.
- [새 Note9 캡처](captures/2026-10-31-home-grid-width/home-hot-grid.png), [수정 직전](captures/2026-10-31-home-grid-width/before-home-hot-grid.png), [이전 캡처](captures/home-hot-grid.png), [배치 검증](captures/2026-10-31-home-grid-width/layout-verification.json). 헤더/탭/위아래 카드/하단 탐색 위치 일치. 다른29개 화면 기록·원본·기존 캡처는 보존했다.
- 기존 P3 두 열 카드 정렬 문제1건 해결. 현재 남은 사항 P2 1건/P3 6건. 최초 P2 1건/P3 7건은 이력으로 보존한다. 신규 성능 계측과 iOS 검증은 수행하지 않았다.
