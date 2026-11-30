const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const h=require('./capture-native.cjs');
(async()=>{
 h.verify();await h.open('/article?related=1');
 const nodes=h.nodes(h.xml('related-scroll-start'));
 const scroll=nodes.find(n=>n['resource-id']?.endsWith('design-article-scroll'))||nodes.find(n=>n.scrollable==='true');
 if(!scroll)throw Error('Scroll viewport missing');
 const [x1,y1,x2,y2]=scroll.bounds.match(/\d+/g).map(Number);
 for(let i=0;i<3;i++){h.call(['shell','input','swipe',String(Math.round((x1+x2)/2)),String(y2-100),String(Math.round((x1+x2)/2)),String(y1+100),'450']);await h.wait(500);}
 const xml=h.xml('related-bottom');const bytes=h.call(['exec-out','screencap','-p'],true);
 const file='article-related-stories-bottom.png';fs.writeFileSync(path.join(__dirname,'captures',file),bytes);
 fs.writeFileSync(path.join(__dirname,'captures/article-related-stories-bottom.xml'),xml);
 const manifestPath=path.join(__dirname,'captures/manifest.json');const manifest=JSON.parse(fs.readFileSync(manifestPath));
 const row=manifest.results.find(r=>r.screen==='article-related-stories');
 row.initialCapture={actual:row.actual,capturedAt:row.capturedAt,pngSha256:row.pngSha256};
 row.actual=file;row.capturedAt=new Date().toISOString();row.pngSha256=crypto.createHash('sha256').update(bytes).digest('hex');
 row.notes=['Deep link /article?related=1 followed by 3 upward swipes inside the observed native scroll viewport to reach bottom.','Original initial-scroll capture preserved as article-related-stories.png.'];
 manifest.finishedAt=row.capturedAt;fs.writeFileSync(manifestPath,JSON.stringify(manifest,null,2));await h.open('/');
 console.log(JSON.stringify({file,bounds:scroll.bounds,capturedAt:row.capturedAt}));
})().catch(e=>{console.error(e);process.exitCode=1});
