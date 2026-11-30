const fs = require('node:fs'), path = require('node:path'), cp = require('node:child_process'), crypto = require('node:crypto'), assert = require('node:assert/strict');
const q = path.resolve(__dirname, '../..'), repo = path.resolve(q, '../../../..');
const cap = q + '/captures/2026-10-31-findings-fixes', pairs = __dirname + '/pairs';
const n = require(q + '/capture-native.cjs'), sharp = require(repo + '/client/node_modules/sharp');
const hash = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const selected = ['article-detail','article-related-stories','home-recent-timeline','home-world','onboarding-publishers','notification-preferences','article-audio-player','comments-reply-keyboard','comments-thread','podcast-episodes','podcast-home','podcast-player','podcast-home-mini-player-bottom','podcast-show-detail'];
async function pair(screen, actual) {
  const a = await sharp(q + '/references/' + screen + '.png').metadata();
  const left = await sharp(q + '/references/' + screen + '.png').resize({ width: Math.round(a.width * 1.5) }).png().toBuffer();
  const right = await sharp(actual).resize({ width: Math.round(1080 / 2.625 * 1.5) }).png().toBuffer();
  const l = await sharp(left).metadata(), r = await sharp(right).metadata();
  await sharp({ create: { width: l.width + r.width + 24, height: Math.max(l.height, r.height) + 46, channels: 3, background: '#333333' } }).composite([
    { input: Buffer.from('<svg width="1200" height="40"><text x="8" y="27" fill="white" font-size="20">Figma original | Note9 after fixes | ' + screen + '</text></svg>'), top: 0, left: 0 },
    { input: left, left: 0, top: 46 }, { input: right, left: l.width + 24, top: 46 }
  ]).png().toFile(pairs + '/' + screen + '.png');
}
async function main() {
  n.verify(); fs.mkdirSync(cap, { recursive: true }); fs.mkdirSync(pairs, { recursive: true });
  const source = JSON.parse(fs.readFileSync(__dirname + '/source-manifest.json')), build = JSON.parse(fs.readFileSync(__dirname + '/apk-manifest.json'));
  for (const file of source.files) assert.equal(hash(fs.readFileSync(repo + '/client/' + file.file)), file.sha256, 'Source changed ' + file.file);
  const pkg = n.call(['shell','pm','path','com.briefly.preview']).trim().replace('package:', '');
  const installed = n.call(['shell','sha256sum',pkg]).split(/\s/)[0]; assert.equal(installed, build.sha256);
  build.installed = { verifiedAt: new Date().toISOString(), sha256: installed, model: 'SM-N960N', serial: '280858a469217ece', adbPort: 5038 };
  fs.writeFileSync(__dirname + '/apk-manifest.json', JSON.stringify(build, null, 2));
  fs.writeFileSync(source.evidence + '/apk-manifest.json', JSON.stringify(build, null, 2));
  const mfPath = cap + '/manifest.json';
  if (!fs.existsSync(mfPath)) fs.writeFileSync(mfPath, JSON.stringify({ startedAt: new Date().toISOString(), results: [], failures: [], selected, apkSha256: installed, commit: cp.execFileSync('git',['rev-parse','HEAD'],{cwd:repo,encoding:'utf8'}).trim() }, null, 2));
  const routes = JSON.parse(fs.readFileSync(q + '/routes.json'));
  for (const screen of selected) {
    if (fs.existsSync(pairs + '/' + screen + '.png')) continue;
    const route = routes.find(row => row.screen === screen).route;
    try {
      n.call(['shell','am','force-stop','com.briefly.preview']);
      const result = cp.spawnSync(process.execPath,[q + '/capture-native.cjs','capture',screen,route,'Post-fix native review; local fixtures; existing preferences retained; cold route entry; no server action.'],{env:{...process.env,BRIEFLY_CAPTURE_EVIDENCE:cap},encoding:'utf8',windowsHide:true});
      if (result.status) throw Error(result.stderr || result.stdout);
      const mf = JSON.parse(fs.readFileSync(mfPath)), row = mf.results.find(r => r.screen === screen);
      if (screen === 'article-related-stories') {
        const viewport = n.nodes(fs.readFileSync(cap + '/' + screen + '.xml','utf8')).find(x => x['resource-id']?.endsWith('design-article-scroll'));
        assert(viewport, 'Related viewport missing'); const [x1,y1,x2,y2] = viewport.bounds.match(/\d+/g).map(Number);
        for (let i = 0; i < 3; i++) { n.call(['shell','input','swipe',String(Math.round((x1+x2)/2)),String(y2-100),String(Math.round((x1+x2)/2)),String(y1+100),'450']); await n.wait(400); }
        const xml = n.xml('fixes-related-bottom'), png = n.call(['exec-out','screencap','-p'],true);
        fs.writeFileSync(cap + '/article-related-stories-bottom.png',png); fs.writeFileSync(cap + '/article-related-stories-bottom.xml',xml);
        row.initialCapture = {...row}; row.actual = 'article-related-stories-bottom.png'; row.pngSha256 = hash(png); row.capturedAt = new Date().toISOString(); row.notes.push('Three upward swipes within observed article viewport to match reference bottom state.');
        fs.writeFileSync(mfPath,JSON.stringify(mf,null,2)); fs.writeFileSync(cap + '/' + screen + '.json',JSON.stringify(row,null,2));
      }
      await pair(screen, cap + '/' + row.actual); console.log('READY ' + screen);
    } catch (error) {
      const mf = JSON.parse(fs.readFileSync(mfPath)); mf.failures.push({screen,error:error.message,at:new Date().toISOString()}); fs.writeFileSync(mfPath,JSON.stringify(mf,null,2)); console.log('FAILED ' + screen + ': ' + error.message);
    }
  }
  const mf = JSON.parse(fs.readFileSync(mfPath)); mf.finishedAt = new Date().toISOString(); fs.writeFileSync(mfPath,JSON.stringify(mf,null,2)); console.log({captured:mf.results.length,failures:mf.failures.length});
}
main().catch(error => { console.error(error); process.exitCode = 1; });
