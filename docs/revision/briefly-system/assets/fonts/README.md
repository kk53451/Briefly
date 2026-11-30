# Briefly 디자인 원본 폰트

| 파일 | 사용처 | 라이선스 |
|---|---|---|
| PretendardVariable.ttf | 디자인 시안과 Kotlin 본문 폰트 생성 | [Pretendard OFL](Pretendard-OFL.txt) |
| NotoSerifKR-Variable.ttf | Kotlin 제목 폰트 생성 | [Noto Serif KR OFL](NotoSerifKR-OFL.txt) |
| NotoSerifKR-Bold.otf | 과거 디자인 시안과 로고 렌더링 | [Noto Serif KR OFL](NotoSerifKR-OFL.txt) |
| JetBrainsMono-Variable.ttf | BI 시안의 고정폭 글꼴 | [JetBrains Mono OFL](JetBrainsMono-OFL.txt) |

Kotlin 앱은 생성된 정적 폰트를 패키징합니다. 원본에서 다시 만들 때는 Python에 fontTools를 설치한 뒤 [build_fonts.py](../../../../../native-android/tools/build_fonts.py)를 실행합니다.

## Noto Serif KR Variable

- Source: https://github.com/google/fonts/tree/main/ofl/notoserifkr
- Download: https://raw.githubusercontent.com/google/fonts/main/ofl/notoserifkr/NotoSerifKR%5Bwght%5D.ttf
- Retrieved: 2026-10-25
- Weight axis: 200–900; Korean editorial UI uses 500.
- License: NotoSerifKR-OFL.txt (SIL Open Font License).
- SHA-256: 11f8d5de6f1b79195efba3828aaa2ec95c1178f5ae976fb23c8d53250a9938f3
- Existing outlined A logo assets are unchanged.
