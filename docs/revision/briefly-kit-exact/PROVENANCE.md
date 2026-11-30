# 설치와 출처

- 요청받은 Mimikyu: https://github.com/3x-haust/Mimikyu
- 설치 커밋: `93a68e80e92358add24a5aa285246a2ddd681d85`
- SKILL.md: `C:/Users/PC/.codex/skills/mimikyu/SKILL.md`
- 실행 스크립트: `C:/Users/PC/.mimikyu/scripts/`
- 공식 skill-installer의 install-skill-from-github.py로 해당 커밋의 skill/mimikyu 설치. 원격 install.sh는 실행하지 않았다.
- Codex가 새 스킬을 목록에서 자동 인식하려면 앱을 재시작한다. 이번 작업에서는 설치된 SKILL.md를 직접 읽어 적용했다.

## 검증 어댑터

Mimikyu screenshot.ts와 verify.ts를 복사해 TypeScript import를 이 PC의 Playwright 런타임으로 연결하고 localhost를 127.0.0.1 및 지정 화면 경로로 바꿨다. 최종 캡처는 기본 Chromium, scale1, PNG, fullPage이다. 중간 Edge/JPEG 실험은 최종 수치와 구분했다. compare.py는 원본 알고리즘을 그대로 실행했다.

원본 verify.ts의 alpha 색 비교·자동 줄바꿈·200자 필터 한계는 REPORT.md에 기록했다. 알고리즘을 느슨하게 바꿔 통과시키지 않았다.

## Figma와 로컬 에셋

- 파일: https://www.figma.com/design/D0l6pgIQRqw9YkdiHLkplv/
- 페이지: 379:15944. 15개 프레임의 읽기만 수행했다. Figma 파일을 생성/수정하지 않았다.
- 원본 PNG, 사진, 커버, 아이콘: `docs/design/assets/news-podcast-ui-kit/`.
- 이미지 해시는 manifest.json의 sourceImageHash로 실제 로컬 파일에 매핑했다.
- SVG는 텍스트/사진이 없는 벡터 노드만 추출했다. 전체 UI 또는 텍스트 스크린샷으로 앱을 대체하지 않았다.
- 도구 응답 크기 제한 때문에 프레임별 LZW 전송 파일을 남겼다. tools/extract.cjs로 같은 figma-data.json을 복원할 수 있다.

## 글꼴

- Plus Jakarta Sans: https://github.com/google/fonts/tree/main/ofl/plusjakartasans — v2.071 가변 폰트 채택.
- Playfair Display: https://github.com/google/fonts/tree/main/ofl/playfairdisplay
- Slabo 13px: https://github.com/google/fonts/tree/main/ofl/slabo13px
- 구버전/정적 Plus Jakarta Sans 실험은 비교 기록으로 보존, 기본 UI에는 적용하지 않음. 정적 원본: https://github.com/tokotype/PlusJakartaSans/tree/2.7.1/fonts/ttf
- 각 OFL은 assets/fonts/에 포함했다. SF Pro Text 바이너리는 포함하지 않았다.

과거 탐색 폴더는 삭제하거나 덮어쓰지 않았다. 이 작업에서는 배포·DB·백엔드 변경이 없다.


## 이번 반복에서 확보한 누락 에셋

- SF Pro Text Semibold WOFF2: Apple 공식 `https://www.apple.com/wss/fonts/SF-Pro-Text/v3/sf-pro-text_semibold.woff2`. 참조용 기기 상태 표시줄에만 사용한다. Briefly 브랜드 타이포는 이 폰트에 의존하지 않는다.
- 날씨 아이콘: 동일 원본 파일의 `I8201:25561;1612:16410` 단일 이모지 에셋을 scale4 PNG(64×64, 실제16×16)로 export. SVG export는 컬러 글리프를 검정 사각형으로 반환해 채택하지 않았다. 원본 JSON 계약은 다시 추출하거나 변경하지 않았다. 전체 UI 스크린샷을 앱 에셋으로 사용하지 않는다.
- `assets/weather-source.png` 외의 추가 이미지 생성 도구는 사용하지 않았다. 새 로고는 실제 폰트 윤곽과 SVG 기하로 만들었다.
