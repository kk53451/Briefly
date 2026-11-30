"""Six new, unselected identities. Fonts are outlined; no previous logo SVG is read."""
from pathlib import Path
import json, shutil
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
ROOT=Path(__file__).resolve().parent.parent
REPO=ROOT.parents[2]
FONTS=ROOT.parent/'briefly-v2/logo-exploration/round-04/fonts'
OUT=ROOT/'logos'; OUT.mkdir(exist_ok=True)
paths={'serif':FONTS/'instrumentserif/InstrumentSerif-Regular.ttf','italic':FONTS/'instrumentserif/InstrumentSerif-Italic.ttf','dm':FONTS/'dmserifdisplay/DMSerifDisplay-Regular.ttf','space':FONTS/'spacegrotesk/SpaceGrotesk[wght].ttf','black':FONTS/'archivoblack/ArchivoBlack-Regular.ttf','sans':REPO/'docs/revision/briefly-system/assets/fonts/PretendardVariable.ttf','kr':REPO/'docs/revision/briefly-system/assets/fonts/NotoSerifKR-Bold.otf'}
cache={}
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
def svg(body,box,title):return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{box}" role="img"><title>{title}</title><g fill="currentColor">{body}</g></svg>'
letter,lw=outline('B','serif',height=66)
dots=''.join(f'<circle cx="{x}" cy="{y}" r="6"/>' for x,y in [(26,18),(26,34),(26,50),(26,66),(26,82),(44,50),(62,50),(78,66),(62,82),(44,82)])
variants=[
 {'id':'a','name':'첫 문장','en':'Opening','pattern':'활자 + 기하','font':'serif','weight':500,'track':-8,'body':f'<g transform="translate({(100-lw)/2:.3f} 17)">{letter}</g>','why':'기사의 중앙 세리프 제목을 브랜드까지 잇는 얇고 선명한 B. 단색 활자의 비례를 식별점으로 삼는다.','risk':'16px 심벌에서 얇은 획이 약하다. 작은 앱 크기에는 굵기 보정이 필요하다.'},
 {'id':'b','name':'말의 박자','en':'Cadence','pattern':'점 행렬','font':'space','weight':650,'track':-38,'body':dots,'why':'마침표 같은 열 개의 점이 소문자 b를 만든다. 읽는 문장의 멈춤과 짧은 발화의 리듬을 연결한다.','risk':'16px에서는 점 사이 여백이 줄어든다. 홈 헤더에는 워드마크를 우선한다.'},
 {'id':'c','name':'겹친 문장','en':'Lines','pattern':'반복 선','font':'sans','weight':440,'track':-35,'body':'<g fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round">'+''.join(f'<path d="M24 {22+i*10}H{68 if i in [0,5] else 77 if i in [1,4] else 60}"/>' for i in range(6))+'<path d="M24 22V72"/></g>','why':'키트의 긴 읽기 카드와 대본의 행을 여섯 줄로 압축한다. 서로 다른 길이의 문장으로 편집의 리듬을 만든다.','risk':'작을 때 일반 텍스트 정렬 아이콘으로 보일 수 있어 식별성 비교가 필요하다.'},
 {'id':'d','name':'인용의 시작','en':'Quote','pattern':'기하 + 점','font':'italic','weight':500,'track':0,'body':'<path d="M20 28H48V53C48 68 39 78 22 82V70C31 66 34 62 34 56H20Z"/><circle cx="71" cy="42" r="14"/>','why':'기사의 인용 부호와 재생 위치의 점. 사람의 말과 글을 함께 다룬다는 성격을 기울어진 워드마크로 표현한다.','risk':'메신저·출판 서비스와의 의미 중복이 있다. 가장 유연하지만 가장 장식적인 후보다.'},
 {'id':'e','name':'한 페이지','en':'Page','pattern':'선 + 면','font':'dm','weight':500,'track':-20,'body':'<path d="M23 20H57C73 20 80 28 80 39C80 47 76 52 69 55C79 58 84 64 84 73C84 85 74 91 57 91H23V20ZM39 32V50H55C61 50 65 47 65 41C65 35 61 32 55 32H39ZM39 62V79H57C65 79 69 77 69 71C69 65 65 62 57 62H39Z" transform="translate(0 -6)"/><path d="M14 16V84" fill="none" stroke="currentColor" stroke-width="3"/>','why':'본문 왼쪽 여백과 단단한 B를 묶는다. 키트의 기사 카드 안에서 작은 발행자 표기로도 형태를 유지한다.','risk':'신문·편집 브랜드의 전통적 인상이 강하다. Briefly의 가벼움과 균형을 확인한다.'},
 {'id':'f','name':'오늘의 묶음','en':'Edition','pattern':'겹친 면','font':'black','weight':900,'track':-42,'body':'<path d="M25 17H69A9 9 0 0 1 78 26V69H65V33H25Z"/><path d="M17 40H57V83H26A9 9 0 0 1 17 74Z"/><path d="M65 77H78V83H65Z"/>','why':'피드에서 겹쳐지는 카드 두 장을 비대칭으로 조합한다. 회차라는 한 묶음을 가장 굵고 짧게 표현한다.','risk':'문서 앱처럼 보일 수 있다. 강한 워드마크가 본문보다 앞서지 않도록 크기를 제한한다.'}
]
for v in variants:
 body=v.pop('body');word,w=outline('Briefly',v['font'],v['weight'],64,v['track'])
 symbol=svg(body,'0 0 100 100','Briefly '+v['en']+' — unselected')
 wordmark=svg(f'<g transform="translate(4 4)">{word}</g>',f'0 0 {w+8:.3f} 72','Briefly wordmark '+v['en']+' — unselected')
 lockup=svg(body+f'<g transform="translate(114 18)">{word}</g>',f'0 0 {w+120:.3f} 100','Briefly lockup '+v['en']+' — unselected')
 app=svg('<rect width="100" height="100" rx="23"/><g fill="currentColor" color="#FFFFFF" transform="translate(10 10) scale(.8)">'+body+'</g>','0 0 100 100','Briefly app icon '+v['en']+' — unselected')
 coverbody='<rect width="320" height="320" fill="#FFFFFF"/><g color="#000000">'
 coverbody+=f'<g transform="translate(25 24) scale({155/w:.6f})">{word}</g>'
 for line,y in [('도시, 음악,',128),('그리고 내일',173)]:
  p,pw=outline(line,'kr',height=31);coverbody+=f'<g transform="translate(25 {y})">{p}</g>'
 meta,mw=outline('2026.10.24', 'sans',500,11);coverbody+=f'<g transform="translate(25 272)">{meta}</g>'
 meta,mw=outline('3 issues / 5:12', 'sans',500,11);coverbody+=f'<g transform="translate(25 291)">{meta}</g>'
 coverbody+=f'<g transform="translate(244 249) scale(.55)">{body}</g></g>'
 cover=svg(coverbody,'0 0 320 320','Briefly edition cover '+v['en']+' — unselected')
 for suffix,data in [('symbol',symbol),('wordmark',wordmark),('lockup',lockup),('app-icon',app),('cover',cover)]: (OUT/f"{v['id']}-{suffix}.svg").write_text(data,encoding='utf-8')
 v.update(symbol=symbol,wordmark=wordmark,lockup=lockup,app=app,cover=cover)
(ROOT/'logo-data.js').write_text('window.BRIEFLY_LOGOS='+json.dumps(variants,ensure_ascii=False)+';\n',encoding='utf-8')
(OUT/'catalog.json').write_text(json.dumps([{k:v for k,v in x.items() if k not in ['symbol','wordmark','lockup','app','cover']} for x in variants],ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
(OUT/'licenses').mkdir(exist_ok=True)
for name in ['instrumentserif','dmserifdisplay','spacegrotesk','archivoblack']:
 shutil.copyfile(FONTS/name/'OFL.txt',OUT/'licenses'/f'{name}-OFL.txt')
print('Built 6 new directions × 5 SVG assets. No candidate is approved.')
