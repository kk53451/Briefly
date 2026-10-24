const {chromium}=require('C:/Users/PC/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('fs'),path=require('path'),assert=require('assert/strict');
(async()=>{
 const browser=await chromium.launch();const results=[];
 try{
  for(const theme of ['light','dark']){
   const page=await browser.newPage({viewport:{width:375,height:812}});
   for(const screen of ['home','feed','edition','settings','search','mini']){
    await page.goto(`http://127.0.0.1:8774/app.html?screen=${screen}&theme=${theme}&logo=f`);
    await page.waitForSelector('body[data-product-ready="true"]');
    const data=await page.locator('.primary-navigation').evaluate(nav=>({
     top:nav.getBoundingClientRect().top,
     sourceVisible:[...document.querySelectorAll('[data-name="_Button/Vertical Stack"]')].some(e=>e.getBoundingClientRect().width>0),
     items:[...nav.children].map(b=>{
      const r=b.getBoundingClientRect(),i=b.querySelector('img'),s=b.querySelector('span'),ir=i.getBoundingClientRect(),sr=s.getBoundingClientRect();
      return {route:b.dataset.route,current:b.getAttribute('aria-current'),x:r.x,width:r.width,height:r.height,
       iconCenter:ir.x+ir.width/2,labelCenter:sr.x+sr.width/2,align:getComputedStyle(s).textAlign,
       iconLoaded:i.complete&&i.naturalWidth>0,icon:i.getAttribute('src'),opacity:getComputedStyle(i).opacity,
       hitAligned:[[r.x+1,r.y+1],[ir.x+12,ir.y+12],[sr.x+44,sr.y+8]].every(([x,y])=>b.contains(document.elementFromPoint(x,y)))};
     })
    }));
    assert.equal(data.sourceVisible,false);assert.equal(data.items.length,4);
    assert.equal(data.top,screen==='mini'&&theme==='dark'?668:734);
    const selected=({search:'home',mini:'edition'})[screen]||screen;
    assert.deepEqual(data.items.filter(i=>i.current).map(i=>i.route),[selected]);
    data.items.forEach((item,index)=>{
     assert.equal(item.x,8+90*index);assert.equal(item.width,89);assert.equal(item.height,44);
     assert.equal(item.iconCenter,item.x+44.5);assert.equal(item.labelCenter,item.iconCenter);
     assert.equal(item.align,'center');assert(item.iconLoaded&&item.hitAligned,JSON.stringify({screen,theme,item}));
     assert.equal(item.opacity,item.current?'1':'0.5');assert(!item.icon.includes('/logos/'));
    });
    results.push({screen,theme,...data});
   }
   // Follow the actual buttons, including keyboard activation, and verify current-page state.
   for(const route of ['home','feed','edition','settings']){
    const button=page.locator(`.primary-navigation [data-route="${route}"]`);
    if(route==='settings')await button.press('Enter');else await button.click();
    await page.waitForURL(`**screen=${route}&**`);await page.waitForSelector('body[data-product-ready="true"]');
    assert.equal(await page.locator('.navigation-item[aria-current=page]').getAttribute('data-route'),route);
   }
   await page.close();
  }
  fs.writeFileSync(path.resolve(__dirname,'../verification/navigation.json'),JSON.stringify({passed:true,frames:results.length,routing:'all four destinations in both themes; settings activated with Enter',results},null,2));
  console.log('PASS: 12 navigation states, exact kit slots, centered labels/icons, hit targets, assets, current-page state, click and keyboard routes.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
