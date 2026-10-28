// Rebuild the review from evidence already on disk. Does not capture or alter images.
// Usage: node docs/qa/mimikyu/2026-10-27/report.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const directory = path.dirname(fileURLToPath(import.meta.url));
const repository = path.resolve(directory, '../../../..');
const groups = [
  ['start', '시작·로그인', ['onboarding-welcome', 'onboarding-interests', 'onboarding-publishers', 'onboarding-building-feed', 'sign-in']],
  ['home', '홈·검색', ['home-hot-featured', 'home-hot-grid', 'home-recent-timeline', 'home-world', 'home-sports', 'search-trending']],
  ['feed', '피드', ['feed-for-you', 'feed-following']],
  ['article', '기사·댓글', ['article-detail', 'article-related-stories', 'article-audio-player', 'comments-thread', 'comments-reply-keyboard']],
  ['podcast', '팟캐스트', ['podcast-home', 'podcast-home-mini-player-bottom', 'podcast-discover', 'podcast-show-detail', 'podcast-episodes', 'podcast-player', 'playlist-player']],
  ['settings', '설정', ['profile-settings', 'topics-edit', 'reading-preferences-sheet']],
  ['notifications', '알림', ['notifications-empty', 'notification-preferences']],
];
const notes = {
  'sign-in': '이메일·비밀번호는 비어 있는 상태입니다. 입력 검증 후 인증 미연결 오류를 표시하며 저장·전송·로그인 성공 처리를 하지 않습니다.',
  'onboarding-interests': '주제 선택은 이 기기에 저장합니다. 원본의 관심 주제 선택 상태와 주제 편집 화면의 표시 상태는 서로 다릅니다.',
  'onboarding-publishers': '언론사 선택은 로컬 선호 설정입니다. 실제 구독 계정은 연결하지 않습니다.',
  'onboarding-building-feed': '로컬 준비 상태입니다. 실제 추천 서버의 진행률이 아닙니다. 캡처는 preview 경로로 상태를 유지합니다.',
  'feed-for-you': '추천 카드에 스와이프와 양쪽 화살표를 제공합니다. 뉴스 추천은 샘플 데이터입니다.',
  'feed-following': '선택한 언론사 설정과 샘플 피드입니다. 실제 구독 서버와 연결되지 않았습니다.',
  'home-sports': '경기·뉴스는 디자인 검토용 샘플입니다. 실시간 경기 결과가 아닙니다.',
  'comments-thread': '댓글·답글·공감은 로컬 저장입니다. 댓글 저장 시 서버에 게시되지 않았음을 알립니다.',
  'comments-reply-keyboard': '실제 TextInput에 초점을 줍니다. 키보드를 이미지로 합성하지 않습니다. 웹에는 OS 가상 키보드가 없으므로 네이티브 기록을 별도로 확인해야 합니다.',
  'notifications-empty': '알림 빈 상태입니다. 실제 푸시를 수신하거나 발송하지 않습니다.',
  'notification-preferences': '언론사별 스위치는 로컬 설정이며 서버 구독·기기 푸시 권한과 연결되지 않았습니다.',
  'profile-settings': '프로필 이름·이메일은 원본 디자인의 표시 내용입니다. 실제 로그인 계정이 아니며 프로필을 누르면 이를 알립니다.',
  'topics-edit': '눈 아이콘으로 표시 여부를 바꾸고 핸들을 끌어 순서를 조절합니다. 변경은 이 기기에 저장합니다.',
  'reading-preferences-sheet': '본문·제목의 크기와 행간을 실제로 변경합니다. 원본 시트는 제목 기본값을 끈 20px 설정 상태입니다.',
};
const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const read = file => fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
const relative = file => path.relative(directory, file).replaceAll('\\', '/');
const link = file => relative(file).split('/').map(encodeURIComponent).join('/');
function png(file) {
  if (!fs.existsSync(file)) return null;
  const buffer = fs.readFileSync(file);
  if (buffer.length < 24 || buffer.subarray(0,8).toString('hex') !== '89504e470d0a1a0a') throw new Error(`Invalid PNG: ${file}`);
  return { file, href: link(file), width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}
function manifestRows(manifest) { return Array.isArray(manifest) ? manifest : manifest?.results || manifest?.captures || manifest?.screens || []; }
const iterationDirs = fs.readdirSync(directory, { withFileTypes: true }).filter(f => f.isDirectory() && /^iteration-\d+$/.test(f.name)).map(f => f.name).sort((a,b) => Number(b.split('-')[1]) - Number(a.split('-')[1]));
const captureDir = iterationDirs.find(id => fs.existsSync(path.join(directory,id,'captures.json')));
const capture = captureDir ? read(path.join(directory,captureDir,'captures.json')) : null;
const captures = new Map(manifestRows(capture).map(row => [row.screen,row]));
const pixelDir = iterationDirs.find(id => fs.existsSync(path.join(directory,id,'pixel-results.json')));
const pixelPath = pixelDir && path.join(directory,pixelDir,'pixel-results.json');
const pixel = pixelPath ? read(pixelPath) : null;
const pixels = new Map(manifestRows(pixel).map(row => [row.screen,row]));
const nativeDir = path.join(directory,'native');
const nativeManifestPath = ['manifest.json','captures.json'].map(f=>path.join(nativeDir,f)).find(f=>fs.existsSync(f));
const nativeManifest = nativeManifestPath ? read(nativeManifestPath) : null;
const nativeRows = manifestRows(nativeManifest);
const natives = new Map((Array.isArray(nativeRows) ? nativeRows : Object.entries(nativeRows).map(([screen,value])=>({screen,...value}))).map(row=>[row.screen,row]));
const names = read(path.join(repository,'docs/design/assets/news-podcast-ui-kit/screens-named/screen-names.json')).filter(row=>row.mode==='dark');
const sources = new Map(names.map(row=>[row.screen,row]));
const expected = groups.flatMap(group=>group[2]);
if (expected.length !== 30 || new Set(expected).size !== 30 || expected.some(screen=>!sources.has(screen))) throw new Error('Expected all 30 distinct dark Figma states.');
const screens = groups.flatMap(([group,groupLabel,ids])=>ids.map(screen=>{
  const source=sources.get(screen), web=captures.get(screen), native=natives.get(screen);
  const actualFile=path.join(nativeDir,screen+'.png');
  return { screen,group,groupLabel,label:source.label_ko,node:source.node_id,route:web?.route || null,
    reference:png(path.join(repository,'docs/design/mimikyu/references',source.node_id.replace(':','-')+'.png')),
    actual:png(actualFile),native,web,
    webImage:web?.actual ? png(path.resolve(directory,captureDir,web.actual)) : null,
    score:pixels.get(screen),note:notes[screen] || '원본 구성에 한국어 콘텐츠를 적용한 화면입니다. 외부 서비스의 실제 데이터 연동 여부와 화면 구현을 구분해 확인하세요.' };
}));
const nativeCount=screens.filter(s=>s.actual).length, referenceCount=screens.filter(s=>s.reference).length;
const errors=manifestRows(capture).filter(r=>r.errors?.length), overflow=manifestRows(capture).filter(r=>r.horizontalOverflow);
const finiteScores=screens.map(s=>s.score?.overall_match).filter(v=>typeof v==='number' && Number.isFinite(v));
const scoreText=finiteScores.length ? `${Math.min(...finiteScores).toFixed(1)}–${Math.max(...finiteScores).toFixed(1)}% · ${finiteScores.length}개 상태` : '아직 측정 자료 없음';
function imagePanel(asset,label,kind) {
  if (!asset) return `<figure><figcaption>${escape(label)}<span>대기</span></figcaption><div class="pending" role="status"><span>${kind==='native'?'네이티브 캡처 대기':'원본 파일 대기'}</span><small>${kind==='native'?'native/SCREEN.png가 생성되면 재실행해 반영합니다.':'원본 파일이 없습니다.'}</small></div></figure>`;
  return `<figure><figcaption>${escape(label)}<a href="${asset.href}" target="_blank" rel="noopener">${asset.width} × ${asset.height} ↗</a></figcaption><a class="image-link" href="${asset.href}" target="_blank" rel="noopener" aria-label="${escape(label)} PNG 원본 열기"><img loading="lazy" decoding="async" src="${asset.href}" width="${asset.width}" height="${asset.height}" alt="${escape(label)}"></a></figure>`;
}
function scorePanel(s) {
  if (!s.score) return '웹 픽셀 측정 자료 없음';
  const number=typeof s.score.overall_match==='number'?s.score.overall_match.toFixed(1)+'%':'수치 없음';
  const iterationNumber=pixelDir?.split('-')[1];
  return `웹 픽셀 일치율 ${number} <small>(${escape(pixelDir)}, 최저 영역 ${escape(s.score.minimumRegion)}%, 채널 차이 허용값 ${escape(s.score.threshold ?? pixel?.threshold ?? '미기록')})</small><br><a href="${escape(pixelDir+'/'+s.screen+'/compare.json')}">측정 JSON</a> · <a href="${escape(pixelDir+'/'+s.screen+'/v'+iterationNumber+'_diff_heatmap.png')}">차이 히트맵</a> · <a href="${escape(pixelDir+'/'+s.screen+'/v'+iterationNumber+'_diff_overlay.png')}">오버레이</a>`;
}
function nativeInfo(s) {
  if (!s.actual) return '네이티브 캡처 대기';
  if (!s.native) return 'PNG 있음 · 캡처 메타데이터 대기';
  const date=s.native.capturedAt || s.native.timestamp;
  const build=s.native.apkSha256 ? ` · APK ${escape(s.native.apkSha256.slice(0,12))}` : '';
  return (date ? `캡처 ${escape(date)}` : 'PNG 있음 · 매니페스트 기록 있음')+build;
}
const cards=screens.map((s,i)=>`<article id="${s.screen}" class="card" data-group="${s.group}" data-search="${escape(s.label+' '+s.screen+' '+s.node)}" data-ready="${Boolean(s.actual)}">
<div class="card-heading"><div><span class="eyebrow">${String(i+1).padStart(2,'0')} / ${escape(s.groupLabel)}</span><h2><a href="#${s.screen}">${escape(s.label)}</a></h2></div><span class="state ${s.actual?'ready':''}">${s.actual?'네이티브 PNG':'캡처 대기'}</span></div>
<div class="card-links"><code>${escape(s.node)}</code>${s.route?`<a href="http://127.0.0.1:8780${escape(s.route)}" target="_blank" rel="noopener">웹 경로 열기 ↗</a>`:''}</div>
<div class="pair">${imagePanel(s.reference,'Figma 원본','reference')}${imagePanel(s.actual,'실제 네이티브','native')}</div>
<p class="capture-meta">${nativeInfo(s)}</p><p class="note">${escape(s.note)}</p>${s.native?.notes?.length?`<details><summary>이 캡처의 상태 기록</summary><p class="note">${s.native.notes.map(escape).join('<br>')}</p></details>`:''}
${s.screen==='comments-reply-keyboard'?`<p class="keyboard">키보드: ${s.native?.keyboardVisible===true?'매니페스트에 노출 기록 있음 · 원본 캡처로 가림·위치를 확인하세요.':'노출·가림·복귀 검증 기록 대기. 네이티브 PNG만으로 전체 동작 통과를 판정하지 않습니다.'}</p>`:''}
<details class="web"><summary>보조 자료 · 웹 ${escape(captureDir || '미캡처')}<span>${s.score?escape((s.score.overall_match ?? '—')+'%'):'점수 없음'}</span></summary><div class="web-body"><p>${scorePanel(s)}</p>${pixelDir && pixelDir!==captureDir?`<p class="warning">점수는 ${escape(pixelDir)}, 아래 캡처는 ${escape(captureDir)}입니다. 서로 다른 반복의 자료입니다.</p>`:''}<p>웹 오류 ${s.web?.errors?.length ?? '미기록'}건 · 가로 넘침 ${s.web?.horizontalOverflow===true?'있음':s.web?.horizontalOverflow===false?'없음':'미기록'}</p>${s.web?.errors?.length?`<pre>${escape(s.web.errors.join('\n'))}</pre>`:''}${s.webImage?imagePanel(s.webImage,'React Native Web · 보조 캡처','web'):'<p>웹 캡처 대기</p>'}</div></details>
</article>`).join('');
const metadata=nativeManifest && !Array.isArray(nativeManifest) ? Object.fromEntries(Object.entries(nativeManifest).filter(([key])=>!['results','captures','screens'].includes(key))) : null;
const html=`<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Briefly · 네이티브 화면 비교</title><style>
:root{color-scheme:dark;font-family:Inter,"Pretendard","Malgun Gothic",system-ui,sans-serif;background:#101113;color:#f5f5f6;font-synthesis:none}*{box-sizing:border-box}body{margin:0}a{color:inherit;text-underline-offset:3px}button,input{font:inherit}button{cursor:pointer}main{max-width:1380px;margin:auto;padding:34px 24px 70px}.eyebrow{font-size:11px;letter-spacing:.08em;color:#9da5b3}h1{font-size:32px;letter-spacing:-1px;margin:10px 0 12px}header>p{max-width:860px;color:#adb4bf;line-height:1.65;font-size:14px;margin:0 0 16px}.facts{display:flex;flex-wrap:wrap;gap:8px}.facts span{padding:7px 11px;background:#1e2229;border:1px solid #303641;border-radius:7px;font-size:12px}.facts b{color:#b5caff}.evidence{margin:18px 0 22px;border:1px solid #303641;border-radius:9px;background:#181b20}.evidence summary{cursor:pointer;padding:13px 16px;font-size:13px}.evidence-body{padding:0 16px 16px;color:#b6bdc8;font-size:13px;line-height:1.7}.evidence-body p{margin:8px 0}.evidence-body a{color:#bed0ff;margin-right:15px}pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#11141a;border-radius:5px;padding:12px;font-size:11px}nav{position:sticky;top:0;z-index:5;background:#101113ed;backdrop-filter:blur(12px);padding:14px 0;border-bottom:1px solid #30343c;margin-bottom:18px}.filters{display:flex;gap:7px;flex-wrap:wrap}.filters button{border:1px solid #373e48;color:#afb9c8;background:#191d23;border-radius:7px;padding:8px 11px;font-size:12px}.filters button[aria-pressed=true]{color:#111823;background:#b8cdff;border-color:#b8cdff}.filter-bottom{display:flex;align-items:center;gap:14px;margin-top:12px;flex-wrap:wrap}.filter-bottom input[type=search]{background:#171b22;border:1px solid #373e48;color:#fff;border-radius:7px;padding:9px 11px;min-width:220px;max-width:100%;flex:1}.filter-bottom label{font-size:12px;color:#b2bbc9;display:flex;align-items:center;gap:6px}.filter-bottom output{font-size:12px;color:#a3aec0;white-space:nowrap}.gallery{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px}.card{min-width:0;background:#191c21;border:1px solid #343a44;border-radius:12px;padding:16px;scroll-margin-top:150px}.card[hidden]{display:none}.card-heading{display:flex;align-items:center;justify-content:space-between;gap:10px}.card h2{font-size:19px;line-height:1.4;margin:5px 0 0;letter-spacing:-.4px}.card h2 a{text-decoration:none}.state{flex-shrink:0;font-size:10px;color:#c8bda6;border:1px solid #554c3c;background:#29261f;padding:5px 7px;border-radius:5px}.state.ready{color:#b5caff;background:#222e43;border-color:#435a7a}.card-links{display:flex;justify-content:space-between;align-items:center;margin:13px 0;font-size:11px;color:#9da9ba}.card-links a{color:#bed0ff}.pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;align-items:start}figure{margin:0;min-width:0}figcaption{display:flex;justify-content:space-between;align-items:center;gap:5px;font-size:11px;color:#cad1db;margin-bottom:8px;min-height:18px}figcaption a,figcaption span{font-size:10px;color:#8fa0b8;white-space:nowrap}.image-link{display:block;line-height:0}.image-link img{width:100%;height:auto;display:block;background:#08090a}.pending{aspect-ratio:1080/2220;background:#12151a;border:1px dashed #3c4552;display:flex;align-items:center;justify-content:center;flex-direction:column;text-align:center;padding:18px;gap:12px;color:#a3aec0;font-size:13px}.pending small{font-size:11px;line-height:1.6;color:#6f7d92}.capture-meta{color:#8591a3;font-size:10px;overflow-wrap:anywhere;margin:12px 0}.note,.keyboard{font-size:12px;line-height:1.65;color:#aeb8c8;margin:8px 0}.keyboard{color:#c9b98f}.web{margin-top:14px;border-top:1px solid #343a44;padding-top:12px}.web summary{font-size:12px;cursor:pointer;color:#a3afc2;display:flex;justify-content:space-between;gap:8px}.web summary::before{content:'＋';margin-right:4px}.web[open] summary::before{content:'−'}.web summary span{margin-left:auto;color:#a5bbdf}.web-body{font-size:12px;color:#b0baca;padding-top:10px}.web-body p{line-height:1.6}.web-body figure{max-width:280px;margin:16px auto 0}.warning{color:#ddbd7e}.empty{padding:70px 20px;text-align:center;color:#9da9ba}footer{margin-top:28px;font-size:11px;color:#778498;line-height:1.8}button:focus-visible,a:focus-visible,input:focus-visible,summary:focus-visible{outline:2px solid #9cb9ff;outline-offset:3px}@media(max-width:820px){main{padding:24px 14px 50px}.gallery{grid-template-columns:1fr;gap:16px}h1{font-size:27px}.card{padding:12px}.pair{gap:8px}figcaption{font-size:10px}figcaption a{font-size:9px}.filter-bottom{gap:10px}nav{padding-top:10px}.filters{gap:5px}.filters button{padding:7px 9px;font-size:11px}}@media(prefers-reduced-motion:no-preference){button,a{transition:color .12s,background .12s}}
</style></head><body><main><header><div class="eyebrow">BRIEFLY · MIMIKYU · 2026.10.27</div><h1>네이티브 화면 비교</h1><p>다크 모드 30개 화면 상태를 7개 흐름으로 묶었습니다. 왼쪽은 Figma 원본, 오른쪽은 실제 Android 앱 캡처입니다. 파일을 합성하거나 잘라내지 않고 같은 표시 너비로 나란히 보여줍니다.</p><div class="facts"><span>화면 상태 <b>30</b></span><span>네이티브 PNG <b>${nativeCount} / 30</b></span><span>Figma 원본 <b>${referenceCount} / 30</b></span><span>시각 일치 통과 판정 <b>하지 않음</b></span></div></header>
<details class="evidence"><summary>검증 범위·캡처 환경·웹 측정 자료</summary><div class="evidence-body"><p>네이티브 원본은 1080 × 2220 캡처를 기준으로 준비합니다. 각 이미지 위에는 실제 PNG 파일의 크기를 표시합니다. Figma는 영어·iOS 상태 표시줄을 포함하고 앱은 한국어·Android OS를 사용하므로 문자 모양, 줄바꿈, OS 영역과 화면 비율이 다릅니다. CSS 표시 너비만 같게 하며 원본 파일이나 측정용 이미지는 변경하지 않습니다.</p><p>화면 구현과 서비스 연동은 별개입니다. 실제 인증·댓글 게시·푸시 서버는 연결되지 않았습니다. 입력값을 외부 인증 서비스로 보내거나 로그인 성공을 가장하지 않습니다. 키보드 노출·가림·복귀는 네이티브 기록으로 확인하며 캡처가 없으면 대기로 남깁니다.</p><p>보조 웹 캡처: <b>${escape(captureDir || '대기')}</b> · 오류가 기록된 상태 ${errors.length}개 · 가로 넘침 ${overflow.length}개. 웹 픽셀 측정: <b>${escape(pixelDir || '대기')}</b> · ${scoreText}. 이 수치는 네이티브 일치율이나 통과 판정이 아닙니다.</p><p>${captureDir?`<a href="${link(path.join(directory,captureDir,'captures.json'))}">웹 캡처 메타데이터</a>`:''}${pixelPath?`<a href="${link(pixelPath)}">웹 픽셀 측정 원본</a>`:''}${nativeManifestPath?`<a href="${link(nativeManifestPath)}">네이티브 매니페스트</a>`:'네이티브 매니페스트 대기'}<a href="review-data.json">갤러리 데이터</a><a href="REPORT.md">구현·검증 보고서</a><a href="iteration-2/structural-results.json">구조 검사: 75/529 매칭 · 불일치 91 · 겹침 1</a></p>${metadata?`<pre>${escape(JSON.stringify(metadata,null,2))}</pre>`:''}</div></details>
<nav aria-label="화면 필터"><div class="filters"><button type="button" data-filter="all" aria-pressed="true">전체 30</button>${groups.map(([id,label,items])=>`<button type="button" data-filter="${id}" aria-pressed="false">${label} ${items.length}</button>`).join('')}</div><div class="filter-bottom"><input id="search" type="search" aria-label="화면 검색" placeholder="화면 이름·Figma ID 검색"><label><input id="ready-only" type="checkbox">네이티브 PNG 있는 화면만</label><output id="count" aria-live="polite">30개 상태</output></div></nav>
<div class="gallery">${cards}</div><p class="empty" hidden>조건에 맞는 화면이 없습니다.</p><footer>생성: ${escape(new Date().toISOString())} · report.mjs를 다시 실행하면 새 캡처와 측정 자료를 반영합니다.<br>PNG 링크는 가공하지 않은 원본 파일을 엽니다. 웹 경로는 로컬 서버 127.0.0.1:8780이 실행 중일 때 사용할 수 있습니다.</footer></main><script>
let group='all';const cards=[...document.querySelectorAll('.card')];const input=document.querySelector('#search');const ready=document.querySelector('#ready-only');function filter(){const term=input.value.trim().toLocaleLowerCase();let count=0;for(const card of cards){const show=(group==='all'||card.dataset.group===group)&&(!ready.checked||card.dataset.ready==='true')&&card.dataset.search.toLocaleLowerCase().includes(term);card.hidden=!show;if(show)count++;}document.querySelector('#count').textContent=count+'개 상태';document.querySelector('.empty').hidden=count!==0;}document.querySelectorAll('[data-filter]').forEach(button=>button.addEventListener('click',()=>{group=button.dataset.filter;document.querySelectorAll('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));filter();}));input.addEventListener('input',filter);ready.addEventListener('change',filter);if(location.hash){const card=document.getElementById(location.hash.slice(1));if(card)setTimeout(()=>card.scrollIntoView(),0);}
</script></body></html>`;
fs.writeFileSync(path.join(directory,'index.html'),html);
fs.writeFileSync(path.join(directory,'review-data.json'),JSON.stringify({generatedAt:new Date().toISOString(),nativeCount,referenceCount,webCaptureIteration:captureDir,webPixelIteration:pixelDir,nativeManifest:nativeManifestPath?relative(nativeManifestPath):null,gatePassed:false,screens:screens.map(s=>({screen:s.screen,label:s.label,group:s.group,node:s.node,route:s.route,reference:s.reference?{path:relative(s.reference.file),width:s.reference.width,height:s.reference.height}:null,native:s.actual?{path:relative(s.actual.file),width:s.actual.width,height:s.actual.height,metadata:s.native||null}:null,web:s.webImage?{path:relative(s.webImage.file),iteration:captureDir,errors:s.web?.errors||[],horizontalOverflow:s.web?.horizontalOverflow}:null,webPixelMeasurement:s.score?{...s.score,sourceIteration:pixelDir}:null,note:s.note}))},null,2));
console.log(JSON.stringify({screens:screens.length,nativeCount,referenceCount,webCaptureIteration:captureDir,webPixelIteration:pixelDir,output:path.join(directory,'index.html')}));
