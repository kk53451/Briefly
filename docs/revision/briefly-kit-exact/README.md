# Briefly · 키트 원본 재현과 계측

2026-10-24 · **15프레임 픽셀 기준 통과 / 한국어 디자인 시스템 초안 / 로고 미확정**

사용자의 “실제 비율과 효과까지 동일하게” 지시에 따라 이전 시안을 보존하고 만든 별도 원본 재현 연구다. Mimikyu를 설치해 원본 프레임과 실제 브라우저 렌더를 수치로 비교했다. 8개 화면 유형, 15개 라이트·다크 프레임을 HTML 텍스트·CSS 레이어·원본 SVG 아이콘·실제 사진으로 구성했다.

## 보기

```powershell
node docs/revision/briefly-kit-exact/serve.cjs 8773
```

- [원본과 1:1 비교](http://127.0.0.1:8773/): 화면·테마 전환, 50% 겹침 비교.
- [플레이어 구현](http://127.0.0.1:8773/app.html?screen=player&theme=light)
- [수치와 남은 차이](REPORT.md), [효과/컴포넌트 계약](DESIGN_SYSTEM.md)
- [의미 토큰과 출처](tokens.json), [실제 비교실 캡처](previews/kit-exact-comparison.png)
- [원본 Figma 계약](designs/figma-data.json), [최신 측정 JSON](measurements-hidpi.json)
- [새 로고 6안과 디자인 시스템](../briefly-system/README.md): 선택되지 않았으며 확정 로고가 아니다.

원본 영문·사진을 유지한 이유는 문구/이미지 변경에 따른 차이를 레이아웃 오차와 섞지 않기 위해서다. 이 검증 화면 자체가 Briefly의 최종 정보 구조라는 뜻은 아니다. 회차 → 이슈 읽기 → 구간 듣기 → 출처 → 저장 흐름은 유지하며, 원본 재질을 한국어 시안에 이식할 때 별도 검증한다.

## 파일과 작업 경계

- `app.*`: 실제 HTML/CSS/SVG 구현. 화면 PNG를 배경으로 붙이지 않는다.
- `index.html`: 측정용 비교실. 원본 PNG 표시는 비교실과 designs/reference-capture.html에 한정.
- `designs/figma-data.json`: Figma에서 추출한 15개 프레임의 변경하지 않는 계약.
- `designs/figma-rest-contract.json`: 같은 값을 Mimikyu REST 스타일 필드로 정규화한 파생 파일.
- `tools/build.cjs`: 계약에서 벡터 파일과 브라우저용 data.js 생성.
- `tools/screenshot.windows.ts`, `verify.windows.ts`: Mimikyu 스크립트의 런타임 경로·로컬 URL 어댑터. 비교·검증 기준은 유지.
- `tools/measure.py`: 원본 compare.py 실행 및 노드 ID 기반 좌표 비교.
- `screenshots/`, `diffs/`, `verification/`: 실제 캡처, 영역별 차이, 원본 구조 검증 로그.

브라우저에서 미니→전체 플레이어 이동, 재생/일시정지의 시각 상태, 설정 테마 전환, 비교 원본 동기화, 겹침 켜기/끄기를 확인했다. 오디오는 연결하지 않았다. IAB에서 소스 URL 없는 MutationObserver 오류 1건이 관찰되어 `verification/browser-interactions.json`에 남겼으며 콘솔 무오류로 보고하지 않는다.

Node 22+의 TypeScript strip 기능과 설치된 Playwright를 사용한다. 이 PC의 번들 Python/Node 경로는 기존 작업 환경과 동일하다. 앱 서버는 127.0.0.1에만 바인딩한다. Flutter·백엔드·DB·배포는 수정하지 않았다.

## 현재 이어 작업할 곳

[Briefly 디자인 시스템 0.1](../briefly-system/README.md). 원본의 글꼴·투명도·외곽 stroke·반사 블러 경계까지 수정하고 같은 렌더러를 한국어 화면에 적용했다. 보정 계약과 측정 조건은 REPORT에 명시했다. 이전 중단 기록을 현재 상태로 사용하지 않는다.
