const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');
const data=JSON.parse(fs.readFileSync(path.join(__dirname,'comparison.json')));
const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const links=[...html.matchAll(/(?:href|src|data-image)="([^"]+)"/g)].map(m=>m[1]);
for(const link of links){
 if(link.startsWith('#')){assert(html.includes('id="'+link.slice(1)+'"'));continue;}
 if(link==='/'||/^https?:/.test(link))continue;
 assert(fs.existsSync(path.resolve(__dirname,link)),'Missing link '+link);
}
assert.equal(data.screens.length,30);assert.equal(new Set(data.screens.map(s=>s.screen)).size,30);
assert.equal(data.screens.filter(s=>s.actual).length,data.summary.captured);
assert.equal(data.screens.filter(s=>s.qaResult==='미검증').length,data.summary.unverified);
assert.equal(data.screens.filter(s=>s.qaResult==='차이 있음').length,data.summary.differences);
assert.equal(data.screens.filter(s=>s.qaResult==='주요 이상 없음').length,data.summary.noMajorIssue);
assert.equal((html.match(/<section id="group-/g)||[]).length,7);
assert.equal((html.match(/<article id=/g)||[]).length,30);
assert.equal((html.match(/loading="lazy"/g)||[]).length,60);
assert(data.screens.every(s=>s.mode==='dark'));
assert(data.screens.find(s=>s.screen==='comments-reply-keyboard').capture.keyboardVisible);
assert(data.screens.find(s=>s.screen==='article-related-stories').actual.endsWith('-bottom.png'));
const result={checkedAt:new Date().toISOString(),links:links.length,images:60,groups:7,states:30,summary:data.summary,priorities:Object.fromEntries(['P1','P2','P3'].map(p=>[p,data.screens.flatMap(s=>s.findings).filter(f=>f.priority===p).length])),result:'passed'};
fs.writeFileSync(path.join(__dirname,'validation.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));
