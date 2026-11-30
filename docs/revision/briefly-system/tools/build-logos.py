"""Six identities; selection status comes from tokens.json. Fonts are outlined; no previous logo SVG is read."""
from pathlib import Path
import json, shutil, html
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
ROOT=Path(__file__).resolve().parent.parent
REPO=ROOT.parents[2]
FONTS=ROOT.parent/'briefly-v2/logo-exploration/round-04/fonts'
OUT=ROOT/'logos'; OUT.mkdir(exist_ok=True)
paths={'serif':ROOT.parent/'briefly-kit-exact/assets/fonts/PlayfairDisplay.ttf','italic':FONTS/'instrumentserif/InstrumentSerif-Italic.ttf','dm':FONTS/'dmserifdisplay/DMSerifDisplay-Regular.ttf','space':FONTS/'spacegrotesk/SpaceGrotesk[wght].ttf','black':FONTS/'archivoblack/ArchivoBlack-Regular.ttf','sans':ROOT.parent/'briefly-kit-exact/assets/fonts/PlusJakartaSans.ttf','kr':REPO/'docs/revision/briefly-system/assets/fonts/NotoSerifKR-Bold.otf'}
cache={}
selected=json.loads((ROOT/'tokens.json').read_text(encoding='utf-8'))['logo']['selected']
def outline(text,family='serif',weight=500,height=60,tracking=0):
 key=(family,weight)
 if key not in cache:
  font=TTFont(paths[family])
  if 'fvar' in font:font=instantiateVariableFont(font,{'wght':weight})
  cache[key]=font
 font=cache[key];gs=font.getGlyphSet();cmap=font.getBestCmap();bounds=BoundsPen(gs);x=0;parts=[]
 for c in text:
  g=gs[cmap[ord(c)]];p=SVGPathPen(gs)
  g.draw(TransformPen(p,(1,0,0,1,x,0)));g.draw(TransformPen(bounds,(1,0,0,1,x,0)))
  parts.append('<path d="'+p.getCommands()+'"/>');x+=g.width+tracking
 a,b,c,d=bounds.bounds;s=height/(d-b)
 return f'<g transform="translate({-a*s:.4f} {d*s:.4f}) scale({s:.7f} {-s:.7f})">'+''.join(parts)+'</g>',(c-a)*s
