const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), assert = require('node:assert/strict');
const q = path.resolve(__dirname, '../..'), source = path.resolve(q, '../../../../client'), target = 'C:/BrieflyRelease';
const evidence = 'C:/BrieflyReleaseEvidence/qa-findings-fixes-20261031';
const prior = JSON.parse(fs.readFileSync(q + '/updates/2026-10-31-full-audit/source-manifest.json'));
const hash = data => crypto.createHash('sha256').update(data).digest('hex');
const allowed = ['src/app/_layout.tsx','src/app/comments.tsx','src/app/index.tsx','src/app/notification-settings.tsx','src/app/onboarding.tsx','src/ui/ArticleScreen.tsx','src/ui/CommunityParts.tsx','src/ui/DesignAudioPlayer.tsx','src/ui/podcast.tsx'];
const changed = [], files = prior.files.map(row => {
  const bytes = fs.readFileSync(path.join(source, row.file)), sha256 = hash(bytes);
  assert.equal(hash(fs.readFileSync(path.join(target, row.file))), row.sha256, 'Build copy changed externally: ' + row.file);
  if (sha256 !== row.sha256) { assert(allowed.includes(row.file), 'Unexpected product change: ' + row.file); changed.push(row.file); }
  return { file: row.file, sha256, bytes: bytes.length };
});
assert.deepEqual(changed.slice().sort(), allowed.slice().sort());
fs.mkdirSync(evidence, { recursive: true });
for (const name of ['index.html','comparison.json','REPORT.md','validation.json']) {
  assert(!fs.existsSync(__dirname + '/previous-' + name), 'Already prepared');
  fs.copyFileSync(q + '/' + name, __dirname + '/previous-' + name);
}
for (const file of changed) {
  const backup = path.join(evidence, 'previous-source', file);
  fs.mkdirSync(path.dirname(backup), { recursive: true });
  fs.copyFileSync(path.join(target, file), backup);
  fs.copyFileSync(path.join(source, file), path.join(target, file));
}
const result = { at: new Date().toISOString(), source, target, evidence, changed, sourceFingerprint: hash(JSON.stringify(files)), files };
fs.writeFileSync(__dirname + '/source-manifest.json', JSON.stringify(result, null, 2));
fs.writeFileSync(evidence + '/source-manifest.json', JSON.stringify(result, null, 2));
console.log({ files: files.length, changed });
