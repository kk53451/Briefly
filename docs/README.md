# Briefly 문서와 보존 자료

백엔드와 Flutter 앱의 시작 방법은 루트 README에 있습니다. 이 브랜치의 Kotlin Android 앱은 별도 빌드·검증 안내를 따릅니다. [루트 README](../README.md) · [Kotlin Android 앱](../native-android/README.md)

## 제품 기획 문서

| 문서 | 공유용 Word | 어떤 질문에 답하는가 |
|---|---|---|
| [서비스 기획서](product/service-plan.md) | [기획서 받기](<product/브리플리 서비스 기획서.docx>) | 누구의 어떤 문제를 풀며, 실제 뉴스 한 회차로 무엇을 먼저 검증할 것인가? |
| [기능 명세서](product/functional-spec.md) | [명세서 받기](<product/브리플리 기능 명세서.docx>) | 화면·콘텐츠 제작·파일럿 API에서 어떤 입력에 어떤 결과가 나와야 하는가? |
| [상세 유즈케이스](product/use-cases.md) | [유즈케이스 받기](<product/브리플리 상세 유즈케이스.docx>) | 이용자와 운영자는 어디서 시작해 어떤 순서로 일을 끝내며, 예외가 생기면 무엇을 보게 되는가? |

## 기획에 사용한 기존 파일

| 자료 | 담긴 내용과 적용 범위 |
|---|---|
| [초기 유즈케이스 원본 Word](history/use-cases.docx) · [초기 발전 계획 원본 Word](history/development-plan.docx) | 초기 시나리오 13개와 개발 우선순위. 카카오 로그인 후 온보딩, 분야별 팟캐스트, 북마크 일괄 관리, BigKinds 수집과 Lambda에서 EC2로의 이전 구상 등 당시 요구사항을 담고 있다. |
| [초기 디자인·와이어프레임](design/README.md) · [제품 개편안](revision/README.md) · [디자인 시스템 0.3](revision/briefly-system/README.md) | 초기 화면부터 회차 중심 읽기·듣기로 바뀐 과정, 확정 로고·색·타이포·커버, 한국어 샘플 화면과 디자인 검증 결과. |
| [Android 앱 안내](../native-android/README.md) · [024회 원고](../native-android/app/src/main/assets/audio/edition.json) · [음원 구간표](../native-android/app/src/main/assets/audio/audio-manifest.json) | 현재 브랜치의 사용자 동작, 샘플 이슈·출처 메모, 실제 음원에서 각 이슈가 시작하는 지점. |
| [라디오 신청곡 명세](radio-song-requests.md) · [채널·음원 카탈로그](../native-android/app/src/main/assets/radio/catalog.json) | 공통 편성, 개인 신청 순서, 녹음별 신청 허용 여부, 영상 보관 정책과 사례. |
| [Expo 클라이언트](../client/README.md) · [Flutter 앱](../flutter/README.md) | Expo의 모바일·웹 샘플과 과거 화면 비교 기준, Flutter의 Supabase 기사·헤드라인·통합 팟캐스트 조회 경로. |
| [뉴스 배치](../backend/app/tasks/scheduler.py) · [별도 파일럿 API](../api/README.md) · [실행기 운영 문서](../backend/ORACLE_RUNNER.md) | 기사 수집과 회차 생성, 피드·오디오 발행 단위, 세션과 북마크, 발행 실패 시 재개 조건. |
| [한국어 화면 검증](revision/briefly-system/FINAL_REVIEW.md) · [Expo 실기기 인계](handoff/2026-10-31-ui-qa.md) · [Android 기능 검증](../native-android/qa/validation.md) | 디자인 시안·Expo·Kotlin에 남은 서로 다른 검증 기록. 기기와 빌드, 해당 보고서가 실제로 점검한 기능을 함께 확인한다. |
| [연구·평가 자료](research/README.md) · [노트북 서버 구축 계획](plans/briefly-home-laptop-server-2026-10-28.md) | 중복 기사 묶기·팟캐스트 품질 실험과 운영 인프라 대안. 실험 결과와 계획의 작성 시점을 확인할 수 있다. |

## 설치·기술·보존 자료

| 문서 | 용도 |
|---|---|
| [설치 검증 기록](setup-validation.md) | 현재 README 절차의 실제 검증 결과와 남은 실행 조건 |
| [Kotlin Android UI 성능 가이드](engineering/android-ui-performance.md) | 스크롤·화면 전환 병목 진단, 실기기 전후 비교, 프로젝트별 실험 기록 양식 |
| [DEPRECATED](DEPRECATED.md) | 종료한 구현, 보존 태그, 복구 방법 |
| [디자인](design/README.md) | 와이어프레임 원본, 디자인 결정, 화면 기록 |
| [연구·평가](research/README.md) | 클러스터링 실험, 데이터 감사, 팟캐스트 튜닝 |
| [과거 설계](history/README.md) | 이전 구조와 기술 전환의 의사결정 |
| [현행 검증 도구](../backend/test/README.md) | 테스트 샘플과 대본·오디오 검증 실행법 |

연구·설계 기록에는 작성 당시의 경로와 설정이 포함되어 있습니다.
종료한 구현의 실행 코드는 DEPRECATED 문서에 명시한 태그에서 확인할 수 있습니다.
현재 `backend/`는 Supabase 배치 파이프라인이며, 과거 자료의 동명 FastAPI 폴더와 구분합니다.
