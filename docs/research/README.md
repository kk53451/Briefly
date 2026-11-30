# 연구·평가 기록

아래 자료는 작성 당시의 실험 결과입니다. 현재 서비스의 성능·완료 상태를 보증하는 자료로 사용하지 마세요.

- [클러스터링 종합 평가](clustering/EXTENDED_EVALUATION_REPORT.md)
- [클러스터링 실험 보고서](clustering/CLUSTERING_REPORT_2025-11-30.md)
- [노이즈 필터 평가](clustering/NOISE_FILTER_REPORT.md)
- [클러스터링 분석](clustering/analysis_report_2025-11-30.md)
- [결과 JSON과 그림](clustering/)
- [2026-04-27 데이터 서빙 감사](data-serving-audit-2026-04-27.md)
- [2026-04-21 팟캐스트 품질·길이 튜닝](podcast-tuning-2026-04-21.md)
- [이전 파이프라인 실험 가이드](pipeline-experiments.md)

## Android 상호작용 연구

- [X 메인 하단 탭의 재선택·탐색 경로와 최적화 기법](x-android-rea-evidence.md) · [REA 메서드 22개 증거 색인](x-android-rea-evidence.json) · [ART 프로필 검산값](evidence/x-android-12.31.0-art-profile.json)
- [X Android의 스크롤과 화면 전환](x-android-interaction-performance-2026-11-26.md) · [Kotlin 앱 구조](x-android-kotlin-architecture-2026-11-26.md) — 배포본의 정적 분석으로 확인한 구조와 적용 가설
- [Briefly 노트9 실측](../../native-android/qa/note9-tab-deadlines.md) · [120ms 하단 탭 재현 도구](../../native-android/qa/note9-tab-burst-runner.md) · [다른 앱에 적용할 측정법](../engineering/android-ui-performance.md)

옛 실험 스크립트와 알고리즘 구현은 [보존 태그](../DEPRECATED.md)에서 확인할 수 있습니다.
대용량 임베딩 캐시는 현재 master에 포함하지 않습니다.
현행 검증 도구와 뉴스 샘플은 [백엔드 테스트 안내](../../backend/test/README.md)를 따르세요.
