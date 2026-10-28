# 카드 10장 슬라이드 검증 — 2026-10-27

추천·팔로잉 피드를 각각 고유한 기사 10개로 늘렸다. 기존 기사·사진·상세 경로를 재사용했고, 첫 카드의 배치와 카드 구성은 유지했다.

이전 구현은 선택을 먼저 바꾼 뒤 34px 스프링 효과를 주었다. 현재 구현은 절대 카드 위치를 Reanimated 공유 값으로 관리한다. 현재 카드와 이웃 카드가 함께 수평 이동하고, 320ms 전환 완료 후 선택을 갱신한다. 동시에 표시하는 전면 카드는 최대 3개다.

좌우 버튼, 스와이프, 웹 방향키는 같은 선택 규칙을 사용한다. 양끝은 순환하지 않는다. 짧은 드래그는 200ms에 복귀하며 세로 제스처는 선택을 바꾸지 않는다. 전환 중 연타와 읽기 버튼의 키보드·접근성 실행을 막는다. 동작 줄이기를 켜면 전환을 즉시 적용한다.

## 변경 파일

- `client/src/ui/FeedDeck.tsx`: 연속 수평 이동, 이웃 카드 유지, 전환 잠금, 접근성 처리.
- `client/src/data/feed-catalog.ts`: 추천·팔로잉 각 10개 목록.
- `client/test/feed.test.ts`: 10개 왕복 이동과 경계 검사.
- `client/test/browser/feed.spec.ts`: 실제 중간 프레임, 연타, 키보드 읽기, 제스처, 기사 연결 검사.

새 의존성을 추가하지 않았다. 데이터는 기존 시안 예시 기사이며 서버 추천 연동을 추가한 것은 아니다.

## 검증

- `npm run lint`, `npm run typecheck`: 통과.
- `npm test`: 12개 통과.
- `npx playwright test test/browser/feed.spec.ts`: 6개 통과. 새 Expo 웹 export에서 실행.
- 375×812 웹 캡처 6개: 페이지 오류 0개, 가로 넘침 0개.
- 실제 APK 빌드·설치 및 Note9 검증: [설치 정보](native/apk-manifest.json), [동작 기록](native/interaction-audit.json).
- 실제 Android 영상: [feed-carousel-native.mp4](native/feed-carousel-native.mp4).

네이티브 사진은 원본 1080×2220이며 파일을 자르거나 크기를 바꾸지 않았다. Android 상태 표시줄과 시스템 탐색 막대도 포함한다. 갤러리는 표시 너비만 조절한다.

## 시안 측정 범위

저장된 Figma 원본을 다시 변경하거나 추출하지 않았다. 같은 크기 375×812 보조 웹 캡처와 고정 원본을 기존 compare.py 기본 임계값 30으로 비교했다.

| 첫 화면 | 이번 | 이전 | 가장 낮은 구역 |
| --- | --- | --- | --- |
| 추천 | 90.3% | 90.3% | 82.0% |
| 팔로잉 | 88.9% | 88.9% | 79.0% |

이 값은 네이티브 화면의 점수가 아니다. 기존 Mimikyu 99% 시각·구조 기준 미달 상태는 유지되며, 이번 동작 변경의 완료와 구분한다. 신규 카드 상태에는 일대일로 대응하는 Figma 프레임이 없다.

API 확인: [Expo SDK 58 Reanimated](https://docs.expo.dev/versions/v58.0.0/sdk/reanimated/), [withTiming](https://docs.swmansion.com/react-native-reanimated/docs/animations/withTiming/), [scheduleOnRN](https://docs.swmansion.com/react-native-worklets/docs/threading/scheduleOnRN/).
