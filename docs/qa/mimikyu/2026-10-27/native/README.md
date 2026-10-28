# Note9 실제 앱 캡처 · 2026-10-27

이 폴더의 PNG 30개는 Galaxy Note9 `SM-N960N`에서 `com.briefly.preview` release APK를 실행하고 ADB `screencap -p`로 저장한 **1080×2220 원본**이다. 리사이즈·크롭·합성하지 않았다. Figma는 375×812이며, 네이티브 화면과 픽셀 일치를 주장하지 않는다.

- 기기 serial: `280858a469217ece`; private ADB5038, Wi-Fi `192.168.219.101:5556`만 사용했다.
- 물리 화면1440×2960, 현재 Android override1080×2220, density420dpi(2.625px/dp), font_scale1.0, API29.
- 시스템 영역: 위63px, 아래126px. 실제 삼성 상태바·3버튼 내비게이션·오른쪽 Edge 손잡이·한글 키보드를 보존했다.
- S9+, 공유 ADB5037, OS 화면/글자 설정을 변경하지 않았다.

## APK 출처

최종 설치는 R3이며 설치된 base.apk 해시까지 일치했다.

`ba2eaedd1b581cf39086b69864ae62f775945d34b9be0fe2d92421e58c06ba00`

파일: `C:/BrieflyReleaseEvidence/mimikyu-native-final-r3-20261027/briefly-mimikyu-release.apk` (83,855,387 bytes).

캡처는 **R2 24개 + R3 6개**다. [manifest.json](manifest.json)의 각 `result.apkSha256`, `sourceFingerprint`, `build`가 실제 출처를 가리킨다. 전체30장이 같은 APK에서 생성됐다는 뜻이 아니다. R2→R3 실행 코드 변경은 `src/app/comments.tsx`의 키보드 안전 영역 보정뿐이다. 별도 테스트5개와 정적 웹서버 도구의 변경도 manifest에 기록했다.

R3 source fingerprint: `e9f86c7e810a211a2aca013553c33569bff8404387c49d74ed3477b46f6b50e5`.

원본 스냅샷·빌드로그·설치해시·PNG·XML은 각 `C:/BrieflyReleaseEvidence/mimikyu-native-final-r2-20261027/`, `...-r3-20261027/`에 보존했다. 이전 baseline은 별도 `mimikyu-native-baseline-20261027/`에 그대로 있다.

## 실제 동작 확인

- 추천 피드: 오른쪽 버튼→제목 변경, 왼쪽 버튼→원래 제목, 왼쪽 스와이프→다음 제목, 다시 이전 카드 복귀. 각 동작 한 번씩 XML로 검증했다. 성능 반복 측정은 하지 않았다.
- 댓글: 실제 삼성 한글 키보드, ASCII 초안 입력, 보내기 버튼 활성화, 초안 제거, 키보드 닫힘을 확인했다. 저장/서버 게시를 실행하지 않아 테스트 댓글이 남지 않는다. 저장 동작은 별도 브라우저 검사 범위다.
- 키보드 보정: 입력창 아래1277px가 IME위1234px를 침범하던 R2에서, R3은 입력창 아래1214px로 이동해20px 여유가 생겼다. 수정 전 원본은 `prior-r2/`, 수정 후는 `comments-reply-keyboard.png`다.
- 관심 주제·언론사·주제 편집·알림은 UI로 원본 선택을 잠시 준비해 캡처한 뒤 기존 선택을 XML로 확인하며 복원했다. 댓글 공감도 복원했다.
- 최종 소스 typecheck와 변경 파일 lint 통과. R2 전체 lint 통과. 팟캐스트 브라우저 시나리오2개 통과. R3 앱 PID의 AndroidRuntime/ReactNativeJS 오류 로그 없음.

근거: [동작 검사](evidence/interaction-audit.json), [캡처·APK manifest](manifest.json), `evidence/*-state-audit.json`, `evidence/*.xml`.

## 보존한 기존 상태 차이

- 기기 OS는 라이트지만 앱 다크 선택을 유지했다. 원본 프로필의 시스템 선택과 다르다.
- 읽기 설정은 기존 본문16/기본=true, 제목24/기본=true를 보존했다. 원본 제목20/사용자설정=false와 다르다. 현재 UI로 원래24+기본true 조합을 정확히 복원할 수 없어 변경하지 않았다.
- 프로그램 원본에 연결된 음원이 없으므로 재생을 누르면 연결 오류를 알린다. 다른 샘플 음원을 같은 제목으로 재생하지 않는다.

남은 시각 차이(예: 웹 블러 가장자리 색)는 별도 Mimikyu 비교 보고서에서 확인한다. 캡처·기능 통과를 디자인 일치 통과로 해석하지 않는다.
