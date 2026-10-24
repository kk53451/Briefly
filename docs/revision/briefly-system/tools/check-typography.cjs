const {chromium}=require('C:/Users/PC/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs=require('fs'),path=require('path'),assert=require('assert/strict');
(async()=>{
 const browser=await chromium.launch(),results=[];
 try{
  for(const screen of ['home','feed','read','edition','player','mini','search','settings'])for(const theme of ['light','dark']){
   const page=await browser.newPage({viewport:{width:375,height:812}});
   await page.goto(`http://127.0.0.1:8774/app.html?screen=${screen}&theme=${theme}`);
   await page.waitForSelector('body[data-product-ready="true"]');
   const audit=await page.evaluate(()=>{
    const expected=new Map();function walk(n){if(n.sourceFontWeight)expected.set(n.id,n);for(const c of n.children||[])walk(c)}walk(root);
    const mapped=[...document.querySelectorAll('.text')].filter(e=>expected.has(e.dataset.nodeId)).flatMap(e=>{
     const n=expected.get(e.dataset.nodeId);
     return [...e.querySelectorAll('.text-content span')].map((span,i)=>{
      const spec=n.segments[i],css=getComputedStyle(span);return {id:n.id,text:span.textContent.slice(0,50),source:spec.sourceFontWeight,expected:spec.fontWeight,actual:Number(css.fontWeight),axis:css.fontVariationSettings,family:css.fontFamily};
     });
    });
    const selectors={'.article-scroll h1':500,'.article-scroll p':400,'.article-scroll h2':500,'.product-button':400,'.search-results h2':400,'.result':500,'.result small':400,'.navigation-item':400};
    const components=Object.entries(selectors).flatMap(([selector,weight])=>[...document.querySelectorAll(selector)].map(e=>({selector,expected:weight,actual:Number(getComputedStyle(e).fontWeight),overflow:e.scrollWidth>e.clientWidth+1})));
    return {mapped,components,serifReady:document.fonts.check('500 24px "Briefly Serif KR"','가나다'),uiReady:document.fonts.check('500 16px Pretendard','가나다'),synthesis:getComputedStyle(document.body).fontSynthesis};
   });
   for(const v of audit.mapped){assert.equal(v.actual,v.expected,JSON.stringify(v));assert(v.axis.includes(String(v.expected)),JSON.stringify(v));}
   for(const v of audit.components){assert.equal(v.actual,v.expected,JSON.stringify(v));assert(!v.overflow,JSON.stringify(v));}
   assert(audit.serifReady&&audit.uiReady);assert.equal(audit.synthesis,'none');
   const session=await page.context().newCDPSession(page);await session.send('DOM.enable');await session.send('CSS.enable');
   const doc=await session.send('DOM.getDocument');const selector=screen==='read'?'.article-scroll h1':'.text-content span';
   const {nodeId}=await session.send('DOM.querySelector',{nodeId:doc.root.nodeId,selector});
   audit.platformFonts=(await session.send('CSS.getPlatformFontsForNode',{nodeId})).fonts;
   if(screen==='read')assert(audit.platformFonts.some(f=>f.isCustomFont&&f.familyName.includes('Noto Serif KR')));
   results.push({screen,theme,...audit});await page.close();
  }
  const report={passed:true,frames:results.length,mappedTextRuns:results.reduce((n,r)=>n+r.mapped.length,0),results};
  fs.writeFileSync(path.resolve(__dirname,'../verification/typography.json'),JSON.stringify(report,null,2));
  console.log(`PASS: ${report.frames} screens; ${report.mappedTextRuns} Korean text runs; CSS weight and variable axes agree; component weights, no overflow, real Korean serif loaded.`);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
