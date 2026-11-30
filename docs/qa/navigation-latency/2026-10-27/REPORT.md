# 화면 전환 지연 개선

## 원인과 변경

화면 전환은 새 화면의 모든 등록 이미지가 `onDisplay` 또는 오류로 완료될 때까지 기존 화면을 유지한다. 깜빡임을 없애기 위해 생긴 실제 대기이며, 화면 밖 이미지도 포함된다. 고정 대기 타이머나 네트워크 다운로드가 원인은 아니다. 앱에 포함된 이미지를 읽고 디코딩하고 네이티브 뷰에 표시하는 작업과 화면 마운트 비용이 함께 들어간다.

34개 이미지에 표시 크기에 맞춘 WebP 사본을 만들었다. 참조 이미지 파일 합계는 40,171,978 → 3,041,958 bytes(92.4% 감소). 원본 PNG 및 Figma 자료는 보존했다. 크기·화질 및 재생성 방법은 [ASSETS.md](ASSETS.md), 개별 수치는 [asset-optimization.json](asset-optimization.json)에 있다.

기존 `ScreenTransition`은 요청 경로가 바뀌는 순간 움직여 이미지 대기 중인 이전 화면에서 모션이 끝날 수 있었다. 이제 `ScreenSwap`이 실제 공개한 경로를 기준으로 움직인다. 화면 유지와 이미지 준비 조건은 그대로다. 카테고리의 300ms 슬라이드, 카드 제스처 및 플레이어 상태는 변경하지 않았다.

## Note9 측정

동일 SM-N960N, 1080×2220, 폰트 배율 1.0, arm64 릴리스에서 홈·팟캐스트·피드·프로필 이동을 3회 반복했다. 각 버전에서 Briefly 프로세스만 재시작했다. 이미지/데이터 캐시는 삭제하지 않았다. C:/BrieflyRelease의 측정 전용 사본에 동일한 `performance.now()` 계측을 넣고, 새 경로의 React 렌더부터 최초 image-ready 콜백까지 기록했다. 원본 저장소와 최종 설치본에는 계측 코드를 넣지 않았다. 같은 경로에서 반복된 콜백은 최초 값만 집계했다.

| 화면 | 표본 수 | 수정 전 평균 | 수정 후 평균 | 감소 |
| --- | ---: | ---: | ---: | ---: |
| 팟캐스트 | 각 3 | 409.7ms | 267.7ms | 34.7% |
| 홈 복귀 | 각 9 | 224.8ms | 203.0ms | 9.7% |
| 피드 | 각 3 | 311.3ms | 245.7ms | 21.1% |
| 프로필 | 각 3 | 354.3ms | 205.0ms | 42.1% |

원시 값: [before-readiness.json](before-readiness.json), [after-readiness.json](after-readiness.json). 이는 입력 전달이나 최종 합성·애니메이션 완료까지 포함한 터치 지연이 아니다. 표본이 작고 순차 측정하므로 일반적인 기기 성능 보장이 아니다. 파일 읽기·디코딩·레이아웃 각각의 시간을 분리한 프로파일도 아니다. 경량화와 모션 배치 수정의 합산 개선이며, 화면 밖 대기 조건은 유지했다. 아직 200ms 전후의 마운트·표시 비용이 남는다.

## 검증과 설치

- TypeScript, ESLint, Expo 웹 내보내기 및 Android 릴리스 빌드 통과.
- 이미지 대기·실패·연속 선택·긴 기사·모션 시작·동작 줄이기 6개 통과.
- 카드·카테고리·모션·플레이어·팟캐스트 회귀검사 37개 중 36개 최초 통과. 나머지 1개는 병렬 검사에서 Playwright 출력 폴더가 공유되어 trace 파일이 사라진 종료 오류였다. 격리한 출력 폴더로 해당 검사 재실행 시 통과했다. 앱 동작 assertion 실패는 없었다. 총 43개 고유 검사 통과.
- 실기기 최종 녹화: [after.mp4](after.mp4), 브라우저 보기용 [after.webm](after.webm). 기존 비교 영상은 직전 r4 설치본의 녹화를 재사용한다. 녹화와 호스트 탭 시각은 정밀 동기화된 지연 측정 자료가 아니다.
- 최종 APK는 83,872,091 → 53,351,866 bytes. 앱 데이터 삭제 없이 설치했다. 설치본 해시를 빌드 결과와 대조했다.
- 최종 SHA-256: `9d825226415b2c15a15f3d8ee266b7a3a9ab6adbb8586d81bc9678ace6e2efc8`.
- [apk-manifest.json](apk-manifest.json), [source-manifest.json](source-manifest.json), [runtime-errors.txt](runtime-errors.txt).
- iOS 실기기 성능은 측정하지 않았다.

Android 증분 빌드에 이전 PNG 생성물이 남아 같은 이름의 WebP와 충돌했다. `C:/BrieflyRelease/android/app/build/generated/res/react/release/drawable-mdpi` 안에서 WebP와 겹치는 이전 PNG 생성물 34개만 제거한 뒤 빌드했다. 원본 에셋은 제거하지 않았다.

측정 전용 소스·빌드·로그는 `C:/BrieflyReleaseEvidence/navigation-latency-20261027/{before,after,final}`에 보관한다. `measure-native.cjs`는 해당 외부 증거 폴더에서 실행한 스크립트 사본이며, 이 문서 폴더에서 직접 실행하는 도구는 아니다.
