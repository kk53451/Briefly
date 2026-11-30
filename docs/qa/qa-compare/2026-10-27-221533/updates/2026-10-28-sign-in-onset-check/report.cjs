const fs = require('node:fs');
const cp = require('node:child_process');
const path = require('node:path');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const q = 'D:/Github/Briefly/docs/qa/qa-compare/2026-10-27-221533';
const rel = 'captures/2026-10-28-sign-in-motion';
const update = 'updates/2026-10-28-sign-in-onset-check';
const raw = 'C:/BrieflyReleaseEvidence/sign-in-motion-20261028/note9-sign-in-motion-raw.mp4';
const original = q + '/' + rel + '/note9-sign-in-motion-original-timing.mp4';
const prior = q + '/' + rel + '/note9-sign-in-motion.mp4';
const probe = file => JSON.parse(cp.execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'frame=best_effort_timestamp_time:stream=width,height,nb_frames,time_base:format=duration', '-of', 'json', file], {encoding: 'utf8'}));
const pts = info => info.frames.map(frame => Number(frame.best_effort_timestamp_time));
const a = probe(raw), b = probe(prior), c = probe(original);
assert.deepEqual(pts(a), pts(c), 'Remux must preserve every original frame timestamp');
function active(info) {
  const selected = pts(info).filter(time => time >= 2.51 && time <= 3.3);
  const intervals = selected.slice(1).map((time, i) => (time - selected[i]) * 1000).sort((x, y) => x - y);
  return {windowSeconds: [2.51, 3.3], samples: selected.length, intervals: intervals.length,
    medianIntervalMs: intervals[Math.floor(intervals.length / 2)], maxIntervalMs: Math.max(...intervals), over33_4Ms: intervals.filter(value => value > 33.4).length};
}
const measured = JSON.parse(fs.readFileSync(path.join(__dirname, 'measurement.json')));
const aggregates = measured.runs.map(run => {
  const name = run.recording ? 'recorded-gfxinfo.txt' : `run-${run.index}-gfxinfo.txt`;
  const text = fs.readFileSync(path.join(__dirname, name), 'utf8');
  return {run: run.index, recording: run.recording,
    totalFrames: Number(text.match(/Total frames rendered: (\d+)/)[1]),
    jankyFrames: Number(text.match(/Janky frames: (\d+)/)[1]),
    p99BucketMs: Number(text.match(/99th percentile: (\d+)ms/)[1]),
    firstProfiledFramesMs: run.first400.map(row => row.frameMs)};
});
const result = {checkedAt: new Date().toISOString(), apkSha256: measured.apkSha256,
  sourceUnchanged: true, scope: 'Explicit login visual preview only; no real authentication',
  videoTiming: {raw: {frameCount: a.frames.length, ...active(a)}, priorHtml: {frameCount: b.frames.length, ...active(b)}, restoredHtml: {frameCount: c.frames.length, everyOriginalTimestampPreserved: true, ...active(c)}},
  native: {runsWithoutRecording: 3, recordedControl: 1, aggregates,
    limitations: 'gfxinfo summary includes RenderThread animation frames; PROFILEDATA on this Android10 device retained only2managed UI frames per run. Do not infer an entire60fps timeline from these2rows. First profiled rows are post-reset render frames, not exact input-to-display latency. Wi-Fi ADB command elapsed time is not user touch latency.'},
  conclusion: 'Old HTML encoding reduced active motion to about23.74fps. Original spinner is changing at about60fps from first loading frame with no gap above33.4ms in the inspected window. Native profiling also found intermittent jank: one of3unrecorded runs has first profiled frame times36.1/39.6ms and p99histogram44ms; the initial two profiled frames of the other runs stay about16ms (whole-window p99 buckets are16/44/24ms). Both video degradation and some device-side jank exist. Exact recurring tap-to-first-response delay and CPU/JS/GPU root cause are not established.',
  appCodeModified: false,
  references: ['https://developer.android.com/tools/dumpsys#gfxinfo', 'https://developer.android.com/google/play/vitals/render']};
