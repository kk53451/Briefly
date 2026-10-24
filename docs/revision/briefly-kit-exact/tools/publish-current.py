from pathlib import Path
import json,hashlib,shutil
r=Path('docs/revision/briefly-kit-exact');ms=json.loads((r/'measurements-hidpi.json').read_text(encoding='utf8'));st=json.loads((r/'verification/structure-current.json').read_text(encoding='utf8'));assert all(m['overall']>=99 and m['regionMin']>=99 for m in ms);assert all(not m['mismatches'] for m in st)
if not (r/'REPORT-dpr1-history.md').exists():shutil.copyfile(r/'REPORT.md',r/'REPORT-dpr1-history.md')
rows='\n'.join(f"| {m['screen']} | {m['theme']} | {m['overall']:.4f}% | {m['regionMin']:.4f}% | 0 |" for m in ms)
corrections=sum(len(x['referenceStyleCorrections']) for x in st)
report=f'''# 원본 재현 최신 측정 보고서

2026-10-24. 사용자가 이전 정체 중단 조건을 해제해 글꼴·효과 차이를 계속 수정했다. **15개 프레임 모두 전체 ≥99%, 9개 영역 각각 ≥99%**. 반올림 전 수치로 판정했다. 한국어·디자인 시스템 적용은 [briefly-system](../briefly-system/README.md)에 별도로 보존한다. 기존 BI 폐기, 새 로고 미선택 상태다.

## 결과

전체 범위 {min(x['overall'] for x in ms):.4f}–{max(x['overall'] for x in ms):.4f}%, 모든 영역 최저 **{min(x['regionMin'] for x in ms):.4f}%**. 1,253개 노드 상자와 285개 텍스트 노드를 검증했다. 최대 상자 오차 {max(x['maxGeometryDeltaPx'] for x in st):.6f}px. 아래 구조 열은 명시한 PNG 보정 계약을 적용한 node-ID 검증기의 미해결 항목 수다.

| 화면 | 테마 | 전체 | 9영역 최저 | 미해결 구조 항목 |
|---|---|---:|---:|---:|
{rows}

## 측정 조건

- CSS viewport **375×812**, deviceScaleFactor **4**, physical PNG **1500×3248**. clientWidth와 scrollWidth도 375인지 매 캡처에서 확인한다.
- 물리 픽셀의 coverage를 Pillow BOX로 한 번만 375×812에 정규화한다. 화면 크기나 줄바꿈을 바꾸기 위한 리사이즈가 아니다. 모든 화면에 같은 DPR·정규화 방식을 고정했다. 고밀도 정규화는 Mimikyu screenshot.ts가 지원하는 캡처 방식이다.
- Mimikyu compare.py 원본, RGB 최대 채널 차이 **30 이하**, 전체 픽셀과 3×3 모든 영역. 텍스트·사진·경계를 제외하지 않았다. 이전 JPEG 캡처를 최종 수치에 쓰지 않는다.
- 원본 스크립트는 소수점 한 자리로 출력한다. 추가 계산에서 같은 식의 **반올림 전 수치**를 저장해 98.96→99.0 같은 반올림 통과를 막았다.
- 폰트, SVG, 실제 이미지와 재질 계산이 끝난 뒤 fullPage PNG를 촬영한다. reduced motion을 지정한다.
- `measurements-hidpi.json`, `screenshots/*-hidpi-physical.png`, `*-hidpi.png`, `*-hidpi-dom.json`, `diffs/*/hidpi/`가 증거다.
- 이는 위 조건의 측정 통과다. 브라우저·OS가 달라도 모든 픽셀이 100% 같다는 주장은 아니다.

## 무엇을 수정했는가

1. 실제 Plus Jakarta Sans·Playfair Display·Slabo를 유지하고 SF Pro Text를 참조용 기기 표시줄에 연결했다. 글꼴 굵기를 임의로 줄이는 실험은 개선되지 않아 채택하지 않았다.
2. Figma/Chromium의 작은 글자 기준선 차이를 글리프 층에서 보정했다. 노드 상자 좌표·크기는 변경하지 않았다. trailing newline의 마지막 빈 줄을 보존해 가운데 정렬이 12px 밀리는 문제를 없앴다.
3. SVG에 내장된 opacity를 부모에서 다시 곱하지 않는다. avatar의 OUTSIDE 2px stroke를 inset으로 그리던 오류를 수정했다.
4. 커버의 반사 경계를 포함해 Gaussian blur를 계산한다. 커버의 선명한 글자가 블러 가장자리에서 새어 나오는 브라우저 합성 차이를 수정했다. 원본 blur100→50px, 검정20%, 유리 면10%, 1.5px gradient stroke와 원본 곡선 cap을 유지한다.
5. 운영체제마다 달라지는 날씨 이모지는 기존 추출에 누락된 단일 아이콘을 Figma에서 4× PNG로 확보했다. 화면 캡처를 앱에 사용한 것이 아니다. 에셋 파일은 `assets/weather-source.png`, 노드 `I8201:25561;1612:16410`. 추출 계약은 재작성하지 않았다.

## 원본 PNG와 추출 계약의 차이 및 검증기 보정

저장된 PNG와 현재 추출 노드의 일부 글자 배치가 다르다. 이를 숨기거나 raw JSON을 수정하지 않았다. `app.js`의 `glyphX`, baseline, duration 처리에 별도로 명시했다. Aa 툴바 +13px, 상단 Aa +1px, Latest episode −31px, Following(dark) −9px, For You(dark) −7px, Light −3px, Dark −4px, System −7px. 21 min은 PNG에서 14/20으로 보이고 원본 추출은 12/16이다. {corrections}개 해당 캡션을 PNG 기준으로 렌더링하되 원본 상자를 유지했다. 이 차이는 구조 보고서의 `referenceStyleCorrections`에 남는다. **raw 계약과 아무 보정 없이 완전히 같다는 뜻으로 구조 0을 해석하면 안 된다.**

원본 verify.ts는 (a) 문자열의 개행 개수로 자동 줄바꿈 행간을 추정하고, (b) 200자 넘는 본문을 제외하며, (c) RGBA alpha를 RGB 밝기로 곱해 비교한다. 원본 실행 로그를 보존한 채 `tools/verify-structure.cjs`에서 node ID, 명시적 lineHeight, 긴 본문 전체, byte 단위 RGBA와 폰트 로딩을 비교한다. float 직렬화는 0.0001px, 상자는 0.05px만 허용한다. 예: 14.3999996과 CSS 14.4를 같은 값으로 취급한다. 이 검증기는 Mimikyu 원본 verifier 자체가 아니라 그 오탐을 보완한 로컬 검증기다.

## 이전 기록과 재현

이전 DPR1/JPEG와 미통과 결과는 `REPORT-dpr1-history.md`, `measurements-vfinal.json`, 기존 diffs에 보존했다. 이번 원본 데이터 SHA-256: `{hashlib.sha256((r/'designs/figma-data.json').read_bytes()).hexdigest()}`.

```powershell
node docs/revision/briefly-kit-exact/serve.cjs 8773
node docs/revision/briefly-kit-exact/tools/capture-hidpi.cjs
python docs/revision/briefly-kit-exact/tools/measure-hidpi.py
node docs/revision/briefly-kit-exact/tools/verify-structure.cjs
```

이 PC의 번들 Node/Python 경로는 스크립트에 기록했다. 원본 SVG·이미지·실제 텍스트로 구현한다. 최종 한국어 프로토타입은 같은 렌더러를 사용한다. 백엔드·DB·배포 변경은 없다.
'''
(r/'REPORT.md').write_text(report,encoding='utf8')
(r/'measurements.json').write_text(json.dumps(ms,ensure_ascii=False,indent=2),encoding='utf8')
(r/'build-hashes-current.json').write_text(json.dumps({str(p.relative_to(r)):hashlib.sha256(p.read_bytes()).hexdigest() for p in [r/'app.js',r/'app.css',r/'data.js',r/'designs/figma-data.json',r/'tools/vendor/mimikyu/compare.py']},indent=2),encoding='utf8')
p=r/'README.md';s=p.read_text(encoding='utf8').replace('**99% 검증 미통과 / 브랜딩·로고 미확정**','**15프레임 픽셀 기준 통과 / 한국어 디자인 시스템 초안 / 로고 미확정**').replace('[전체 측정 JSON](measurements-vfinal.json)','[최신 측정 JSON](measurements-hidpi.json)').replace('[이전 로고 6안](../briefly-kit-led/LOGO_EXPLORATION.md)','[새 로고 6안과 디자인 시스템](../briefly-system/README.md)');a=s.index('## 다음 작업의 시작점');s=s[:a]+'''## 현재 이어 작업할 곳

[Briefly 디자인 시스템 0.1](../briefly-system/README.md). 원본의 글꼴·투명도·외곽 stroke·반사 블러 경계까지 수정하고 같은 렌더러를 한국어 화면에 적용했다. 보정 계약과 측정 조건은 REPORT에 명시했다. 이전 중단 기록을 현재 상태로 사용하지 않는다.
''';p.write_text(s,encoding='utf8')
p=r/'DESIGN_SYSTEM.md';s=p.read_text(encoding='utf8').replace('폰트 부재로 현재 대체 렌더; 미일치 항목','실제 SF Pro Text 참조 글꼴 연결').replace('최종 한국어 폰트는 이 원본 계측 결과를 바탕으로 별도 결정한다. 이전 Pretendard/Noto Serif KR 값을 원본 값이라고 기록하지 않는다. 기존 한국어 초안과 로고 6안은 ../briefly-kit-led/에 보존되어 있다.','한국어 적응과 새 로고는 ../briefly-system/에서 관리한다. Pretendard/Noto Serif KR은 한국어 적응이며 원본 값으로 기록하지 않는다. 이전 초안은 기록으로 보존한다.');p.write_text(s,encoding='utf8')
p=r/'tokens.json';t=json.loads(p.read_text(encoding='utf8'));t['status']='reference pixel gate passed; Korean system draft; no approved BI';t['typography']['systemStatus'].update(implementedFallback=None,matched=True);t['typography']['korean']={'family':'Pretendard / Noto Serif KR','status':'Briefly adaptation in ../briefly-system; not a kit source value'};p.write_text(json.dumps(t,ensure_ascii=False,indent=2),encoding='utf8')
for p in [Path('docs/revision/README.md'),Path('docs/revision/CURRENT_STATE.md')]:
 s=p.read_text(encoding='utf8');old=s.splitlines()[2];new='> **2026-10-24 최신 상태:** 원본 15프레임의 전체·9영역 픽셀 비교가 모두 99% 기준을 통과했다. 글꼴·유리 재질·경계 효과를 수정하고 같은 렌더러로 [Briefly 한국어 화면·디자인 시스템 0.1·새 로고 6안](briefly-system/README.md)을 만들었다. [측정 조건과 보정 계약](briefly-kit-exact/REPORT.md)을 함께 확인한다. 기존 BI는 폐기 상태이며 새 로고는 모두 미선택이다.'
 s=s.replace(old,new,1);p.write_text(s,encoding='utf8')
for p in [Path('docs/revision/briefly-v2/README.md'),Path('docs/revision/briefly-v2/DESIGN.md'),Path('docs/revision/briefly-v2/assets/README.md')]:
 s=p.read_text(encoding='utf8');link='../briefly-system/README.md' if p.parent.name=='briefly-v2' else '../../briefly-system/README.md';banner=f'> **최신 작업:** 기존 확정 BI는 폐기됐다. 현재 기준은 [키트 기반 Briefly 디자인 시스템 0.1]({link})이며 새 로고는 미선택이다. 아래 내용은 역사 기록으로 보존한다.\n\n';pos=s.index('\n')+1;s=s[:pos]+'\n'+banner+s[pos:];p.write_text(s,encoding='utf8')
print('Published current evidence and status; original contract unchanged.')
