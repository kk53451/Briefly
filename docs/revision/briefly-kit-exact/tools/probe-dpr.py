from PIL import Image
import numpy as np,json
from pathlib import Path
root=Path(__file__).resolve().parents[1]
a=np.array(Image.open(root.parents[1]/'design/assets/news-podcast-ui-kit/screens/light/8201-28985.png').convert('RGB')).astype(int)
out=[]
for dpr in [2,3,4]:
 image=Image.open(root/'screenshots'/f'dpr-{dpr}-physical.png')
 for method in ['LANCZOS','BOX','BICUBIC']:
  b=image.resize((375,812),getattr(Image.Resampling,method));b.save(root/'screenshots'/f'dpr-{dpr}-{method}.png')
  match=np.abs(a-np.array(b.convert('RGB')).astype(int)).max(2)<=30
  out.append({'dpr':dpr,'method':method,'overall':float(match.mean()*100),'body':float(match[212:580,32:343].mean()*100)})
print(json.dumps(out,indent=2));(root/'diffs/dpr-probe.json').write_text(json.dumps(out,indent=2))
