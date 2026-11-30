// Visual and behavior QA for this local design prototype; no production services.
const fs=require('fs'),path=require('path');
const modules=process.env.BRIEFLY_NODE_MODULES;
const {chromium}=require(modules?path.join(modules,'playwright'):'playwright');
const root=path.resolve(__dirname,'..'),out=path.join(root,'previews');fs.mkdirSync(out,{recursive:true});
const tokens=require('../tokens.json');
function luminance(h){let rgb=h.replace('#','').match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;}
function contrast(a,b){let x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)}
const pairs=[['text.primary','background',4.5],['text.primary','surface',4.5],['text.secondary','background',4.5],['text.secondary','surface',4.5],['action.onPrimary','action.primary',4.5],['selection.text','selection',4.5],['player.foreground','player.background',4.5],['player.onButton','player.button',4.5],['player.track','player.background',3],['player.progress','player.background',3],['border.control','surface',3],['focus','surface',3],['chrome.muted','chrome',4.5],...['success','warning','error'].flatMap(s=>[['status.'+s,'surface',4.5],['status.'+s,'background',4.5]])];
let report={date:'2026-10-24',contrast:[],layout:[],flows:[],errors:[]};
for(const [fg,bg] of [['cover.foreground','cover.background'],['cover.onStrong','cover.strong'],['content.onSage','content.sage'],['content.onStone','content.stone']])pairs.push([fg,bg,4.5]);
for(const mode of ['light','dark'])for(const [fg,bg,min]of pairs){const ratio=contrast(tokens.colors[fg][mode],tokens.colors[bg][mode]);report.contrast.push({mode,foreground:fg,background:bg,ratio:Number(ratio.toFixed(2)),min,pass:ratio>=min});}
(async()=>{
 const browser=await chromium.launch({headless:true,channel:process.env.BRIEFLY_BROWSER_CHANNEL||'msedge'});
 const page=await browser.newPage({viewport:{width:1440,height:1100},deviceScaleFactor:1});
 page.on('pageerror',e=>report.errors.push(String(e)));
 page.on('response',r=>{if(r.status()>=400)report.errors.push(r.status()+' '+r.url())});
 const base='http://127.0.0.1:8771/';
 for(const tab of ['screens','logos','system','reference']){
  await page.goto(base+'#'+tab);await page.waitForTimeout(400);await page.evaluate(()=>document.fonts.ready);await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
  await page.screenshot({path:path.join(out,tab+'-desktop.png'),fullPage:tab==='logos'});
 }
 for(const width of [320,390])for(const theme of ['light','dark'])for(const screen of ['home','read','detail','player','search','settings','sources','saved','mini']){
  await page.setViewportSize({width,height:844});await page.goto(base+`app.html?screen=${screen}&theme=${theme}`);await page.evaluate(()=>document.fonts.ready);
  const bounds=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,client:document.documentElement.clientWidth,images:[...document.images].filter(i=>!i.complete||!i.naturalWidth).length,unmappedStrokes:[...document.querySelectorAll('svg [stroke]')].filter(x=>x.getAttribute('stroke')!=='currentColor').length}));
  report.layout.push({width,theme,screen,...bounds,pass:bounds.scroll<=width&&bounds.images===0&&bounds.unmappedStrokes===0});
  if(width===390&&['home','read','player'].includes(screen))await page.screenshot({path:path.join(out,`${screen}-${theme}-${width}.png`)});
  if(width===320&&screen==='read')await page.screenshot({path:path.join(out,`read-${theme}-320.png`),fullPage:true});
  if(width===390&&screen==='mini')await page.screenshot({path:path.join(out,`mini-${theme}-390.png`)});
 }
 await page.goto(base+'app.html');
 await page.locator('[data-action="read"][data-topic="0"]').first().click();
 if(!await page.locator('h1').textContent().then(t=>t.includes('버스')))throw Error('read transition');
 await page.locator('[data-action="play-topic"]').click();
 await page.locator('[data-action="chapter"][data-topic="1"]').click();
 await page.locator('[data-action="toggle"]').click();
 await page.locator('[data-action="read-current"]').first().click();
 if(!await page.locator('h1').textContent().then(t=>t.includes('도서관')))throw Error('segment mismatch');
 report.flows.push('Home → issue → segment → chapter 2 → read same issue');
 await page.locator('[data-action="sources"]').first().click();
 await page.locator('.actions [data-action="save"]').click();
 await page.locator('[data-action="saved"]').click();
 if(!await page.locator('.issue-row').textContent().then(t=>t.includes('도서관')))throw Error('saved issue missing');
 await page.reload();
 await page.locator('[data-action="saved"]').click();
 if(await page.locator('.issue-row').count()!==1)throw Error('saved persistence');
 report.flows.push('Sources → save → saved list; persists on reload');
 await page.goto(base+'app.html?screen=search');await page.locator('#query').fill('도서관');
 if(await page.locator('.issue-row').count()!==1)throw Error('search filter');await page.locator('#query').fill('없는검색어');
 if(!await page.locator('#results').textContent().then(t=>t.includes('검색 결과가 없어요')))throw Error('empty search');report.flows.push('Search result + empty result');
 await page.goto(base+'app.html?screen=settings');await page.locator('[data-action="theme-dark"]').click();await page.locator('#font-size').selectOption('22');await page.locator('[data-action="read"]').click();
 await page.screenshot({path:path.join(out,'read-dark-large-text.png'),fullPage:true});
 if(await page.locator('.prose').evaluate(e=>getComputedStyle(e).fontSize)!=='22px')throw Error('font setting');report.flows.push('Dark mode and 22px reading text');
 await page.setViewportSize({width:320,height:844});await page.goto(base+'#logos');
 await page.locator('[data-shortlist="b"]').click();await page.locator('#only-shortlist').click();
 if(await page.locator('.logo-card').count()!==1)throw Error('shortlist filter');
 await page.locator('#invert-logos').click();if(!await page.locator('#logo-grid').evaluate(e=>e.classList.contains('inverted')))throw Error('invert');report.flows.push('Logo shortlist + filter + inversion (no approval)');
 const board=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,client:document.documentElement.clientWidth}));report.layout.push({width:320,screen:'logo-board',...board,pass:board.scroll<=320});
 await page.waitForFunction(()=>getComputedStyle(document.querySelector('.logo-canvas')).backgroundColor==='rgb(0, 0, 0)');
 await page.screenshot({path:path.join(out,'logos-mobile.png'),fullPage:true,animations:'disabled'});
 await page.setViewportSize({width:320,height:844});await page.goto(base+'app.html?screen=mini&theme=dark');await page.locator('[data-action="font"]').click();await page.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));
 await page.screenshot({path:path.join(out,'reading-end-large-320.png')});
 const footerClear=await page.locator('.actions').last().evaluate(e=>e.getBoundingClientRect().bottom<=document.querySelector('.bottom').getBoundingClientRect().top);
 if(!footerClear)throw Error('reading footer hidden under player');report.flows.push('320px / 22px reading: final actions clear of mini player');
 await browser.close();
 fs.writeFileSync(path.join(root,'qa-results.json'),JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify({contrast:report.contrast.length,failedContrast:report.contrast.filter(x=>!x.pass),layout:report.layout.length,failedLayout:report.layout.filter(x=>!x.pass),flows:report.flows,errors:report.errors},null,2));
 if(report.contrast.some(x=>!x.pass)||report.layout.some(x=>!x.pass)||report.errors.length)process.exitCode=1;
})().catch(e=>{console.error(e);process.exit(1)});
