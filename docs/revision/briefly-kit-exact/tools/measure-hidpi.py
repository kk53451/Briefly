from PIL import Image
from pathlib import Path
import json,subprocess,sys
import numpy as np
root=Path(__file__).resolve().parents[1]
frames=[('home','8201:25542','8201:26057'),('feed','8203:6419','8201:27041'),('read','8201:27868','8201:25514'),('edition','8201:29335','8201:29605'),('player','8201:28985','8201:28848'),('mini','8201:28587','8201:28928'),('search',None,'8201:27736'),('settings','8201:29925','8201:29502')]
result=[]
for screen,l,d in frames:
 for theme,id in [('light',l),('dark',d)]:
  if not id:continue
  name=screen+'-'+theme
  physical=Image.open(root/'screenshots'/f'{name}-hidpi-physical.png')
  assert physical.size==(1500,3248),physical.size
  dom=json.loads((root/'screenshots'/f'{name}-hidpi-dom.json').read_text(encoding='utf8'))
  assert dom['viewport']==dict(width=375,height=812,clientWidth=375,scrollWidth=375,dpr=4)
  shot=root/'screenshots'/f'{name}-hidpi.png'
  physical.resize((375,812),Image.Resampling.BOX).save(shot)
  out=root/'diffs'/name/'hidpi';out.mkdir(exist_ok=True)
  subprocess.run([sys.executable,str(root/'tools/vendor/mimikyu/compare.py'),str(root.parents[1]/'design/assets/news-podcast-ui-kit/screens'/theme/(id.replace(':','-')+'.png')),str(shot),'--regions','--side-by-side','--output-dir',str(out),'--json-output',str(out/'metrics.json')],capture_output=True,check=True)
  m=json.loads((out/'metrics.json').read_text(encoding='utf8'));a=np.array(Image.open(root.parents[1]/'design/assets/news-podcast-ui-kit/screens'/theme/(id.replace(':','-')+'.png')).convert('RGB')).astype(int);b=np.array(Image.open(shot).convert('RGB')).astype(int);match=np.abs(a-b).max(2)<=30;exactRegions={};labels=['top','mid','bot'];cols=['left','center','right']
  for yy in range(3):
   for xx in range(3):exactRegions[labels[yy]+'-'+cols[xx]]=float(match[yy*812//3:(yy+1)*812//3,xx*375//3:(xx+1)*375//3].mean()*100)
  m['overall_match']=float(match.mean()*100);m['regions']=exactRegions
  result.append(dict(screen=screen,theme=theme,nodeId=id,overall=m['overall_match'],regionMin=min(m['regions'].values()),regions=m['regions'],capture='375x812 CSS; DPR4; full-page PNG; BOX coverage normalization; threshold30'))
  print(name,round(m['overall_match'],3),round(min(m['regions'].values()),3))
(root/'measurements-hidpi.json').write_text(json.dumps(result,indent=2))

