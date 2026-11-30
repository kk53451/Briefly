const { chromium } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');
const repo = path.resolve(__dirname, '../..');
const iteration = Number(process.argv[2] || 1);
const out = path.join(repo, 'docs/qa/mimikyu/2026-10-27', `iteration-${iteration}`);
const refs = JSON.parse(fs.readFileSync(path.join(repo, 'docs/design/assets/news-podcast-ui-kit/screens-named/screen-names.json'), 'utf8')).filter(r => r.mode === 'dark');
const routes = {
  'onboarding-welcome':'/welcome', 'onboarding-interests':'/onboarding?step=interests', 'onboarding-publishers':'/onboarding?step=publishers', 'onboarding-building-feed':'/onboarding?step=building&preview=true', 'sign-in':'/sign-in',
  'home-hot-featured':'/', 'home-hot-grid':'/?view=grid','home-recent-timeline':'/?view=recent','home-world':'/?view=world','home-sports':'/?view=sports','search-trending':'/search',
  'feed-for-you':'/feed?tab=for-you','feed-following':'/feed?tab=following',
  'article-detail':'/article','article-related-stories':'/article?related=1','article-audio-player':'/article-player',
  'comments-thread':'/comments?issue=chatgpt','comments-reply-keyboard':'/comments?issue=chatgpt&reply=sample-1',
  'podcast-home':'/podcasts','podcast-home-mini-player-bottom':'/podcasts?mini=1','podcast-discover':'/shows','podcast-show-detail':'/show?id=loudest','podcast-episodes':'/episodes?show=curiosity','podcast-player':'/podcast-player','playlist-player':'/playlist',
  'profile-settings':'/settings','topics-edit':'/topics','reading-preferences-sheet':'/reading-settings','notifications-empty':'/notifications','notification-preferences':'/notification-settings',
};
async function main() {
  fs.mkdirSync(path.join(out,'captures'),{recursive:true});
  const browser = await chromium.launch();const results=[];
  try { for(const ref of refs) {
    const context=await browser.newContext({viewport:{width:375,height:812},deviceScaleFactor:1,colorScheme:'dark',reducedMotion:'reduce'});
    // The Figma sheet depicts its custom title state; the article starts at its own default.
    if(ref.screen==='reading-preferences-sheet') await context.addInitScript(()=>localStorage.setItem('briefly-client-preferences-v1',JSON.stringify({mode:'dark',saved:[],fontSize:16,lineSpacing:1.5,serif:false,bold:false,align:'left',titleSize:20,titleLineSpacing:1.8,defaultBodySize:true,defaultTitleSize:false})));
    const page=await context.newPage(); const errors=[];page.on('pageerror',e=>errors.push(e.message));
    const response=await page.goto('http://127.0.0.1:8780'+routes[ref.screen],{waitUntil:'networkidle'});
    if(!response.ok())throw new Error(`${ref.screen}: HTTP ${response.status()}`);
    await page.evaluate(async()=>{await document.fonts.ready;for(const image of document.images)image.loading='eager';await Promise.all([...document.images].map(image=>image.decode().catch(()=>{})));for(let y=0;y<=document.body.scrollHeight;y+=700){window.scrollTo(0,y);await new Promise(r=>requestAnimationFrame(r));}window.scrollTo(0,0);});
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    await page.waitForTimeout(200);
    const actual=`captures/${ref.screen}.png`;await page.screenshot({path:path.join(out,actual),fullPage:true});
    const metrics=await page.evaluate(()=>[...document.querySelectorAll('[data-testid]')].map(el=>{const r=el.getBoundingClientRect(),s=getComputedStyle(el);return {id:el.getAttribute('data-testid'),text:el.textContent?.slice(0,300),x:r.x,y:r.y,width:r.width,height:r.height,color:s.color,font:s.fontFamily,fontSize:s.fontSize,lineHeight:s.lineHeight,weight:s.fontWeight};}));
    results.push({...ref,route:routes[ref.screen],actual,errors,metrics,capturedAt:new Date().toISOString(),horizontalOverflow:await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),reference:path.relative(out,path.join(repo,'docs/design/mimikyu/references',ref.node_id.replace(':','-')+'.png')).replaceAll('\\','/')});
    await context.close();console.log(ref.screen);
  }} finally {await browser.close();}
  fs.writeFileSync(path.join(out,'captures.json'),JSON.stringify({iteration,platform:'Expo React Native Web, Chromium (supplementary; native captures are separate)',viewport:{width:375,height:812,dpr:1},results},null,2));
  if(results.some(r=>r.errors.length||r.horizontalOverflow))process.exitCode=1;
}
main().catch(e=>{console.error(e);process.exitCode=1});
