"""New exploration only. Font outlines, never old Briefly logo geometry.
Requires fonttools. Symbols: 100×100; wordmarks/lockups: wide viewBox for practical export.
"""
from pathlib import Path
import json
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen

ROOT=Path(__file__).resolve().parent.parent
REPO=ROOT.parents[2]
FONTS=ROOT.parent/'briefly-v2/logo-exploration/round-04/fonts'
OUT=ROOT/'logos'; OUT.mkdir(exist_ok=True)
variants=[
 {'id':'a','name':'나란한 면','en':'Parallel','pattern':'순수 기하','font':'pretendard','weight':760,'tracking':-15,'why':'같은 이슈를 펼친 두 면. 글과 소리가 서로의 빈 공간을 완성한다.','risk':'책·교육 서비스와 인상이 겹칠 수 있어 쌍의 비대칭을 유지한다.','body':'<path d="M18 22H42Q46 22 46 26V78H32Q18 78 18 64Z"/><path d="M54 22H68Q82 22 82 36V78H58Q54 78 54 74Z"/>'},
 {'id':'b','name':'짧은 박자','en':'Pulse','pattern':'점 행렬','font':'space','weight':650,'tracking':0,'why':'세 이슈의 짧은 발화를 일곱 개의 점으로 압축한다. 회차 커버에서도 구간의 리듬이 된다.','risk':'16px에서는 점들이 뭉칠 수 있다. 작은 크기 광학 보정이 후속 과제다.','body':'<defs><circle id="pulse-dot" r="8"/></defs><g><use href="#pulse-dot" x="24" y="35"/><use href="#pulse-dot" x="24" y="59"/><use href="#pulse-dot" x="50" y="23"/><use href="#pulse-dot" x="50" y="47"/><use href="#pulse-dot" x="50" y="71"/><use href="#pulse-dot" x="76" y="35"/><use href="#pulse-dot" x="76" y="59"/></g>'},
 {'id':'c','name':'이어지는 문장','en':'Relay','pattern':'선 시스템','font':'space','weight':500,'tracking':-20,'why':'세 줄의 문장이 끊기지 않고 하나의 소리로 돌아온다. 읽기에서 듣기로 전환하는 연속성.','risk':'가느다란 선은 작은 크기에서 약하다. 앱 아이콘에서는 9단위 획을 유지한다.','body':'<g fill="none" stroke="currentColor" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"><path d="M22 24H62C88 24 88 50 62 50H38C12 50 12 76 38 76H78"/><path d="M22 37H48M52 63H78"/></g>'},
 {'id':'d','name':'한 구간','en':'Cue','pattern':'점 + 기하','font':'archivo','weight':900,'tracking':-5,'why':'열린 회차 프레임과 하나의 점. 지금 읽고 듣는 위치를 짧고 단단하게 표시한다.','risk':'녹화·스캔 아이콘과의 혼동을 헤더 적용에서 확인해야 한다.','body':'<path d="M18 18H63V31H31V69H69V49H82V82H18Z"/><circle cx="74" cy="26" r="11"/>'},
 {'id':'e','name':'소리의 여백','en':'Margin','pattern':'선 + 기하','font':'pretendard','weight':620,'tracking':-20,'why':'문장 세 줄 옆의 삼각 여백. 재생 버튼을 따로 붙이지 않고 읽는 면 안에 소리를 둔다.','risk':'문서+재생이라는 뜻은 빠르지만 기능 아이콘처럼 보일 수 있다.','body':'<g fill="none" stroke="currentColor" stroke-width="8" stroke-linecap="round"><path d="M22 22H72M22 42H54M22 62H42M22 78H72"/></g><path d="M62 38L84 54L62 70Z"/>'},
 {'id':'f','name':'한 묶음','en':'Edition','pattern':'층 구성','font':'space','weight':700,'tracking':-35,'why':'작은 세 이슈가 포개져 완성되는 한 회차. 단색에서도 틈이 각각의 단위를 구분한다.','risk':'범용 카드 스택과 비슷할 수 있다. 중앙의 방향 변화가 식별점이다.','body':'<path d="M18 26L50 10L82 26L50 42Z"/><path d="M18 42L50 58L82 42V58L50 74L18 58Z"/><path d="M18 68L50 84L82 68V80L50 96L18 80Z" transform="translate(0 -7)"/>'}
]

def svg(body,box,title):
 return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{box}" role="img"><title>{title}</title><g fill="currentColor">{body}</g></svg>'

def word(v):
 p={'pretendard':REPO/'docs/revision/briefly-system/assets/fonts/PretendardVariable.ttf','space':FONTS/'spacegrotesk/SpaceGrotesk[wght].ttf','archivo':FONTS/'archivoblack/ArchivoBlack-Regular.ttf'}[v['font']]
 font=TTFont(p)
 if 'fvar' in font: font=instantiateVariableFont(font,{'wght':v['weight']})
 glyphs=font.getGlyphSet(); cmap=font.getBestCmap(); x=0; parts=[]; bounds=BoundsPen(glyphs)
 for c in 'Briefly':
  g=glyphs[cmap[ord(c)]]; pen=SVGPathPen(glyphs)
  g.draw(TransformPen(pen,(1,0,0,1,x,0)));g.draw(TransformPen(bounds,(1,0,0,1,x,0)))
  parts.append('<path d="'+pen.getCommands()+'"/>');x+=g.width+v['tracking']
 a,b,c,d=bounds.bounds;s=72/(d-b);w=(c-a)*s
 body=f'<g transform="translate({-a*s:.5f} {d*s:.5f}) scale({s:.8f} {-s:.8f})">'+''.join(parts)+'</g>'
 return body,w

for v in variants:
 body=v.pop('body'); symbol=svg(body,'0 0 100 100','Briefly exploration '+v['en'])
 text,w=word(v)
 wordmark=svg('<g transform="translate(4 4)">'+text+'</g>',f'0 0 {w+8:.3f} 80','Briefly '+v['en']+' wordmark — unselected')
 lockup=svg('<g transform="translate(0 0)">'+body+'</g><g transform="translate(114 14)">'+text+'</g>',f'0 0 {w+120:.3f} 100','Briefly '+v['en']+' lockup — unselected')
 # Application exports are explicit color compositions; flexible master above stays currentColor.
 app=svg('<rect width="100" height="100" rx="22" fill="#000000"/><g color="#FFFFFF" transform="translate(10 10) scale(.8)">'+body+'</g>','0 0 100 100','Briefly '+v['en']+' app icon — unselected')
 for suffix,data in [('symbol',symbol),('wordmark',wordmark),('lockup',lockup),('app-icon',app)]: (OUT/f"{v['id']}-{suffix}.svg").write_text(data,encoding='utf-8')
 v.update(symbol=symbol,wordmark=wordmark,lockup=lockup,app=app)
(ROOT/'logo-data.js').write_text('window.BRIEFLY_LOGOS='+json.dumps(variants,ensure_ascii=False)+';\n',encoding='utf-8')
(ROOT/'logos/catalog.json').write_text(json.dumps([{k:v for k,v in x.items() if k not in ['symbol','wordmark','lockup','app']} for x in variants],ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print('Built 6 unselected directions × symbol, wordmark, lockup, app icon = 24 SVGs.')
