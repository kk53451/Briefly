from PIL import Image
import numpy as np
from pathlib import Path
import json
root=Path(__file__).resolve().parents[1]
reference=root.parents[1]/'design/assets/news-podcast-ui-kit/screens/light/8201-28985.png'
a=np.array(Image.open(reference).convert('RGB')).astype(int)
out=[]
for v in [-150,-100,-75,-50,-25,0,25]:
 b=np.array(Image.open(root/'screenshots'/f'font-probe-{v}.png').convert('RGB')).astype(int)
 match=np.abs(a-b).max(2)<=30
 out.append({'offset':v,'overall':float(match.mean()*100),'body':float(match[212:580,32:343].mean()*100)})
print(json.dumps(out,indent=2))
(root/'diffs/font-axis-probe.json').write_text(json.dumps(out,indent=2))
