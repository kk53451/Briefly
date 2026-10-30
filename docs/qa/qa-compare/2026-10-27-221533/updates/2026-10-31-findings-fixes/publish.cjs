const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), assert = require('node:assert/strict'), cp = require('node:child_process');
const q = path.resolve(__dirname, '../..'), repo = path.resolve(q, '../../../..');
const up = 'updates/2026-10-31-findings-fixes', rel = 'captures/2026-10-31-findings-fixes';
const baseline = JSON.parse(fs.readFileSync(__dirname + '/previous-comparison.json'));
const data = JSON.parse(fs.readFileSync(q + '/comparison.json')); assert.deepEqual(data, baseline, 'Report changed during fixes');
const source = JSON.parse(fs.readFileSync(__dirname + '/source-manifest.json')), build = JSON.parse(fs.readFileSync(__dirname + '/apk-manifest.json'));
const manifest = JSON.parse(fs.readFileSync(q + '/' + rel + '/manifest.json'));
const reviewFiles = ['review-home-contrast.json','review-reading.json','review-podcast.json'];
const reviews = reviewFiles.flatMap(file => JSON.parse(fs.readFileSync(__dirname + '/' + file)));
const hash = data => crypto.createHash('sha256').update(data).digest('hex');
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const list = values => '<ul>' + values.map(value => '<li>' + esc(value) + '</li>').join('') + '</ul>';
const time = iso => new Date(iso).toLocaleString('ko-KR', {timeZone:'Asia/Seoul'});
assert.equal(manifest.results.length, 14); assert.equal(manifest.failures.length, 0); assert.equal(reviews.length, 14); assert.equal(new Set(reviews.map(r => r.screen)).size, 14);
assert.equal(manifest.apkSha256, build.sha256); assert.equal(build.installed.sha256, build.sha256);
for (const file of source.files) assert.equal(hash(fs.readFileSync(repo + '/client/' + file.file)), file.sha256, 'Source changed ' + file.file);
const references = JSON.parse(fs.readFileSync(repo + '/docs/design/assets/news-podcast-ui-kit/screens-named/screen-names.json')).filter(r => r.mode === 'dark');
for (const s of data.screens) assert.equal(hash(fs.readFileSync(q + '/' + s.reference)), references.find(r => r.screen === s.screen).sha256);
const checks = {
  checkedAt: new Date().toISOString(), lint: 'passed', typecheck: 'passed', unit: {passed:12,failed:0}, webExport:'passed', nativeBuild:build.buildResult,
  browser: {uniqueScenariosPassed:18, initialCore:{passed:14,failed:1}, articleRecheck:{passed:3,failed:0}, community:{passed:3,failed:0}, explanation:'Initial failure matched both retained and staged CNN nodes during the approved image-ready transition. The test now observes the visible transcript in screen-shown before checking CNN. No product transition code changed.'},
  diffCheck:'passed', nativeCaptures:14, nativeCaptureFailures:manifest.failures, visualReviews:14,
  unverified:['light','iOS','real server authentication','push delivery','server comment posting','new audio playback','motion quality','frame-time performance','latest-build recapture of the other 16 states']
};
for (const name of ['lint.log','typecheck.log','unit.log','export-web.log','build.log','browser-core.log','browser-community.log','browser-article-recheck.log','browser-article-recheck.json']) fs.copyFileSync(source.evidence + '/' + name, __dirname + '/' + name);
fs.writeFileSync(__dirname + '/checks.json', JSON.stringify(checks, null, 2));
let html = fs.readFileSync(__dirname + '/previous-index.html', 'utf8');
const resolved = [];
for (const s of data.screens) {
  const start = html.indexOf('<article id="' + s.screen + '"'), end = html.indexOf('</article>', start); assert(start >= 0 && end > start);
  let article = html.slice(start, end);
  const review = reviews.find(r => r.screen === s.screen);
  if (!review) {
    assert.equal(s.findings.length, 0, 'Unfixed finding outside review scope');
    article = article.replace(/<figcaption>Note9[^<]*<\/figcaption>/, '<figcaption>Note9 · 전수 재검 보존 · 수정 전 APK · 1080×2220</figcaption>')
      .replace('<h4>현재 전수 재검 · 2026-10-31</h4>', '<h4>전수 재검 보존 · 수정 전 설치본</h4><p class="meta">이번 수정 빌드로 재촬영한 상태가 아닙니다. 아래 판정은 ' + esc(time(s.reviewedAt)) + ' 전수 재검 당시의 기록입니다. 촬영 APK ' + esc(s.captureBuild.sha256.slice(0,12)) + '.</p>');
    s.latestFixReview = {recaptured:false,reason:'No targeted finding or shared component impact; prior full-audit evidence preserved',captureBuildSha256:s.captureBuild.sha256};
  } else {
    const capture = manifest.results.find(r => r.screen === s.screen); assert(capture); assert.equal(review.qaResult,'주요 이상 없음'); assert.equal(review.findings.length,0);
    assert.equal(capture.device.model,'SM-N960N'); assert.equal(capture.device.serial,'280858a469217ece'); assert.equal(capture.device.adbPort,5038); assert.equal(capture.keyboardVisible,s.screen === 'comments-reply-keyboard'); assert(!capture.xmlError);
    assert.equal(hash(fs.readFileSync(q + '/' + rel + '/' + capture.actual)),capture.pngSha256);
    const previous = {actual:s.actual,capture:s.capture,captureBuild:s.captureBuild,qaResult:s.qaResult,findings:s.findings,stateNotes:s.stateNotes,reviewedAt:s.reviewedAt,validation:s.validation};
    assert.equal(review.resolved.length, s.findings.length, 'Resolved finding count ' + s.screen);
    const resolvedHere = s.findings.map((finding,index) => ({...finding,status:'해결',resolvedAt:review.reviewedAt,resolution:review.resolved[index].observation,before:s.actual,after:rel + '/' + capture.actual,apkSha256:build.sha256}));
    resolved.push(...resolvedHere.map(finding => ({screen:s.screen,label_ko:s.label_ko,...finding})));
    const detailsStart = article.indexOf('<div class="details">'); assert(detailsStart > 0);
    const oldDetail = article.slice(detailsStart + '<div class="details">'.length, article.lastIndexOf('</div>'));
    const actual = rel + '/' + capture.actual;
    let pair = article.slice(0, detailsStart).replaceAll(s.actual,actual)
      .replace(/<span class="badge[^\"]*">[\s\S]*?<\/span>/,'<span class="badge">대응 · 수정 재검 완료</span>')
      .replace(/<p class="meta">[\s\S]*?<\/p>/,'<p class="meta">' + esc(capture.route + ' · 원본 ' + s.node_id + ' · ' + time(capture.capturedAt) + ' · APK ' + build.sha256.slice(0,12)) + '</p>')
      .replace(/<figcaption>Note9[^<]*<\/figcaption>/,'<figcaption>Note9 · P2·P3 수정 후 · 1080×2220</figcaption>');
    const current = '<div class="details"><h4>P2·P3 수정 재검 · 2026-10-31</h4>' + list(review.stateNotes) + '<p class="meta">수정 설치본 ' + esc(build.sha256.slice(0,12)) + ' · <a href="' + up + '/apk-manifest.json">APK·소스 확인</a> · <a href="' + rel + '/' + s.screen + '.json">캡처 조건</a></p>'
      + resolvedHere.map(f => '<div class="resolved"><strong>해결 · ' + esc(f.priority + ' · ' + f.region) + '</strong><p>' + esc(f.resolution) + '</p><p class="meta"><a href="' + f.before + '">수정 전 캡처</a> · <a href="' + f.after + '">수정 후 캡처</a></p></div>').join('')
      + (resolvedHere.length ? '' : '<p>공통 컴포넌트 변경 후 회귀 재검. 이 정지 상태에서 새 주요 시각 문제를 발견하지 못했습니다.</p>')
      + '<details><summary>현재 상태의 승인·플랫폼 차이</summary>' + list(s.intentionalDifferences) + '</details><details class="audit-history"><summary>수정 전 전수 재검·이전 승인 기록</summary><p><a href="' + s.actual + '">수정 전 캡처</a> · 촬영 ' + esc(time(s.capture.capturedAt)) + ' · APK ' + esc(s.captureBuild.sha256.slice(0,12)) + '</p>' + oldDetail + '</details></div>';
    article = pair + current;
    s.previousCaptures ??= []; s.previousCaptures.push(previous); s.resolvedFindings ??= []; s.resolvedFindings.push(...resolvedHere);
    Object.assign(s,{actual,capture,captureBuild:build,route:capture.route,qaResult:review.qaResult,findings:[],stateNotes:review.stateNotes,reviewedAt:review.reviewedAt,unverifiedReason:null});
    s.latestFixReview = {recaptured:true,apkSha256:build.sha256,resolved:resolvedHere.length};
    s.validation = {kind:'native post-fix static visual review',scope:'this screenshot only',sourceHashFiles:source.files.length,installedApkHashVerified:true,referenceHashVerified:true,captureHashVerified:true,reviewEvidence:up + '/pairs/' + s.screen + '.png',xmlError:null};
  }
  html = html.slice(0,start) + article + html.slice(end);
}
assert.equal(resolved.length,10); assert.equal(resolved.filter(f => f.priority === 'P2').length,1); assert.equal(resolved.filter(f => f.priority === 'P3').length,9);
const summary = {referenceStates:30,captured:30,reviewed:30,differences:0,noMajorIssue:30,unverified:0,findings:0,refreshed:14,preserved:16,resolved:10};
const now = new Date().toISOString();
data.previousAudits ??= []; data.previousAudits.push({at:baseline.updatedAt,build:baseline.build,summary:baseline.summary,source:up + '/previous-comparison.json'});
data.build = build; data.summary = summary; data.updatedAt = now; data.workingTree = cp.execFileSync('git',['status','--porcelain','--','client'],{cwd:repo,encoding:'utf8'}).trim();
data.conditions = {...data.conditions,scope:'P2/P3 fixes and 14 affected native states; 16 previous full-audit states preserved, not recaptured on this build',build:'14 current APK; 16 clearly labelled prior APK captures',captureStartedAt:manifest.startedAt,captureFinishedAt:manifest.finishedAt};
data.latestFixReview = {at:now,summary,apkSha256:build.sha256,refreshedScreens:reviews.map(r => r.screen),checks:up + '/checks.json',unverified:checks.unverified};
data.updates.push({at:now,scope:'P2/P3 10 findings; 14 affected states',description:'승인 변경을 유지한 시각 결함 수정 및 Note9 재검. 나머지16상태는 이전 전수재검 증거 보존.',evidence:up + '/audit.json'});
const audit = {checkedAt:now,scope:data.conditions.scope,summary,currentBuildStates:14,preservedBuildStates:16,resolved,remainingPriorities:{P1:0,P2:0,P3:0},apkSha256:build.sha256,sourceFingerprint:source.sourceFingerprint,sourceFilesVerified:source.files.length,referenceHashesVerified:30,newCaptureHashesVerified:14,nativeCaptureFailures:manifest.failures,productCodeChanges:source.changed,reviewFiles,checks:up + '/checks.json',unverified:checks.unverified};
html = html.replace('<h1>Note9 다크30개 상태 · 전수 재검</h1>','<h1>Note9 시안 비교 · P2·P3 수정 재검</h1>')
  .replace(/<p class="intro">[\s\S]*?(?=<div class="stats">)/,'<p class="intro">2026-10-31 전수 재검의 P2 1건·P3 9건을 수정했습니다. 최신 Note9 설치본으로 수정 및 공통 컴포넌트 영향 14상태를 다시 촬영·검토했습니다. 나머지16상태는 수정 전 전수 재검 캡처와 판정을 보존하며 이번 빌드로 재촬영하지 않았습니다. 승인된 카드·모션·카테고리·이미지 처리·Android 안전 영역은 유지했습니다.</p><p><a href="' + up + '/audit.json">수정 재검 근거</a> · <a href="' + up + '/apk-manifest.json">수정 설치본</a> · <a href="' + rel + '/manifest.json">새 캡처14개</a> · <a href="' + up + '/checks.json">검증 결과</a> · <a href="updates/2026-10-31-full-audit/audit.json">이전 전수 재검</a></p>')
  .replace(/<div class="stats">[\s\S]*?<\/div>/,'<div class="stats"><span>수정·영향 재검 14상태</span><span>이전 캡처 보존 16상태</span><span>해결 P2 1 · P3 9</span><span>잔여 발견 P2 0 · P3 0</span></div>')
  .replace('</style>','.resolved{border-left:3px solid #91b5a5;padding:10px 14px;margin:16px 0;background:#202925}.resolved p{margin:6px 0}</style>');
