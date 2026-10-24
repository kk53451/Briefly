import json, pathlib, subprocess, sys
root=pathlib.Path(__file__).resolve().parents[1]
kit=root.parents[1]/'design/assets/news-podcast-ui-kit'
contract=json.loads((root/'designs/figma-data.json').read_text(encoding='utf8'))
frames=[('home','8201:25542','8201:26057'),('feed','8203:6419','8201:27041'),('read','8201:27868','8201:25514'),('edition','8201:29335','8201:29605'),('player','8201:28985','8201:28848'),('mini','8201:28587','8201:28928'),('search',None,'8201:27736'),('settings','8201:29925','8201:29502')]
iteration=sys.argv[1] if len(sys.argv)>1 else '2'
results=[]
for screen,l,d in frames:
 for theme,nodeid in [('light',l),('dark',d)]:
  if not nodeid:continue
  name=f'{screen}-{theme}';out=root/'diffs'/name;out.mkdir(parents=True,exist_ok=True)
  shot=root/'screenshots'/(f'{name}-final.png' if iteration=='final' else f'{name}-v{iteration}.jpg')
  if not shot.exists():continue
  report=out/f'v{iteration}.json'
  subprocess.run([sys.executable,str(pathlib.Path.home()/'.mimikyu/scripts/compare.py'),str(kit/'screens'/theme/(nodeid.replace(':','-')+'.png')),str(shot),'--regions','--side-by-side','--iteration',('12' if iteration=='final' else iteration),'--output-dir',str(out),'--json-output',str(report)],capture_output=True,check=True)
  data=json.loads(report.read_text(encoding='utf8'));node=contract['nodes'][nodeid]['document'];origin=node['absoluteBoundingBox'];expected={}
  def walk(n):
   expected[n['id']]=n
   for c in n.get('children',[]):walk(c)
  walk(node)
  dom=json.loads((root/'screenshots'/f'{name}-dom.json').read_text(encoding='utf8'));geometry=[];typography=[];maxdelta=0;texts=0
  for actual in dom:
   n=expected[actual['id']];box=n['absoluteBoundingBox'];rect=actual['rect'];deltas={k:round(abs(rect[k]-(box[k]-(origin[k] if k in ['x','y'] else 0))),5) for k in ['x','y','width','height']};maxdelta=max(maxdelta,*deltas.values())
   if max(deltas.values())>.05:geometry.append({'id':n['id'],'delta':deltas})
   if n['type']=='TEXT':
    texts+=1;s=n.get('segments',[n])[0]
    if float(actual['fontSize'].replace('px',''))!=s['fontSize']:typography.append({'id':n['id'],'field':'fontSize'})
    if int(actual['fontWeight'])!=s['fontWeight']:typography.append({'id':n['id'],'field':'fontWeight'})
  results.append({'screen':screen,'theme':theme,'nodeId':nodeid,'overall':data['overall_match'],'regionMin':min(data['regions'].values()),'regions':data['regions'],'nodeCount':len(dom),'textCount':texts,'geometryMaxDeltaPx':maxdelta,'geometryMismatches':geometry,'typographyMismatches':typography,'fontSubstitution':'SF Pro Text → Arial in status bar','captureEncoding':('PNG, Chromium, scale 1, Mimikyu screenshot script' if iteration=='final' else 'JPEG from CUA; saved unchanged'),'passed':data['overall_match']>=99 and min(data['regions'].values())>=99 and not geometry and not typography})
(root/f'measurements-v{iteration}.json').write_text(json.dumps(results,ensure_ascii=False,indent=2),encoding='utf8')
for r in results:print(f"{r['screen']:9} {r['theme']:5} overall={r['overall']:5.1f} min={r['regionMin']:5.1f} geom={len(r['geometryMismatches'])} maxdelta={r['geometryMaxDeltaPx']}")


