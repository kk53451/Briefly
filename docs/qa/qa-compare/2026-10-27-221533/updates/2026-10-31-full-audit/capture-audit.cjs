const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),crypto=require('node:crypto');
const q=path.resolve(__dirname,'../..'),repo=path.resolve(q,'../../../..'),cap=path.join(q,'captures/2026-10-31-full-audit'),pairs=path.join(__dirname,'pairs');
const n=require(q+'/capture-native.cjs'),sharp=require(repo+'/client/node_modules/sharp');
const hash=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
async function pair(screen,file){
  const ref=q+'/references/'+screen+'.png',a=await sharp(ref).metadata(),b=await sharp(file).metadata();
  const left=await sharp(ref).resize({width:Math.round(a.width*1.5)}).png().toBuffer(),right=await sharp(file).resize({width:Math.round(b.width/2.625*1.5)}).png().toBuffer();
  const l=await sharp(left).metadata(),r=await sharp(right).metadata();
  await sharp({create:{width:l.width+r.width+24,height:Math.max(l.height,r.height)+46,channels:3,background:'#333333'}}).composite([{input:Buffer.from('<svg width="1200" height="40"><text x="8" y="27" fill="white" font-size="20">Figma original | Note9 current | '+screen+'</text></svg>'),top:0,left:0},{input:left,left:0,top:46},{input:right,left:l.width+24,top:46}]).png().toFile(pairs+'/'+screen+'.png');
}
async function main(){
  n.verify();fs.mkdirSync(cap,{recursive:true});fs.mkdirSync(pairs,{recursive:true});
  const old=JSON.parse(fs.readFileSync(q+'/comparison.json')),source=JSON.parse(fs.readFileSync('C:/BrieflyReleaseEvidence/home-grid-width-20261031/source-manifest.json')),build=JSON.parse(fs.readFileSync('C:/BrieflyReleaseEvidence/home-grid-width-20261031/apk-manifest.json'));
  for(const row of source.files)if(hash(fs.readFileSync(repo+'/client/'+row.file))!==row.sha256)throw Error('Source differs from installed build: '+row.file);
  const pkg=n.call(['shell','pm','path','com.briefly.preview']).trim().replace('package:',''),installed=n.call(['shell','sha256sum',pkg]).split(/\s/)[0];if(installed!==build.sha256)throw Error('Installed APK mismatch');
  for(const name of ['index.html','REPORT.md','comparison.json','validation.json'])if(!fs.existsSync(__dirname+'/previous-'+name))fs.copyFileSync(q+'/'+name,__dirname+'/previous-'+name);
  build.reverified={at:new Date().toISOString(),sha256:installed,sourceFiles:source.files.length,model:'SM-N960N',serial:'280858a469217ece',adbPort:5038};fs.writeFileSync(__dirname+'/apk-manifest.json',JSON.stringify(build,null,2));fs.writeFileSync(__dirname+'/source-manifest.json',JSON.stringify(source,null,2));
  if(!fs.existsSync(cap+'/manifest.json'))fs.writeFileSync(cap+'/manifest.json',JSON.stringify({startedAt:new Date().toISOString(),results:[],failures:[],apkSha256:installed,commit:cp.execFileSync('git',['rev-parse','HEAD'],{cwd:repo,encoding:'utf8'}).trim()},null,2));
  const routes=new Map(JSON.parse(fs.readFileSync(q+'/routes.json')).map(row=>[row.screen,row.route]));
  const selected=process.argv.slice(2),screens=selected.length?old.screens.filter(s=>selected.includes(s.screen)):old.screens;
  for(const s of screens){
    if(fs.existsSync(pairs+'/'+s.screen+'.png'))continue;
    const route=routes.get(s.screen);
    try{
      n.call(['shell','am','force-stop','com.briefly.preview']);
      const result=cp.spawnSync(process.execPath,[q+'/capture-native.cjs','capture',s.screen,route,'Fresh full audit; local fixtures; existing preferences retained; cold route entry; no real server action.'],{env:{...process.env,BRIEFLY_CAPTURE_EVIDENCE:cap},encoding:'utf8',windowsHide:true});if(result.status)throw Error(result.stderr||result.stdout);
      let mf=JSON.parse(fs.readFileSync(cap+'/manifest.json')),row=mf.results.find(r=>r.screen===s.screen);
      if(s.screen==='article-related-stories'){
        const viewport=n.nodes(fs.readFileSync(cap+'/'+s.screen+'.xml','utf8')).find(x=>x['resource-id']?.endsWith('design-article-scroll'))||n.nodes(n.xml('audit-related-start')).find(x=>x.scrollable==='true');if(!viewport)throw Error('Related viewport missing');
        const [x1,y1,x2,y2]=viewport.bounds.match(/\d+/g).map(Number);for(let i=0;i<3;i++){n.call(['shell','input','swipe',String(Math.round((x1+x2)/2)),String(y2-100),String(Math.round((x1+x2)/2)),String(y1+100),'450']);await n.wait(400);}
        const xml=n.xml('audit-related-bottom'),png=n.call(['exec-out','screencap','-p'],true);fs.writeFileSync(cap+'/article-related-stories-bottom.png',png);fs.writeFileSync(cap+'/article-related-stories-bottom.xml',xml);
        row.initialCapture={...row};row.actual='article-related-stories-bottom.png';row.pngSha256=hash(png);row.capturedAt=new Date().toISOString();row.notes.push('Three upward swipes within observed article scroll viewport to match reference bottom state.');fs.writeFileSync(cap+'/manifest.json',JSON.stringify(mf,null,2));fs.writeFileSync(cap+'/'+s.screen+'.json',JSON.stringify(row,null,2));
      }
      await pair(s.screen,cap+'/'+row.actual);console.log('READY '+s.screen);
    }catch(error){const mf=JSON.parse(fs.readFileSync(cap+'/manifest.json'));mf.failures.push({screen:s.screen,error:error.message,at:new Date().toISOString()});fs.writeFileSync(cap+'/manifest.json',JSON.stringify(mf,null,2));console.log('FAILED '+s.screen+': '+error.message);}
  }
  const mf=JSON.parse(fs.readFileSync(cap+'/manifest.json'));mf.finishedAt=new Date().toISOString();fs.writeFileSync(cap+'/manifest.json',JSON.stringify(mf,null,2));console.log({captured:mf.results.length,failures:mf.failures.length});
}
main().catch(error=>{console.error(error);process.exitCode=1});