const report = '# Note9 P2·P3 수정 재검 · 2026-10-31\n\n전수 재검에서 발견한 **P2 1건·P3 9건 해결**. 수정·공통 영향 **14상태를 새로 촬영하고 직접 비교**했다. 나머지16상태는 수정 전 전수 재검 캡처·판정을 보존한다. 이번 빌드의30상태 전수 통과를 의미하지 않는다. 잔여 발견 P2 0건·P3 0건.\n\n[기존 비교 HTML](index.html), [검증 근거](' + up + '/audit.json), [검사 결과](' + up + '/checks.json), [새 캡처](' + rel + '/manifest.json).\n\n## 변경과 해결 근거\n\n' + resolved.map(f => '### 해결 · ' + f.priority + ' · ' + f.label_ko + '\n\n- 영역: ' + f.region + '\n- 재검: ' + f.resolution + '\n- 근거: [수정 전](' + f.before + '), [수정 후](' + f.after + ')\n').join('\n')
  + '\n## 설치본·검증\n\nAPK SHA256 `' + build.sha256 + '`. 소스227개·빌드 사본 해시 및 Note9 설치 해시 확인. 원본30개/새 캡처14개 해시 검증. 로컬 release 빌드 ' + build.buildResult + '. 제품9파일과 기존 브라우저 검사1파일의 대기 조건을 수정했다.\n\n- lint·typecheck 통과, 단위12/12. 웹 export 및 arm64 release 빌드 통과.\n- 관련 브라우저18개 시나리오 통과. 첫 실행의 기사 오디오 검사는 승인된 이미지 준비 후 전환 중 CNN을 두 화면에서 탐색해 실패했다. 표시된 화면의 대본을 기다리도록 테스트만 수정한 후 해당 파일3개 시나리오 재검을 통과했다. 최초 실패 로그도 보존했다.\n- Note9 SM-N960N / serial280858a469217ece / ADB5038.1080×2220,density420,DPR2.625,글자배율1.0. 촬영 ' + time(manifest.startedAt) + ' ~ ' + time(manifest.finishedAt) + ' (Asia/Seoul).\n- 사용자 데이터·선택 유지. 관련 기사는 관찰한 스크롤 영역을 실제3회 스와이프해 하단을 맞췄고, 답글은 실제 Android 키보드를 열어 촬영했다. 게시하지 않았다. 크롭·마스킹·비율 강제 변환·픽셀 일치율 없음.\n\n## 유지한 승인 변경\n\n소개 제목·두 줄 로고 이동·관심 카드54dp·카테고리 이모지 제거·고정 주제와 밑줄·72dp 홈 탐색·추가 기사·인기 두 열 폭·피드 카드 크기와 하단 화살표·이전 카드 복귀 모션·WebP·이미지 준비 후 전환·로그인 원형 눌림·자동 홈 전환·Android 안전 영역을 유지했다. 이번 변경은 해당 흐름이나 공통 전환 엔진을 수정하지 않았다.\n\n## 미검증과 보존 상태\n\n라이트·iOS·실제 서버 인증/푸시/댓글 게시·새 음원 재생·모션 품질·프레임 성능은 이번 검증 범위 밖이다. 아래16상태는 이전 전수 재검 설치본 `' + baseline.build.sha256.slice(0,12) + '`의 보존 증거이며 새 설치본 검증으로 표시하지 않는다.\n\n' + data.screens.filter(s => !s.latestFixReview.recaptured).map(s => '- ' + s.label_ko + ' · ' + s.route).join('\n') + '\n\n---\n\n# 수정 전 전수 재검 및 과거 이력 보존\n\n' + fs.readFileSync(__dirname + '/previous-REPORT.md','utf8');
fs.writeFileSync(__dirname + '/audit.json', JSON.stringify(audit,null,2)); fs.writeFileSync(q + '/comparison.json',JSON.stringify(data,null,2)); fs.writeFileSync(q + '/index.html',html); fs.writeFileSync(q + '/REPORT.md',report);
console.log({resolved:resolved.length,recaptured:reviews.length,preserved:16,remaining:audit.remainingPriorities});
