const fs = require('node:fs'), path = require('node:path'), cp = require('node:child_process');
const q = 'D:/Github/Briefly/docs/qa/qa-compare/2026-10-27-221533';
const cap = q + '/captures/2026-10-28-sign-in-onset-fix';
const n = require(q + '/capture-native.cjs');
async function main() {
  n.verify();
  const build = JSON.parse(fs.readFileSync(path.join(__dirname, 'apk-manifest.json')));
  const packagePath = n.call(['shell', 'pm', 'path', 'com.briefly.preview']).trim().replace('package:', '');
  const installedHash = n.call(['shell', 'sha256sum', packagePath]).split(/\s/)[0];
  if (installedHash !== build.sha256) throw Error('Wrong installed APK');
  build.installed = {verifiedAt: new Date().toISOString(), sha256: installedHash, model: 'SM-N960N', serial: '280858a469217ece', adbPort: 5038};
  fs.writeFileSync(path.join(__dirname, 'apk-manifest.json'), JSON.stringify(build, null, 2));
  fs.mkdirSync(cap, {recursive: true});
  if (fs.existsSync(cap + '/manifest.json')) throw Error('Capture already exists');
  fs.writeFileSync(cap + '/manifest.json', JSON.stringify({results: [], failures: []}));
  for (const [label, route] of [['sign-in', '/sign-in'], ['sign-in-complete', '/sign-in?preview=complete']]) {
    await n.open('/');
    const result = cp.spawnSync(process.execPath, [q + '/capture-native.cjs', 'capture', label, route, 'Login onset fix. Original layout and Android safe area preserved.'], {env: {...process.env, BRIEFLY_CAPTURE_EVIDENCE: cap}, encoding: 'utf8', windowsHide: true});
    if (result.status) throw Error(result.stderr);
    console.log('Captured ' + label);
  }
  const before = n.nodes(fs.readFileSync(q + '/captures/2026-10-28-sign-in-motion/sign-in.xml', 'utf8'));
  const after = n.nodes(fs.readFileSync(cap + '/sign-in.xml', 'utf8'));
  const labels = ['로그인', '이메일', '비밀번호'];
  const bounds = labels.map(label => ({label, before: before.find(node => node['content-desc'] === label)?.bounds, after: after.find(node => node['content-desc'] === label)?.bounds}));
  if (!bounds.every(row => row.before && row.before === row.after)) throw Error('Layout changed: ' + JSON.stringify(bounds));
  fs.writeFileSync(cap + '/layout-verification.json', JSON.stringify({at: new Date().toISOString(), bounds, unchanged: true, apkSha256: build.sha256, scope: 'Login form geometry and Android device geometry only; explicit visual preview is not real authentication.'}, null, 2));
}
main().catch(error => {console.error(error); process.exitCode = 1;});
