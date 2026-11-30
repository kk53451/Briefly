const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawnSync } = require('node:child_process');
const repo = path.resolve(__dirname,'../..');
const iteration = Number(process.argv[2] || 1);
const out = path.join(repo,'docs/qa/mimikyu/2026-10-27',`iteration-${iteration}`);
const source = iteration===0 ? path.join(repo,'docs/qa/qa-compare/2026-10-27-implementation') : out;
const capture = JSON.parse(fs.readFileSync(path.join(source,'captures.json'),'utf8'));
const script = path.join(os.homedir(),'.mimikyu/scripts/compare.py');
const results=[];
for(const ref of capture.results){
  const destination=path.join(out,ref.screen);fs.mkdirSync(destination,{recursive:true});
  const report=path.join(destination,'compare.json');
  const reference=path.join(repo,'docs/design/mimikyu/references',ref.node_id.replace(':','-')+'.png');
  const run=spawnSync('python',[script,reference,path.join(source,ref.actual),'--regions','--iteration',String(iteration),'--output-dir',destination,'--json-output',report],{encoding:'utf8',windowsHide:true});
  if(run.status!==0){results.push({screen:ref.screen,error:run.stderr,gate:false});continue;}
  const values=JSON.parse(fs.readFileSync(report,'utf8'));
  const minimumRegion=Math.min(...Object.values(values.regions));
  results.push({screen:ref.screen,nodeId:ref.node_id,...values,minimumRegion,gate:values.overall_match>=99&&minimumRegion>=99});
  console.log(`${ref.screen}: ${values.overall_match}% / min ${minimumRegion}%`);
}
const summary={iteration,threshold:30,gate:results.every(r=>r.gate),results};
fs.writeFileSync(path.join(out,'pixel-results.json'),JSON.stringify(summary,null,2));
if(!summary.gate)process.exitCode=1;