fs.mkdirSync(q + '/' + update, {recursive: true});
for (const file of fs.readdirSync(__dirname).filter(file => /\.(?:json|txt|cjs)$/.test(file))) fs.copyFileSync(path.join(__dirname, file), q + '/' + update + '/' + file);
fs.writeFileSync(q + '/' + update + '/findings.json', JSON.stringify(result, null, 2));
const data = JSON.parse(fs.readFileSync(q + '/comparison.json'));
const before = JSON.stringify(data.screens.filter(screen => screen.screen !== 'sign-in'));
fs.writeFileSync(path.join(__dirname, 'comparison-before.json'), JSON.stringify(data, null, 2));
const screen = data.screens.find(screen => screen.screen === 'sign-in');
screen.previousVideos ??= [];
assert(!screen.previousVideos.some(video => video.actual === screen.video.actual), 'Already updated');
screen.previousVideos.push(screen.video);
screen.video = {...screen.video, actual: rel + '/note9-sign-in-motion-original-timing.mp4',
  ...c.streams[0], durationSeconds: Number(c.format.duration), bytes: fs.statSync(original).size,
  sha256: crypto.createHash('sha256').update(fs.readFileSync(original)).digest('hex'),
  encodingNote: 'Stream-copy remux with faststart; all160source frames and PTS retained. Static parts are VFR; active spinner is about60fps.', checkedAt: result.checkedAt};
screen.performanceCheck = {evidence: update + '/findings.json', nativeRuns: aggregates, appCodeModified: false};
data.updatedAt = result.checkedAt;
data.updates.push({at: result.checkedAt, screen: 'sign-in', description: '로그인 직후 지연 계측 및 HTML 영상 원본 프레임 보존', evidence: update + '/findings.json', video: screen.video.actual});
assert.equal(JSON.stringify(data.screens.filter(screen => screen.screen !== 'sign-in')), before);
fs.writeFileSync(q + '/comparison.json', JSON.stringify(data, null, 2));
let html = fs.readFileSync(q + '/index.html', 'utf8');
const start = html.indexOf('<article id="sign-in"'), end = html.indexOf('</article>', start);
let article = html.slice(start, end);
article = article.replace('src="' + rel + '/note9-sign-in-motion.mp4"', 'src="' + screen.video.actual + '"');
article = article.replace('<p>모션 미리보기 영상입니다.', '<p><strong>원본 프레임 보존 영상:</strong> 이전 HTML용 압축에서 활성 모션이 약24fps로 줄었습니다. 현재 영상은 원본160프레임과 시간 정보를 그대로 보존합니다. <a href="' + rel + '/note9-sign-in-motion.mp4">이전 압축 영상</a> · <a href="' + update + '/findings.json">Note9 프레임 계측</a></p><p>모션 미리보기 영상입니다.');
html = html.slice(0, start) + article + html.slice(end);
fs.writeFileSync(q + '/index.html', html);
fs.appendFileSync(q + '/REPORT.md', '\n\n## 로그인 직후 지연 확인 · 2026-10-28\n\n- 앱 소스227개와 설치 APK SHA256를 대조했고 같은 버전이다. 제품 코드는 수정하지 않았다. Note9 전용 ADB5038에서 로그인 미리보기3회 무녹화 계측과1회 녹화 대조를 수행했다.\n- 기존 원본160프레임과 HTML용70프레임의 PTS를 비교했다. 로딩 시작2.51~3.3초 구간 원본47프레임의 간격 중앙값16.789ms/최대18.811ms, HTML은19프레임/약42.126ms로 시간 해상도가 낮아졌다. 원본 스피너는 첫 표시 후 프레임마다 변화하여 이 영상에서 시작 직후 정지했다고 단정한 이전 설명을 정정한다.\n- 무녹화 gfxinfo3회의 p99 구간은 각각16/44/24ms였다. 2회에서 jank가 집계됐고 그중 한 회의 초기 수집 프로파일은36.1/39.6ms로 기기 쪽 간헐적 지연도 관찰됐다. 녹화 대조는 p99 28ms. Android10에서 PROFILEDATA는 회당2개 관리 UI 프레임만 기록하여 전체 모션이나 정확한 탭→최초표시 지연/JS·GPU 원인은 단정하지 않는다.\n- HTML 영상은 재인코딩 없이 원본 프레임/PTS가 모두 일치하는 remux로 교체했다. [이전 압축 영상](' + rel + '/note9-sign-in-motion.mp4), [원본 시간 보존 영상](' + screen.video.actual + '), [측정 결과](' + update + '/findings.json), [원시 gfxinfo](' + update + '/run-2-gfxinfo.txt). 다른29개 화면·원본·이전 캡처·P2/P3 집계는 유지했다.\n- 방법 참고: [Android dumpsys](https://developer.android.com/tools/dumpsys#gfxinfo), [Android slow rendering](https://developer.android.com/google/play/vitals/render).\n');
console.log(JSON.stringify(result, null, 2));
