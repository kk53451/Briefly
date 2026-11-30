from PIL import Image,ImageOps,ImageFilter
import numpy as np
from pathlib import Path
r=Path('docs/revision/briefly-kit-exact');ref=np.array(Image.open('docs/design/assets/news-podcast-ui-kit/screens/light/8201-28985.png').convert('RGB')).astype(float);im=Image.open('docs/design/assets/news-podcast-ui-kit/covers/loudest-girl-in-the-world.png').convert('RGB');src=np.array(ImageOps.fit(im,(375,812),method=Image.Resampling.BICUBIC));mask=np.zeros((812,375),bool);mask[175:194,5:370]=True;mask[100:600,2:14]=True;mask[100:600,361:373]=True;mask[3:12,65:305]=True
out=[]
for mode in ['edge','reflect','symmetric','wrap']:
 for radius in [25,35,45,50,55,60,70,85,100]:
  pad=300;b=np.array(Image.fromarray(np.pad(src,((pad,pad),(pad,pad),(0,0)),mode=mode)).filter(ImageFilter.GaussianBlur(radius)).crop((pad,pad,pad+375,pad+812))).astype(float)*.8
  error=abs(ref-b)[mask].mean();out.append((error,mode,radius))
print(sorted(out)[:12]);(r/'diffs/blur-fit.txt').write_text(str(sorted(out)))
