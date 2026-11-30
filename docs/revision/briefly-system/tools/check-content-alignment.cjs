const fs=require('fs'),path=require('path'),assert=require('assert/strict');
const deps='C:/Users/PC/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/';
const {chromium}=require(deps+'playwright'),sharp=require(deps+'sharp');
const dir=path.resolve(__dirname,'..'),kit=path.resolve(dir,'../../design/assets/news-podcast-ui-kit');
(async()=>{const b=await chromium.launch(),report={passed:false,frames:[]};try{
 const p=await b.newPage({viewport:{width:375,height:812},deviceScaleFactor:2});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 for(const screen of ['home','feed','read','edition','player','mini','search','settings'])for(const theme of ['light','dark']){
  await p.goto(`http://127.0.0.1:8774/app.html?screen=${screen}&theme=${theme}`);await p.waitForSelector('body[data-product-ready=true]');
  const results=await p.evaluate(()=>{
   const visible=e=>e.getBoundingClientRect().width>0&&getComputedStyle(e).visibility!=='hidden';
   const r=e=>{const b=e.getBoundingClientRect();return{x:b.x,y:b.y,w:b.width,h:b.height,right:b.right,bottom:b.bottom,cx:b.x+b.width/2,cy:b.y+b.height/2}};
   const stacks=[...document.querySelectorAll('.card-copy-stack')].filter(visible).map(e=>{const [a,b]=[...e.children].filter(c=>c.classList.contains('text'));return{id:e.dataset.nodeId,parent:r(e),title:r(a),summary:r(b),gap:+e.dataset.copyGap,textTop:r(a.querySelector('.text-content')).y}});
   const rows=[...document.querySelectorAll('.duration-content,.source-content,.player-heading-content,.edition-play')].filter(visible).map(e=>{const [icon,label]=e.children;return{kind:e.className,parent:r(e),icon:r(icon),label:r(label),fontSize:getComputedStyle(label).fontSize}});
   const right=[...document.querySelectorAll('[data-content-alignment="right-edge"]')].filter(visible).map(e=>{const range=document.createRange();range.selectNodeContents(e.querySelector('.text-content'));return{box:r(e),textRight:range.getBoundingClientRect().right}});
   const playerTitle=[...document.querySelectorAll('[data-content-alignment="top"]')].filter(visible).map(e=>({box:r(e),content:r(e.querySelector('.text-content'))}));
   const single=[...document.querySelectorAll('.text')].filter(e=>visible(e)&&e.textContent==='읽기'&&e.parentElement.dataset.name?.startsWith('Property 1=44px')).map(e=>({box:r(e),parent:r(e.parentElement)}));
   const settings=[...document.querySelectorAll('.text')].filter(e=>visible(e)&&e.dataset.nodeId.endsWith('1856:13275')).map(e=>({box:r(e),label:e.textContent}));
   const buttons=[...document.querySelectorAll('.product-button')].filter(visible).map(e=>r(e));
   return{stacks,rows,right,playerTitle,single,settings,buttons};
  });
  const near=(a,b,label)=>assert(Math.abs(a-b)<.03,`${screen}/${theme} ${label}: ${a} vs ${b}`);
  for(const s of results.stacks){near(s.title.x,s.parent.x,'title inset');near(s.title.y,s.parent.y,'title top');near(s.textTop,s.parent.y,'glyph line top');near(s.summary.x,s.title.x,'copy left');near(s.summary.y-s.title.bottom,s.gap,'source copy gap');assert(s.summary.bottom<=s.parent.bottom+.03,'card copy overflow');}
  for(const row of results.rows){near(row.icon.cy,row.parent.cy,'icon vertical');near(row.label.cy,row.parent.cy,'label vertical');near(row.label.x-row.icon.right,row.kind==='duration-content'?6:8,'inline gap');if(row.kind==='source-content')near(row.label.right,row.parent.right,'source right edge');else near((row.icon.x+row.label.right)/2,row.parent.cx,'inline horizontal center');}
  for(const x of results.right)near(x.textRight,x.box.right,'metadata right edge');for(const x of results.playerTitle)near(x.content.y,x.box.y,'issue title top');for(const x of results.single){near(x.box.cx,x.parent.cx,'read button center');near(x.box.cy,x.parent.cy,'read vertical');}for(const x of results.settings)assert.equal(x.box.x,64,'settings label left');for(const x of results.buttons)assert.equal(x.h,48,'single line product button height');
  report.frames.push({screen,theme,...results});
 }
 assert.deepEqual(errors,[]);report.passed=true;
 report.counts=Object.fromEntries(['stacks','rows','right','playerTitle','single','settings','buttons'].map(k=>[k,report.frames.reduce((s,f)=>s+f[k].length,0)]));
 fs.writeFileSync(path.join(dir,'verification/content-alignment.json'),JSON.stringify(report,null,2));
 // Source / before / after crop boards; originals are evidence only, never app assets.
 const crops=[['edition-light','8201-29335','light',524,196],['mini-dark','8201-28928','dark',288,192],['player-light','8201-28985','light',44,144],['home-light','8201-25542','light',400,160],['feed-light','8203-6419','light',630,76],['settings-light','8201-29925','light',276,224]];
 let top=0;const composites=[];
 for(const [name,id,theme,y,h] of crops){const inputPaths=[path.join(kit,'screens',theme,id+'.png'),path.join(dir,'previews/content-alignment-before',name+'.png'),path.join(dir,'previews',name+'.png')];
  composites.push({input:Buffer.from(`<svg width="1125" height="30"><rect width="1125" height="30" fill="#eee"/><g fill="#111" font-family="sans-serif" font-size="13"><text x="16" y="21">${name} / KIT</text><text x="391" y="21">BEFORE</text><text x="766" y="21">AFTER</text></g></svg>`),left:0,top});top+=30;
  for(let i=0;i<3;i++)composites.push({input:await sharp(inputPaths[i]).resize(375,812).extract({left:0,top:y,width:375,height:h}).png().toBuffer(),left:i*375,top});top+=h+12;
 }
 await sharp({create:{width:1125,height:top,channels:3,background:'#eee'}}).composite(composites).png().toFile(path.join(dir,'previews/content-alignment-comparison.png'));
 console.log(JSON.stringify({passed:true,frames:report.frames.length,counts:report.counts}));
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
