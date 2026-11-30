"""Build the Korean edition artwork; preserve the selected A logo paths exactly."""
from pathlib import Path
import base64, json, xml.etree.ElementTree as ET
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

ROOT = Path(__file__).resolve().parent.parent
REPO = ROOT.parents[2]
OUT = ROOT / 'covers' / 'edition-024'
OUT.mkdir(parents=True, exist_ok=True)
fonts = {}
for name, file in [('serif', ROOT/'assets/fonts/NotoSerifKR-Variable.ttf'), ('ui', REPO/'docs/revision/briefly-system/assets/fonts/PretendardVariable.ttf')]:
    font = TTFont(file)
    fonts[name] = (font, font.getGlyphSet(location={'wght':500 if name=='serif' else 400}))

def text(value, x, y, size, family='ui'):
    font, glyphs = fonts[family]
    cmap = font.getBestCmap()
    scale = size/font['head'].unitsPerEm
    parts = []
    for char in value:
        glyph = glyphs[cmap[ord(char)]]
        pen = SVGPathPen(glyphs)
        glyph.draw(TransformPen(pen, (scale,0,0,-scale,x,y)))
        parts.append('<path d="'+pen.getCommands()+'"/>')
        x += glyph.width*scale
    return '<g fill="#FFFFFF">'+''.join(parts)+'</g>'

logo = ET.fromstring((ROOT/'brand/briefly-wordmark-white.svg').read_text(encoding='utf-8'))
logo.set('x','64');logo.set('y','48');logo.set('width','270');logo.set('height','93')
art_path = REPO/'docs/design/assets/news-podcast-ui-kit/illustrations/people.png'
art = base64.b64encode(art_path.read_bytes()).decode()
svg = '<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024" role="img"><title>Briefly 024회 · 오늘을 다시 읽다</title><desc>2026년 10월 24일. 여행, 음악, 도시. 세 가지 이슈, 5분 12초. 흰색 A 워드마크와 사람들 일러스트.</desc>'
svg += '<rect width="1024" height="1024" fill="#17363D"/>' + ET.tostring(logo, encoding='unicode')
svg += text('024회',830,108,32)
svg += text('오늘을',64,291,112,'serif') + text('다시 읽다',64,423,112,'serif')
svg += text('여행 · 음악 · 도시',68,493,30)
svg += text('10월 24일 · 세 가지 이슈, 5분 12초',68,545,26)
svg += '<svg x="0" y="584" width="1024" height="440" viewBox="0 0 1024 440" overflow="hidden"><image width="1024" height="440" preserveAspectRatio="xMidYMid slice" href="data:image/png;base64,'+art+'"/></svg></svg>'
(OUT/'cover.svg').write_text(svg,encoding='utf-8')
manifest = {'edition':'024','date':'2026-10-24','title':'오늘을 다시 읽다','issues':['자리 하나를 바꾸는 일','음악과 공간','도시의 빈 공간'],'duration':'05:12','svg':'cover.svg','png':'cover.png','logo':'../../brand/briefly-wordmark-white.svg','logoPolicy':'selected A paths unchanged; white only','artSource':'docs/design/assets/news-podcast-ui-kit/illustrations/people.png','type':{'title':'Noto Serif KR Variable 500, outlined','metadata':'Pretendard Variable 400, outlined'},'color':{'coverGround':'#17363D','foreground':'#FFFFFF','policy':'edition artwork colors, not brand UI tokens'},'player':'same cover artwork for thumbnail and reflected blur background'}
(OUT/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print(OUT/'cover.svg')
