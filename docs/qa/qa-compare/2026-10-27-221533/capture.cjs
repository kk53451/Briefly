const fs = require('node:fs');
const path = require('node:path');
process.env.BRIEFLY_CAPTURE_EVIDENCE=path.join(__dirname,'captures');
const h = require('./capture-native.cjs');
(async()=>{
  h.verify();
  const build = JSON.parse(fs.readFileSync(path.join(__dirname,'apk-manifest.json')));
  const apk = h.call(['shell','pm','path','com.briefly.preview']).trim().replace(/^package:/,'');
  const hash = h.call(['shell','sha256sum',apk]).trim().split(/\s+/)[0];
  if(hash!==build.sha256) throw Error('Installed APK differs');
  const manifest={startedAt:new Date().toISOString(),apkSha256:hash,sourceFingerprint:build.sourceFingerprint,commit:'726395b91580550f4cefdc226f4a40851dc0f661',workingTree:'dirty; client is untracked; source file hashes verified',theme:'dark app preference; system theme unchanged',data:'local sample fixtures; user preferences preserved',results:[],failures:[]};
  const manifestFile=path.join(__dirname,'captures/manifest.json');
  fs.writeFileSync(manifestFile,JSON.stringify(manifest,null,2));
  const rows=JSON.parse(fs.readFileSync(path.join(__dirname,'routes.json')));
  for(const row of rows){
    try {await h.capture(row.screen,row.route,['Fresh native screenshot; sample content; current preferences preserved.','Deep-link entry, initial scroll state; article related route explicitly selects related content.']);}
    catch(e){const current=JSON.parse(fs.readFileSync(manifestFile));current.failures.push({...row,error:e.message});fs.writeFileSync(manifestFile,JSON.stringify(current,null,2));console.log('CAPTURE FAILED '+row.screen+': '+e.message);}
  }
  await h.open('/');
  const current=JSON.parse(fs.readFileSync(manifestFile));current.finishedAt=new Date().toISOString();fs.writeFileSync(manifestFile,JSON.stringify(current,null,2));
  console.log(JSON.stringify({captured:current.results.length,failed:current.failures}));
})().catch(e=>{console.error(e);process.exitCode=1});
