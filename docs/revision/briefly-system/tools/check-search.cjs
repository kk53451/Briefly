const fs=require('fs'),path=require('path'),assert=require('assert/strict');
const deps='C:/Users/PC/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/';
const {chromium}=require(deps+'playwright'),sharp=require(deps+'sharp');
const dir=path.resolve(__dirname,'..'),kit=path.resolve(dir,'../../design/assets/news-podcast-ui-kit');
const source=JSON.parse(fs.readFileSync(path.join(dir,'../briefly-kit-exact/designs/figma-data.json')));
const cases=[['home','light','8201:25542'],['home','dark','8201:26057'],['search','dark','8201:27736'],['search','light','8201:27736'],['mini','dark','8201:28928']];
(async()=>{const b=await chromium.launch(),report={passed:false,frames:[],interactions:[]},tiles=[];try{
 const p=await b.newPage({viewport:{width:375,height:812},deviceScaleFactor:2});const errors=[];p.on('pageerror',e=>errors.push(e.message));
 for(const [route,theme,id] of cases){
  await p.goto(`http://127.0.0.1:8774/app.html?screen=${route}&theme=${theme}`);await p.waitForSelector('body[data-product-ready=true]');
  const frame=source.nodes[id].document;let pill;function walk(n){if(n.id.endsWith('1858:2800'))pill=n;for(const c of n.children||[])walk(c)}walk(frame);
  const expected={x:pill.absoluteBoundingBox.x-frame.absoluteBoundingBox.x,y:pill.absoluteBoundingBox.y-frame.absoluteBoundingBox.y,width:pill.width,height:pill.height};
  const actual=await p.evaluate(()=>{const control=document.querySelector('.search-control'),icon=control.querySelector('img'),text=control.querySelector('.search-input,.search-label');const box=e=>{const r=e.getBoundingClientRect();return{x:r.x,y:r.y,width:r.width,height:r.height}};return{control:box(control),icon:box(icon),text:box(text),font:getComputedStyle(text).fontSize,line:getComputedStyle(text).lineHeight,padding:getComputedStyle(text).padding,radius:getComputedStyle(control).borderRadius}});
  for(const key of ['x','y','width','height'])assert(Math.abs(actual.control[key]-expected[key])<.02);
  assert.equal(actual.icon.width,20);assert.equal(actual.icon.height,20);assert.equal(actual.text.height,24);assert.equal(actual.font,'16px');assert.equal(actual.line,'24px');assert.equal(actual.radius,'24px');
  const gap=actual.text.x-actual.icon.x-actual.icon.width,centerDelta=(actual.icon.x+actual.text.x+actual.text.width)/2-(expected.x+expected.width/2);
  assert(Math.abs(gap-8)<.02);assert(Math.abs(centerDelta)<.02);assert.equal(actual.icon.y+10,70);assert.equal(actual.text.y+12,70);
  const screenshot=await p.screenshot();const current=await sharp(screenshot).resize(375,812).png().toBuffer();
  let surfaceMatch=null;
  if(!(route==='search'&&theme==='light')){
   const file=path.join(kit,'screens',theme,id.replace(':','-')+'.png');const reference=await sharp(file).extract({left:16,top:48,width:expected.width,height:44}).removeAlpha().raw().toBuffer();const actualPixels=await sharp(current).extract({left:16,top:48,width:expected.width,height:44}).removeAlpha().raw().toBuffer();let count=0,matched=0;
   for(let y=0;y<44;y++)for(let x=0;x<expected.width;x++){if(y>=8&&y<36&&x>=20&&x<expected.width-20)continue;const offset=(y*expected.width+x)*3;count++;if(Math.max(...[0,1,2].map(k=>Math.abs(reference[offset+k]-actualPixels[offset+k])))<=8)matched++;}
   surfaceMatch=matched/count*100;assert(surfaceMatch>=99,`${route}/${theme}: pill boundary match ${surfaceMatch}`);
   const row=tiles.length/3;for(const [col,buffer] of [[0,fs.readFileSync(file)],[1,await sharp(path.join(dir,'previews/search-before',`${route}-${theme}.png`)).resize(375,812).png().toBuffer()],[2,current]])tiles.push({input:await sharp(buffer).extract({left:0,top:44,width:375,height:52}).png().toBuffer(),left:col*375,top:row*84+28});
  }
  report.frames.push({route,theme,expected,actual,gap,centerDelta,surfaceMatch,scope:'pill outer surface excludes text/icon; Korean label tested by geometry, not English pixels'});
  if(route==='search'){
   const input=p.getByRole('searchbox',{name:'회차·이슈 검색'});await input.fill('음악');assert.equal(await p.locator('.result').count(),1);assert.equal(await p.locator('.search-control').getAttribute('class'),'search-control editing');
   const focus=await input.boundingBox();assert.equal(focus.x,60);assert(focus.x+focus.width<=343);await input.fill('');await input.press('Tab');assert(!(await p.locator('.search-control').getAttribute('class')).includes('editing'));report.interactions.push(theme+': input/filter/clear/blur');
  }else{await p.getByRole('button',{name:'회차와 이슈 검색',exact:true}).click();await p.waitForURL(/screen=search/);report.interactions.push(route+'/'+theme+': opens search');}
 }
 assert.deepEqual(errors,[]);report.passed=true;
 const labels=['home / light','home / dark','search / dark','mini / dark'];
 labels.forEach((l,i)=>tiles.push({input:Buffer.from(`<svg width="1125" height="28"><rect width="1125" height="28" fill="#eee"/><g font-family="sans-serif" font-size="13" fill="#111"><text x="16" y="20">${l} — KIT ORIGINAL</text><text x="391" y="20">BEFORE</text><text x="766" y="20">AFTER</text></g></svg>`),left:0,top:i*84}));
 await sharp({create:{width:1125,height:336,channels:3,background:'#eee'}}).composite(tiles).png().toFile(path.join(dir,'previews/search-alignment-comparison.png'));
 fs.writeFileSync(path.join(dir,'verification/search-alignment.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({passed:true,frames:report.frames.map(f=>({route:f.route,theme:f.theme,centerDelta:f.centerDelta,surfaceMatch:f.surfaceMatch})),interactions:report.interactions}));
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
