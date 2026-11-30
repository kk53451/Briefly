# 검수 기록

2026-10-24 / Windows 로컬 Edge(Playwright headless), 저장소 Pretendard 로딩, 320×844·390×844 모바일 및 1440×1100 비교 보드.

## 확인 결과

| 항목 | 결과 | 근거 |
|---|---|---|
| 실에셋 검토 | 화면50개와 핵심 컴포넌트10개 시각 확인, 주요 원본375×812 확대 확인 | review/ contact sheets, ASSET_REVIEW.md |
| 모드/모바일 폭 | 9종 화면 × 라이트/다크 × 320/390 =36 조합에서 가로 넘침·깨진 이미지·고정색 SVG 획 없음 | qa-results.json layout |
| 비교 보드 모바일 | 로고 보드320px 가로 넘침 없음 | layout의37번째 항목, logos-mobile.png |
| 의미색 대비 | 46쌍 통과: 일반 텍스트4.5:1 이상, 필요한 컨트롤/진행선3:1 이상 | qa-results.json contrast |
| 읽기/듣기 대응 | 홈→첫 이슈→구간 듣기→두 번째 구간→도서관 읽기 복귀 | verify.cjs flows |
| 근거/저장 | 출처에서 저장→저장 목록→새로고침 후 유지 | 브라우저 격리 컨텍스트 localStorage |
| 검색 | 도서관 검색1건, 없는 검색어는 결과 없음 안내 | verify.cjs |
| 설정 | 다크 전환과22px 본문 적용 | read-dark-large-text.png |
| 미니와 확대 본문 | 320px/22px 읽기 끝의 출처·저장·다음 행동이 미니 플레이어 위에 보임 | reading-end-large-320.png |
| 로고 비교 | 후보 담기·후보 필터·흑백 반전, SVG 다운로드 경로 | logos-desktop.png / logos-mobile.png |
| 실행 오류 | 최종 검수에서 페이지 JS 오류·HTTP400 이상0건 | qa-results.json errors |

비교 페이지의 ‘B 후보 담음’ 캡처는 자동 검수의 격리된 브라우저 상태다. 사용자 선택이나 확정이 아니다. 실제 사용자가 보는 브라우저의 후보 메모와 분리되어 있다.

## 실제로 수정한 시각 문제

원본 아이콘의 색 표기가 hex뿐 아니라 `white` 문자열인 경우가 있었다. 이를 남기면 라이트 검색·뒤로 아이콘과 다크 흰 재생 버튼의 아이콘이 사라져 보였다. 모든 사용 아이콘의 단색 stroke/fill을 currentColor로 바꾸고 다시 렌더했다. 원형은 유지했다.

본문은18px, 기본행간약31px로 확인했다. 320px/22px에서도 한국어 어절을 우선해 줄바꿈하고 긴 단어는 넘치지 않게 했다. fixed mini/player 아래 마지막 행동이 가려지지 않도록 하단 여백을 확인했다. 상태 갱신 후 키보드 포커스가 같은 제어에 남도록 복원하며, 화면 이동 시 제목에 포커스를 옮긴다.

가장 낮은 검사 대비는 라이트 player.track/background **3.05:1**이다. 작은 보조 본문은 라이트 배경에서 **6.42:1**, 다크 표면에서 **8.23:1**이다. 흐린 자막·임의 이미지 색 추출은 적용하지 않았다. 개별 장식 구간 그림은 인터랙티브 상태를 대신하지 않는다.

## 로고 시각 검토

모든 심벌은100×100이며 단색·반전·16/24/48/64px와 앱 아이콘에서 비교했다. 모든 워드마크는 path 윤곽선이다. A/D/F는 작은 면이 비교적 잘 남고, B는 점 간격, C는 선 간격, E는 기능 아이콘처럼 보이는 점이 다음 반복의 검토 대상이다. 어떤 안도 승인하지 않았다. SVG defs/use의 ID는 여러 인라인 적용 예시에서 충돌하지 않도록 각 인스턴스에서 구분한다.

## 캡처

- [화면 비교 보드](previews/screens-desktop.png), [시스템](previews/system-desktop.png), [키트 대응](previews/reference-desktop.png)
- [홈 라이트](previews/home-light-390.png), [홈 다크](previews/home-dark-390.png)
- [읽기 라이트](previews/read-light-390.png), [읽기 다크](previews/read-dark-390.png)
- [플레이어 라이트](previews/player-light-390.png), [플레이어 다크](previews/player-dark-390.png)
- [미니 라이트](previews/mini-light-390.png), [미니 다크](previews/mini-dark-390.png)
- [6개 로고 전체](previews/logos-desktop.png), [모바일 흑백 반전](previews/logos-mobile.png)

## 한계

실제 기사·출처 정확성, 음원·오디오 동기화·백그라운드 재생, 네이티브 safe area, 실기기 터치, 스크린리더,200% OS 텍스트 스케일, 상표·브랜드 고유성은 이번 검수 대상이 아니다. 대비 계산과 브라우저 검수만으로 전체 접근성 적합을 선언하지 않는다. 가상 콘텐츠와 타이머를 실제 서비스 연결로 표시하지 않았다.

## 재실행

서버8771 실행 후 Node의 Playwright가 있는 환경에서 `node tools/verify.cjs`를 실행한다. `BRIEFLY_NODE_MODULES`는 의존성 디렉터리, `BRIEFLY_BROWSER_CHANNEL`은 기본 `msedge`를 바꿀 때만 지정한다. 자세한 경로와 생성 명령은 README에 있다. 검수는 별도 브라우저 컨텍스트이므로 사용자의 저장/후보 선택을 변경하지 않는다.
