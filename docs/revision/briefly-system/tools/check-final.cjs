// Audit the release assets and the real rendered cover/photo bindings on every route.
const fs=require('fs'),path=require('path'),assert=require('assert/strict'),crypto=require('crypto');
const deps='C:/Users/PC/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/';
const {chromium}=require(deps+'playwright'),sharp=require(deps+'sharp');
const root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f));
(async()=>{
 const t=JSON.parse(read('tokens.json')),manifest=JSON.parse(read('assets-manifest.json'));
 for(const a of manifest.current)assert.equal(crypto.createHash('sha256').update(read(a.file)).digest('hex'),a.sha256,a.file);
 for(const n of ['symbol','wordmark','lockup','app-icon'])assert.deepEqual(read(`brand/briefly-${n}.svg`),read(`logos/a-${n}.svg`));
 assert.deepEqual(read('brand/briefly-cover.svg'),read('covers/edition-024/cover.svg'));
 const svg=read('covers/edition-024/cover.svg').toString();
 const paths=s=>[...s.matchAll(/<(?:\w+:)?path d="([^"]+)"/g)].map(m=>m[1]);
 const logoPaths=paths(read('brand/briefly-wordmark-white.svg').toString());
 assert.deepEqual(paths(svg).slice(0,logoPaths.length),logoPaths);
 assert.deepEqual(await sharp(read('covers/edition-024/cover.svg')).ensureAlpha().raw().toBuffer(),await sharp(read('covers/edition-024/cover.png')).ensureAlpha().raw().toBuffer());
 const size=await sharp(read('covers/edition-024/cover.png')).metadata();assert.equal(size.width,1024);assert.equal(size.height,1024);
 const report={passed:false,version:t.version,assetsVerified:manifest.current.length,logoPathsUnchanged:true,svgPngIdentical:true,frames:[],issueTransitions:[],errors:[]};
 const b=await chromium.launch();try{
  const p=await b.newPage({viewport:{width:375,height:812}});
  p.on('pageerror',e=>report.errors.push(e.message));p.on('response',r=>{if(r.status()>=400)report.errors.push(r.status()+' '+r.url())});
  const ready=()=>p.waitForSelector('body[data-product-ready=true]');
  for(const screen of ['home','feed','read','edition','player','mini','search','settings'])for(const theme of ['light','dark']){
   await p.goto(`http://127.0.0.1:8774/app.html?screen=${screen}&theme=${theme}`);await ready();
   const state=await p.evaluate(()=>{
    const covers=[];function walk(n){for(const f of n.fills||[])if(f.type==='IMAGE'&&(originalImages[f.imageHash]||'').includes('/covers/'))covers.push(KIT_DATA.images[f.imageHash]);for(const c of n.children||[])walk(c)}walk(root);
    const photos=[...document.querySelectorAll('.paint')].filter(e=>/\/kit\/(photos|illustrations)\//.test(e.style.backgroundImage)).map(e=>({src:e.style.backgroundImage,filter:getComputedStyle(e).filter}));
    photos.push(...[...document.querySelectorAll('.article-scroll img')].map(e=>({src:e.src,filter:getComputedStyle(e).filter})));
    return{logo:BRIEFLY.logo,version:BRIEFLY_TOKENS.version,covers,photos,title:BRIEFLY_TOKENS.edition.title,text:document.body.innerText,materials:document.querySelectorAll('canvas.cover-material').length,legacy:[...document.querySelectorAll('.paint')].filter(e=>/\/kit\/covers\/|\/logos\/[a-f]-cover/.test(e.style.backgroundImage)).length};
   });
   assert.equal(state.logo,'a');assert.equal(state.version,t.version);assert.equal(state.legacy,0);
   state.covers.forEach(c=>assert.equal(c,t.imagery.editionCover));state.photos.forEach(x=>assert.equal(x.filter,'none'));
   if(['edition','mini','player'].includes(screen)){assert(state.covers.length>0);assert(state.materials>0);if(screen!=='mini')assert(state.text.includes(t.edition.title),screen+'/'+theme+' edition title');}
   report.frames.push({screen,theme,coverBindings:state.covers.length,originalColorPhotos:state.photos.length,materialCanvases:state.materials});
  }
  for(const theme of ['light','dark'])for(const issue of [0,1,2]){
   await p.goto(`http://127.0.0.1:8774/app.html?screen=player&theme=${theme}&issue=${issue}`);await ready();
   const state=await p.evaluate(()=>({title:document.body.innerText.includes(ISSUES[BRIEFLY.issue].short),cover:[...document.querySelectorAll('.paint')].filter(e=>e.style.backgroundImage.includes('/covers/edition-024/cover.png')).length}));
   assert(state.title&&state.cover>0);report.issueTransitions.push({theme,issue,passed:true});
  }
  for(const page of ['cover-review.html','bi-review.html']){await p.goto('http://127.0.0.1:8774/'+page);await p.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())));assert.equal(await p.locator('img[src="covers/edition-024/cover.png"]').count()>0,true);}
  assert.deepEqual(report.errors,[]);report.passed=true;
 }finally{await b.close()}
 fs.writeFileSync(path.join(root,'verification/final-consistency.json'),JSON.stringify(report,null,2));
 const frames=report.frames;const width=4*375,height=4*850;
 const items=[];for(let i=0;i<frames.length;i++){const f=frames[i],left=i%4*375,top=Math.floor(i/4)*850;items.push({input:await sharp(read(`previews/${f.screen}-${f.theme}.png`)).resize(375,812).png().toBuffer(),left,top:top+38});items.push({input:Buffer.from(`<svg width="375" height="38"><rect width="375" height="38" fill="#eee"/><text x="16" y="25" font-family="sans-serif" font-size="16">${f.screen} / ${f.theme}</text></svg>`),left,top});}
 await sharp({create:{width,height,channels:3,background:'#eee'}}).composite(items).png().toFile(path.join(root,'previews/system-03-all-screens.png'));
 console.log(JSON.stringify({passed:true,frames:report.frames.length,assets:report.assetsVerified,issueStates:report.issueTransitions.length,logoPathsUnchanged:true,svgPngIdentical:true}));
})().catch(e=>{console.error(e);process.exitCode=1});
