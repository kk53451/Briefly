from PIL import Image
import numpy as np,json
from pathlib import Path
r=Path('docs/revision/briefly-kit-exact');c=json.loads((r/'designs/figma-data.json').read_text(encoding='utf8'));ms=json.loads((r/'measurements-hidpi.json').read_text(encoding='utf8'));out=[]
for m in ms:
 root=c['nodes'][m['nodeId']]['document'];a=np.array(Image.open('docs/design/assets/news-podcast-ui-kit/screens/'+m['theme']+'/'+m['nodeId'].replace(':','-')+'.png').convert('RGB')).astype(int);b=np.array(Image.open(r/f"screenshots/{m['screen']}-{m['theme']}-hidpi.png").convert('RGB')).astype(int)
 def walk(n):
  if n['type']=='TEXT' and len(n['characters'])<80:
   box=n['absoluteBoundingBox'];x=round(box['x']-root['absoluteBoundingBox']['x']);y=round(box['y']-root['absoluteBoundingBox']['y']);w=round(box['width']);h=round(box['height']);
   if x>=0 and x+w<=375 and y>3 and y+h<809:
    aa=a[y:y+h,x:x+w];base=float((abs(aa-b[y:y+h,x:x+w]).max(2)<=30).mean()*100);best=(base,0,0)
    if base<97:
     for dy in range(-2,3):
      for dx in range(-35,36):
       if x+dx<0 or x+w+dx>375:continue
       score=float((abs(aa-b[y+dy:y+h+dy,x+dx:x+w+dx]).max(2)<=30).mean()*100)
       if score>best[0]:best=(score,dx,dy)
     if best[0]>96 and best[0]-base>3:out.append(dict(screen=m['screen'],theme=m['theme'],id=n['id'],text=n['characters'][:32],baseline=round(base,2),best=[round(best[0],2),best[1],best[2]]))
  for ch in n.get('children',[]):walk(ch)
 walk(root)
(r/'diffs/glyph-alignment-findings.json').write_text(json.dumps(out,ensure_ascii=False,indent=2),encoding='utf8')
for o in out:print(o['screen'],o['theme'],o['id'],ascii(o['text']),o['baseline'],o['best'])
