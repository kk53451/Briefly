# Figma 고정 비교 자료

2026-10-27 한국어 React Native / Expo 재구현의 원본이다. [Figma 파일](https://www.figma.com/design/D0l6pgIQRqw9YkdiHLkplv/?node-id=8201-25769)의 다크 프레임 30개를 사용한다.

- `figma-data.json`: Figma Plugin API에서 추출한 프레임·자식 노드·절대 좌표·레이아웃·색·텍스트 스타일·이미지 해시. REST API 응답을 받았다고 가장하지 않는다. 사용 가능한 Plugin API로 읽고 REST 검사기가 읽는 `nodes[id].document` 구조에 저장했다.
- `raw/`: 화면별 원본 속성 스냅샷. 큰 응답은 사전 인코딩한 청크를 복구해 합쳤다.
- `contexts/`: 같은 노드의 Figma design-context 출력. 실제 에셋 URL과 스타일 참조를 보존한다.
- `references/`: 해당 추출과 함께 내보낸 375×812 PNG 30개. `references.json`에 노드 ID·다운로드 시각·크기·SHA-256이 있다. 예전 10월 23일 캡처와 일부 아이콘·표시 상태가 달라, 비교 반복 0/1/2는 모두 이 고정 원본으로 다시 측정했다.
- `prototype-interactions.json`: 추출한 프레임에 등록된 프로토타입 반응. 반응이 없는 곳의 실제 버튼 동작은 앱 요구사항에 맞게 연결했다.

추출 완료 이후 비교 반복에서는 Figma를 다시 조회하지 않는다. 화면 PNG를 앱 배경으로 넣거나 원본 이미지를 수정해 점수를 올리지 않는다. 앱은 RN View/Text/Image/TextInput/ScrollView와 네이티브 제스처로 구성한다. 원본의 사진·표지·아이콘·로고만 실제 에셋으로 사용한다.

앱 에셋 출처: `client/assets/feed-kit/sources.json`, `client/assets/design/podcasts/provenance.json`, `client/assets/design/community/`, `client/assets/figma-article/`. 한글은 기존 저장소의 Pretendard 및 Noto Serif KR 정적 인스턴스를 사용한다. 영어 원본의 Plus Jakarta Sans/Playfair Display와 픽셀이 같다고 주장하지 않는다.

사용자 요구에 따른 차이는 한국어, 추천 피드 양쪽 화살표, 실제 Android 시스템 영역·키보드다. 이 차이도 원본 픽셀 측정에서 빼지 않는다. 현재 Mimikyu의 99% 전체·영역 일치 및 구조 불일치 0개 조건은 미달이다. [실제 기기 중심 비교](../../qa/mimikyu/2026-10-27/index.html)와 [측정 기록](../../qa/mimikyu/2026-10-27/REPORT.md)을 함께 확인한다.
