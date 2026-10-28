const fs = require('node:fs');
const path = require('node:path');
const cp = require('node:child_process');
const crypto = require('node:crypto');
const root = 'D:/Github/Briefly';
const out = __dirname;
const native = require(root + '/docs/qa/qa-compare/2026-10-27-221533/capture-native.cjs');
const endpoint = JSON.parse(fs.readFileSync(root + '/client/.expo/note-device.json')).endpoint;
const adb = path.join(process.env.LOCALAPPDATA, 'Android/Sdk/platform-tools/adb.exe');
const pkg = 'com.briefly.preview';
const sha = data => crypto.createHash('sha256').update(data).digest('hex');
const save = (name, value) => fs.writeFileSync(path.join(out, name), typeof value === 'string' ? value : JSON.stringify(value, null, 2));
function parse(text) {
  let keys = [];
  const rows = [];
  for (const line of text.split('\n')) {
    if (line.startsWith('Flags,')) { keys = line.split(',').filter(Boolean); continue; }
    if (!keys.length || !/^\d+,/.test(line)) continue;
    const values = line.split(',');
    const row = Object.fromEntries(keys.map((key, i) => [key, Number(values[i])]));
    if (!row.IntendedVsync || !row.FrameCompleted || row.FrameCompleted < row.IntendedVsync) continue;
    rows.push(row);
  }
  const unique = [...new Map(rows.map(row => [row.IntendedVsync, row])).values()].sort((a, b) => a.IntendedVsync - b.IntendedVsync);
  const first = unique[0]?.IntendedVsync;
  return unique.map(row => ({...row, fromFirstFrameMs: (row.IntendedVsync - first) / 1e6,
    frameMs: (row.FrameCompleted - row.IntendedVsync) / 1e6,
    schedulingDelayMs: (row.Vsync - row.IntendedVsync) / 1e6,
    uiUntilSyncMs: (row.SyncQueued - row.HandleInputStart) / 1e6}));
}
async function prepare() {
  await native.open('/');
  await native.open('/sign-in?preview=motion');
  const node = native.nodes(native.xml('signin-onset')).find(row => row['content-desc'] === '로그인');
  if (!node) throw Error('Login button missing');
  const bounds = node.bounds.match(/\d+/g).map(Number);
  await native.wait(700);
  return {bounds: node.bounds, x: Math.round((bounds[0] + bounds[2]) / 2), y: Math.round((bounds[1] + bounds[3]) / 2)};
}
function summary(rows) {
  const valid = rows.filter(row => row.Flags === 0);
  const first400 = valid.filter(row => row.fromFirstFrameMs <= 400);
  return {frames: rows.length, validFrames: valid.length,
    validOver16_7Ms: valid.filter(row => row.frameMs > 16.7).length,
    first400Frames: first400.length,
    first400Over16_7Ms: first400.filter(row => row.frameMs > 16.7).length,
    first400MaxMs: Math.max(...first400.map(row => row.frameMs)),
    first400: first400.map(row => ({atMs: row.fromFirstFrameMs, frameMs: row.frameMs, schedulingDelayMs: row.schedulingDelayMs, uiUntilSyncMs: row.uiUntilSyncMs}))};
}
async function main() {
  native.verify();
  const source = JSON.parse(fs.readFileSync('C:/BrieflyReleaseEvidence/sign-in-onset-fix-20261028/source-manifest.json'));
  const changed = source.files.filter(row => sha(fs.readFileSync(path.join(root, 'client', row.file))) !== row.sha256).map(row => row.file);
  if (changed.length) throw Error('Source differs from installed manifest: ' + changed.join(', '));
  const prior = JSON.parse(fs.readFileSync('C:/BrieflyReleaseEvidence/sign-in-onset-fix-20261028/apk-manifest.json'));
  const packagePath = native.call(['shell', 'pm', 'path', pkg]).trim().replace('package:', '');
  const installed = native.call(['shell', 'sha256sum', packagePath]).split(/\s/)[0];
  if (installed !== prior.sha256) throw Error('Installed APK changed');
  save('identity.json', {at: new Date().toISOString(), model: 'SM-N960N', serial: '280858a469217ece', endpoint, adbPort: 5038, sourceFilesMatched: source.files.length, apkSha256: installed});
  const runs = [];
  for (let index = 1; index <= 3; index++) {
    const button = await prepare();
    native.call(['shell', 'dumpsys', 'gfxinfo', pkg, 'reset']);
    const hostBefore = Date.now();
    const uptime = native.call(['shell', `cat /proc/uptime; input tap ${button.x} ${button.y}; cat /proc/uptime`]);
    const hostAfter = Date.now();
    await native.wait(650);
    const raw = native.call(['shell', 'dumpsys', 'gfxinfo', pkg, 'framestats']);
    save(`run-${index}-gfxinfo.txt`, raw);
    const rows = parse(raw);
    save(`run-${index}-frames.json`, rows);
    runs.push({index, recording: false, button, hostBefore, hostAfter, uptime, ...summary(rows)});
    console.log(JSON.stringify({index, ...summary(rows)}));
    await native.wait(2000);
  }
  const button = await prepare();
  const remote = '/sdcard/briefly-sign-in-onset-fix-20261028.mp4';
  const rec = cp.spawn(adb, ['-P', '5038', '-s', endpoint, 'shell', 'screenrecord', '--bit-rate', '6000000', '--time-limit', '6', remote], {windowsHide: true});
  const done = new Promise((resolve, reject) => { rec.on('error', reject); rec.on('exit', code => code === 0 ? resolve() : reject(Error('screenrecord ' + code))); });
  await native.wait(600);
  native.call(['shell', 'dumpsys', 'gfxinfo', pkg, 'reset']);
  const uptime = native.call(['shell', `cat /proc/uptime; input tap ${button.x} ${button.y}; cat /proc/uptime`]);
  await native.wait(650);
  const raw = native.call(['shell', 'dumpsys', 'gfxinfo', pkg, 'framestats']);
  save('recorded-gfxinfo.txt', raw);
  const rows = parse(raw);
  save('recorded-frames.json', rows);
  runs.push({index: 4, recording: true, button, uptime, ...summary(rows)});
  await done;
  native.call(['pull', remote, path.join(out, 'note9-onset-raw.mp4')], false, 30000);
  save('measurement.json', {measuredAt: new Date().toISOString(), route: '/sign-in?preview=motion', previewOnly: true, apkSha256: installed, methodology: 'Reset per-package gfxinfo on settled sign-in screen. Inject one tap; dump after650ms. No recording in3runs;1recordedcontrol. First400ms refers to first collected rendered frame, not absolute input dispatch. Flags0 counted; all raw rows retained. /proc/uptime is context only, not directly mapped to frame clock.', runs});
  console.log('Saved ' + out);
}
main().catch(error => { console.error(error); process.exitCode = 1; });