def svg(body,box,title):return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{box}" role="img"><title>{html.escape(title)}</title><g fill="currentColor">{body}</g></svg>'
letter,lw=outline('B','serif',700,height=66)
variants=[
 {'id':'a','name':'한 문장의 B','en':'Editorial B','pattern':'활자','font':'serif','weight':700,'track':-8,'body':f'<g transform="translate({(100-lw)/2:.3f} 17)">{letter}</g>','why':'키트의 Playfair 제목을 로고로 잇는다. 읽는 서비스라는 인상을 가장 직접적으로 남긴다.','risk':'얇은 세리프의 16px 표현을 확인해야 한다.'},
 {'id':'b','name':'읽고 듣는 괄호','en':'Read & Listen','pattern':'기하 + 여백','font':'sans','weight':700,'track':-35,'body':'<path d="M18 18H37V82H18Z M46 18H60C88 18 88 48 63 50C89 52 89 82 60 82H46V65H60C68 65 68 56 60 56H46V43H60C68 43 68 35 60 35H46Z"/>','why':'문장의 세로획과 두 개의 말 곡선을 분리한 B. 작은 앱 아이콘에서도 굵은 면을 유지한다.','risk':'기하학적 B는 범용성이 높아 간격을 식별점으로 유지해야 한다.'},
 {'id':'c','name':'회차의 세 문장','en':'Three Lines','pattern':'선','font':'sans','weight':600,'track':-20,'body':'<g fill="none" stroke="currentColor" stroke-width="10" stroke-linecap="round"><path d="M23 27H77M23 50H63M23 73H49"/></g>','why':'한 회차의 세 이슈를 길이가 다른 세 문장으로 압축한다. 키트의 카드·대본 행과 같은 리듬이다.','risk':'메뉴 아이콘과 혼동될 수 있어 헤더에는 워드마크를 함께 쓴다.'},
 {'id':'d','name':'한 번의 재생','en':'One Take','pattern':'면 + 음각','font':'serif','weight':500,'track':-5,'body':'<path fill-rule="evenodd" d="M50 13A37 37 0 1 1 50 87A37 37 0 1 1 50 13ZM42 31V69L70 50Z"/>','why':'키트의 원형 재생 버튼을 브랜드의 기억점으로 바꾼다. 글을 읽고 같은 내용을 듣는 한 번의 행동이다.','risk':'플레이어 버튼과 닮으므로 제품 내 행동 버튼에는 심벌을 대신 쓰지 않는다.'},
 {'id':'e','name':'겹친 회차','en':'Edition Fold','pattern':'면 + 선','font':'sans','weight':800,'track':-35,'body':'<path d="M30 14H78V65H65V27H30Z"/><path fill-rule="evenodd" d="M16 35H58V86H16ZM27 47V51H47V47ZM27 58V62H43V58ZM27 69V73H38V69Z"/>','why':'현재 읽는 이슈와 그 이슈가 속한 회차를 두 장으로 표현한다. 겹친 피드 카드의 구조를 사용한다.','risk':'문서 보관함으로 읽힐 수 있다. 표지에는 회차 날짜를 함께 둔다.'},
 {'id':'f','name':'짧은 파장','en':'Brief Wave','pattern':'점 + 선','font':'sans','weight':500,'track':-15,'body':'<circle cx="20" cy="50" r="6"/><g fill="none" stroke="currentColor" stroke-width="9" stroke-linecap="round"><path d="M39 35V65M59 20V80M79 38V62"/></g>','why':'문장의 마침표에서 음성으로 이어지는 짧은 파형. 읽기와 듣기의 연결을 추상화한다.','risk':'오디오만 제공하는 서비스로 보일 수 있어 워드마크와 함께 검토한다.'}
]
for v in variants:
 v['selected']=v['id']==selected
 status='selected' if v['selected'] else 'exploration archive'
 body=v.pop('body');word,w=outline('Briefly',v['font'],v['weight'],64,v['track'])
 symbol=svg(body,'0 0 100 100','Briefly '+v['en']+' — '+status)
 wordmark=svg(f'<g transform="translate(4 4)">{word}</g>',f'0 0 {w+8:.3f} 72','Briefly wordmark — '+status)
 lockup=svg(body+f'<g transform="translate(114 18)">{word}</g>',f'0 0 {w+120:.3f} 100','Briefly lockup — '+status)
 app=svg('<rect width="100" height="100" rx="23"/><g fill="white" color="white" transform="translate(10 10) scale(.8)">'+body+'</g>','0 0 100 100','Briefly app icon — '+status)
 coverbody='<rect width="320" height="320" fill="#171717"/><g color="#FFFFFF">'
 coverbody+=f'<g transform="translate(24 24) scale({142/w:.6f})">{word}</g>'
 for line,y in [('짧게 읽고,',136),('같이 듣는 오늘',181)]:
  p,pw=outline(line,'kr',height=29);coverbody+=f'<g transform="translate(24 {y})">{p}</g>'
 meta,mw=outline('2026.10.24 / 3 issues', 'sans',500,11);coverbody+=f'<g transform="translate(24 281)">{meta}</g>'
 coverbody+=f'<g transform="translate(238 242) scale(.55)">{body}</g></g>'
 cover=svg(coverbody,'0 0 320 320','Briefly edition cover — '+status)
 for suffix,data in [('symbol',symbol),('wordmark',wordmark),('lockup',lockup),('app-icon',app),('cover',cover)]: (OUT/f"{v['id']}-{suffix}.svg").write_text(data,encoding='utf8')
 v.update(symbol=symbol,wordmark=wordmark,lockup=lockup,app=app,cover=cover)
(ROOT/'logo-data.js').write_text('window.BRIEFLY_LOGOS='+json.dumps(variants,ensure_ascii=False)+';\n',encoding='utf8')
(OUT/'catalog.json').write_text(json.dumps([{k:v for k,v in x.items() if k not in ['symbol','wordmark','lockup','app','cover']} for x in variants],ensure_ascii=False,indent=2),encoding='utf8')
print('Six kit-type identities; 30 outlined SVGs. Selected:', selected)
