const {chromium}=require('C:/Users/PC/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('fs'),path=require('path'),assert=require('assert/strict');const dir=path.resolve(__dirname,'..');
const source=JSON.parse(fs.readFileSync(path.join(dir,'../briefly-kit-exact/designs/figma-data.json'),'utf8'));
(async()=>{
 const b=await chromium.launch(),report={passed:false,frames:[],interactions:[]};
 try{
  const p=await b.newPage({viewport:{width:375,height:812}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
  const ready=()=>p.waitForSelector('body[data-product-ready="true"]');
  for(const screen of ['home','feed','read','edition','player','mini','search','settings'])for(const theme of ['light','dark']){
   await p.goto(`http://127.0.0.1:8774/app.html?screen=${screen}&theme=${theme}`);await ready();
   const result=await p.evaluate(()=>({nodeId:root.id,logo:BRIEFLY.logo,theme:BRIEFLY.theme,
    color:getComputedStyle(document.documentElement).getPropertyValue('--ink').trim(),
    nodes:[...document.querySelectorAll('.node:not(.text)')].filter(e=>e.getBoundingClientRect().width>0&&getComputedStyle(e).visibility!=='hidden').map(e=>{const r=e.getBoundingClientRect();return{id:e.dataset.nodeId,x:r.x,y:r.y,w:r.width,h:r.height}}),
    marks:[...document.querySelectorAll('[data-brand-surface]')].map(e=>({surface:e.dataset.brandSurface,filter:e.style.filter})),
    foreign:[...document.querySelectorAll('.text')].filter(e=>getComputedStyle(e).visibility!=='hidden').map(e=>e.textContent).filter(t=>/[A-Za-z]{4,}/.test(t.replaceAll('Briefly',''))),
    broken:[...document.images].filter(i=>!i.complete||!i.naturalWidth).map(i=>i.src),
    buttons:[...document.querySelectorAll('button')].filter(e=>e.getBoundingClientRect().width>0).map(e=>({label:e.getAttribute('aria-label')||e.textContent,w:e.getBoundingClientRect().width,h:e.getBoundingClientRect().height})),
    activeTheme:document.querySelector('.theme-option[aria-pressed=true]')?.textContent,
    timeColor:[...document.querySelectorAll('.text')].find(e=>e.textContent==='13:07')?.querySelector('span')?.style.color,
    feedPreview:[...document.querySelectorAll('.text')].find(e=>e.dataset.name.startsWith('I worry'))?.querySelector('.text-content')?.style.transform
   }));
   const frame=source.nodes[result.nodeId].document,lookup=new Map();function walk(n){lookup.set(n.id,n);for(const c of n.children||[])walk(c)}walk(frame);
   let maxDelta=0;for(const n of result.nodes){const ref=lookup.get(n.id);if(!ref)continue;const r={...ref.absoluteBoundingBox};const delta=Math.max(Math.abs(n.x-(r.x-frame.absoluteBoundingBox.x)),Math.abs(n.y-(r.y-frame.absoluteBoundingBox.y)),Math.abs(n.w-r.width),Math.abs(n.h-r.height));maxDelta=Math.max(maxDelta,delta);assert(delta<.05,`${screen}/${theme}: ${n.id} geometry ${delta}`);}
   assert.equal(result.logo,'a');assert.equal(result.color,theme==='dark'?'#FFFFFF':'#000000');assert.deepEqual(result.broken,[]);assert.deepEqual(result.foreign,[]);
   assert(result.buttons.every(x=>x.w>=44&&x.h>=44),JSON.stringify(result.buttons.filter(x=>x.w<44||x.h<44)));
   result.marks.forEach(x=>assert.equal(x.filter.includes('invert(1)'),x.surface==='dark'));
   if(screen==='settings')assert.equal(result.activeTheme,theme==='dark'?'다크':'라이트');
   // Korean edition cover uses a dark upper field.
   if(screen==='edition'&&theme==='dark')assert.equal(result.timeColor,'white');
   if(screen==='feed')assert(!result.feedPreview||result.feedPreview==='translate(0px, 0px)');
   report.frames.push({screen,theme,checkedSourceBoxes:result.nodes.length,maxDelta,marks:result.marks.length,buttons:result.buttons.length});
  }
  // Read back control must be clickable (no pointer-events override from the brand header).
  await p.goto('http://127.0.0.1:8774/app.html?screen=read&theme=light');await ready();await p.getByRole('button',{name:'오늘로 돌아가기',exact:true}).click();await p.waitForURL(/screen=home/);await ready();report.interactions.push('reader back control');
  for(const theme of ['light','dark']){
   await p.goto(`http://127.0.0.1:8774/app.html?screen=mini&theme=${theme}`);await ready();const play=p.getByRole('button',{name:'미니 플레이어 재생',exact:true});const before=await play.getAttribute('aria-pressed');await play.click();assert.notEqual(await play.getAttribute('aria-pressed'),before);await play.click();await p.getByRole('button',{name:'미니 플레이어 10초 뒤로',exact:true}).click();await p.getByRole('button',{name:'전체 플레이어 열기',exact:true}).click();await p.waitForURL(/screen=player/);await ready();report.interactions.push('mini play/back/open '+theme);
  }
  await p.goto('http://127.0.0.1:8774/app.html?screen=edition&theme=dark');await ready();await p.getByRole('button',{name:'회차 전체 듣기',exact:true}).click();await p.waitForURL(/screen=player/);report.interactions.push('edition play');
  await p.goto('http://127.0.0.1:8774/app.html?screen=settings&theme=light');await ready();await p.getByRole('button',{name:'다크',exact:true}).click();await p.waitForURL(/theme=dark/);await ready();assert.equal(await p.locator('.theme-option[aria-pressed=true]').innerText(),'다크');report.interactions.push('theme selection follows actual theme');
  assert.deepEqual(errors,[]);report.passed=true;fs.writeFileSync(path.join(dir,'verification/system-audit.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({passed:true,frames:report.frames.length,sourceBoxes:report.frames.reduce((s,r)=>s+r.checkedSourceBoxes,0),maxDelta:Math.max(...report.frames.map(r=>r.maxDelta)),interactions:report.interactions}));
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
