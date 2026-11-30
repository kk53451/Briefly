const fs = require('node:fs');
const path = require('node:path');
const h = require('../category-text-only-20261027/capture-native.cjs');
const out = path.join(__dirname, process.argv[2]);
(async () => {
  fs.mkdirSync(out, {recursive:true});
  h.verify();
  h.call(['shell','am','force-stop','com.briefly.preview']);
  await h.open('/?view=hot');
  const pid = h.call(['shell','pidof','com.briefly.preview']).trim();
  const targets = {};
  for (const n of h.nodes(h.xml('latency-start'))) {
    if (!['홈','피드','팟캐스트','프로필'].includes(n['content-desc'])) continue;
    const b = n.bounds.match(/\d+/g).map(Number);
    targets[n['content-desc']] = [Math.round((b[0]+b[2])/2), Math.round((b[1]+b[3])/2)];
  }
  fs.writeFileSync(path.join(out,'targets.json'),JSON.stringify(targets,null,2));
  h.call(['shell','dumpsys','gfxinfo','com.briefly.preview','reset']);
  const actions=[];
  for(let cycle=0;cycle<3;cycle++) for(const label of ['팟캐스트','홈','피드','홈','프로필','홈']) {
    if(!targets[label]) throw Error('Missing target '+label);
    actions.push({cycle,label,at:Date.now()});
    h.call(['shell','input','tap',...targets[label].map(String)]);
    await h.wait(900);
  }
  const log = h.call(['logcat','-d','-v','raw','--pid='+pid,'-s','ReactNativeJS:I','*:S']);
  fs.writeFileSync(path.join(out,'readiness.log'),log);
  // ImageReady may notify twice in the same microtask batch; measure the first
  // readiness callback per unique navigation key, not the duplicate callbacks.
  const seen = new Set();
  const rows = [...log.matchAll(/BRIEFLY_READY (\{[^\n]+\})/g)].map(m=>JSON.parse(m[1])).filter(row=>{
    if(seen.has(row.key)) return false;
    seen.add(row.key); return true;
  });
  if(rows.length!==actions.length) throw Error('Expected '+actions.length+' samples, got '+rows.length+'\n'+log);
  const measured=rows.map((row,i)=>({...actions[i],...row}));
  fs.writeFileSync(path.join(out,'readiness.json'),JSON.stringify({metric:'JS route render to image-ready callback; excludes input dispatch and final compositor presentation',samples:measured},null,2));
  fs.writeFileSync(path.join(out,'gfxinfo.txt'),h.call(['shell','dumpsys','gfxinfo','com.briefly.preview','framestats']));
  fs.writeFileSync(path.join(out,'home.png'),h.call(['exec-out','screencap','-p'],true));
  console.log(JSON.stringify(measured));
})().catch(e=>{console.error(e);process.exitCode=1});
