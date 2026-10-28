// Build the local comparison gallery from the capture tool's evidence manifest.
// Run from any directory: node client/tools/build-screen-qa.cjs [report-directory]
const fs = require("node:fs");
const path = require("node:path");

const repository = path.resolve(__dirname, "../..");
const directory = path.resolve(repository, process.argv[2] || "docs/qa/qa-compare/2026-10-27-implementation");
const capture = JSON.parse(fs.readFileSync(path.join(directory, "captures.json"), "utf8"));
const groups = [
  { id: "start", name: "시작·로그인", screens: ["onboarding-welcome", "onboarding-interests", "onboarding-publishers", "onboarding-building-feed", "sign-in"] },
  { id: "home", name: "홈·검색", screens: ["home-hot-featured", "home-hot-grid", "home-recent-timeline", "home-world", "home-sports", "search-trending"] },
  { id: "feed", name: "피드", screens: ["feed-for-you", "feed-following"] },
  { id: "article", name: "기사·댓글", screens: ["article-detail", "article-related-stories", "article-audio-player", "comments-thread", "comments-reply-keyboard"] },
  { id: "podcast", name: "팟캐스트", screens: ["podcast-home", "podcast-home-mini-player-bottom", "podcast-discover", "podcast-show-detail", "podcast-episodes", "podcast-player", "playlist-player"] },
  { id: "settings", name: "설정", screens: ["profile-settings", "topics-edit", "reading-preferences-sheet"] },
  { id: "notifications", name: "알림", screens: ["notifications-empty", "notification-preferences"] },
];
const specialNotes = {
  "sign-in": "소셜 로그인과 양식을 체험할 수 있습니다. 실제 인증 요청은 없으며 이메일·비밀번호를 저장하지 않습니다. 로컬 프로필 이름만 저장합니다.",
  "onboarding-interests": "선택한 관심 주제를 이 기기에 저장합니다. 실제 추천 서버에 전송하지 않습니다.",
  "onboarding-publishers": "언론사 선택은 로컬 선호 설정입니다. 실제 구독이나 언론사 계정 연결은 이루어지지 않습니다.",
  "onboarding-building-feed": "로컬 준비 상태입니다. 추천 서버의 처리 시간이나 실제 뉴스 수집 진행률을 나타내지 않습니다.",
  "feed-for-you": "샘플 추천 카드입니다. 스와이프와 양쪽 화살표가 같은 카드 순서를 사용합니다.",
  "feed-following": "팔로잉 화면의 샘플 카드입니다. 실제 언론사 구독 피드와 연결되지 않았습니다.",
  "home-sports": "스포츠 화면은 샘플 경기·뉴스 데이터입니다. 실시간 일정이나 경기 결과가 아닙니다.",
  "comments-thread": "댓글·답글·공감은 이 기기에만 저장되며 다른 사용자에게 전송되지 않습니다.",
  "comments-reply-keyboard": "웹에서는 답글 작성 상태와 입력 초점을 확인합니다. Android/iOS 가상 키보드의 노출·가림·복귀는 실기기 미검증입니다.",
  "notifications-empty": "알림 빈 상태 화면입니다. 실제 푸시 알림을 수신하거나 발송하지 않습니다.",
  "notification-preferences": "언론사별 스위치는 로컬 설정입니다. 서버 알림 구독·기기 푸시 권한 요청과 연결되지 않았습니다.",
  "podcast-home": "프로그램·회차 카탈로그는 디자인 검토용 샘플이며 외부 팟캐스트 서비스와 연결되지 않았습니다.",
  "podcast-discover": "프로그램 탐색은 샘플 카탈로그 안에서 작동합니다.",
  "podcast-show-detail": "프로그램 정보와 표지는 샘플입니다. 외부 프로그램을 실제 구독하지 않습니다.",
  "podcast-episodes": "에피소드 목록은 샘플입니다. 듣기 버튼은 Briefly 024회의 대응 구간을 재생합니다.",
  "article-audio-player": "기사 듣기는 기존 통합 플레이어로 연결됩니다. 원본과 목적은 같지만 제어 배치·한국어 커버·직접 조작 모션은 제품 적응입니다.",
  "podcast-player": "회차·기사 오디오는 하나의 통합 플레이어를 공유합니다. 이 이미지가 원본 디자인과 픽셀 단위로 같다는 뜻은 아닙니다.",
  "podcast-home-mini-player-bottom": "팟캐스트 홈과 접힌 플레이어 상태입니다. 원본의 배치와 현재의 내비게이션·직접 조작 핸들을 함께 비교합니다.",
  "playlist-player": "재생목록의 표시 순서·삭제는 로컬에서 관리합니다. 항목을 누르면 해당 샘플 구간을 재생하며, 회차의 자동 재생 순서는 바뀌지 않습니다.",
  "profile-settings": "로컬 프로필과 보관함·선호 설정을 제공합니다. 서버 계정 동기화는 연결되지 않았습니다.",
  "topics-edit": "주제 표시 여부와 순서는 이 기기에 저장합니다.",
  "reading-preferences-sheet": "글자 크기·행간·글꼴·정렬을 조절하는 읽기 설정입니다. 기사 화면에서 실제 적용 상태를 확인할 수 있습니다.",
};
const escape = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
function evidencePath(value) {
  if (typeof value !== "string" || !value) return null;
  const resolved = path.resolve(directory, value);
  if (!resolved.startsWith(directory + path.sep)) throw new Error(`Evidence escapes report directory: ${value}`);
  if (!fs.existsSync(resolved)) throw new Error(`Evidence file is missing: ${value}`);
  return value.replaceAll("\\", "/");
}
const rawResults = capture.results.filter(result => result.mode === "dark");
const byScreen = new Map(rawResults.map(result => [result.screen, result]));
if (byScreen.size !== rawResults.length) throw new Error("Duplicate screen capture in captures.json");
const expected = groups.flatMap(group => group.screens);
if (expected.length !== 30 || rawResults.length !== 30 || expected.some(id => !byScreen.has(id))) {
  throw new Error("Expected one capture record for each of the 30 dark reference states.");
}
const screens = groups.flatMap(group => group.screens.map((id, index) => {
  const source = byScreen.get(id);
  const actual = evidencePath(source.actual);
  const reference = evidencePath(source.reference);
  const errors = Array.isArray(source.errors) ? source.errors : [];
  return {
    screen: id, label: source.label_ko, group: group.id, groupLabel: group.name,
    groupOrder: index + 1, nodeId: source.node_id, route: source.route,
    actual, reference, capturedAt: source.capturedAt,
    referenceSha256: source.sha256, captureNote: source.note || "",
    implementationStatus: actual ? "웹 화면 캡처 있음" : "웹 캡처 미확인",
    serviceStatus: "로컬 체험·샘플 데이터 / 실제 서비스 연동 미검증",
    comparisonNote: specialNotes[id] || "원본을 한국어 Briefly 콘텐츠에 맞춰 구현한 화면입니다. 시각적 차이는 이미지와 실제 경로에서 확인하세요.",
    keyboardStatus: id === "comments-reply-keyboard" ? "웹 입력 초점 확인 / Android·iOS 키보드 미검증" : "해당 없음",
    runtimeErrors: errors, horizontalOverflow: typeof source.horizontalOverflow === "boolean" ? source.horizontalOverflow : null,
    qaStatus: errors.length || source.horizontalOverflow === true ? "추가 확인 필요" : "캡처 조건 기록 완료 / 시각 품질 통과 판정 아님",
  };
}));
const uniqueCaptures = new Set(screens.map(screen => screen.actual).filter(Boolean)).size;
const runtimeErrorScreens = screens.filter(screen => screen.runtimeErrors.length);
const overflowScreens = screens.filter(screen => screen.horizontalOverflow === true);
const unknownOverflowScreens = screens.filter(screen => screen.horizontalOverflow === null);
const times = screens.map(screen => screen.capturedAt).filter(value => Number.isFinite(Date.parse(value))).sort();
const localTime = value => value ? new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", dateStyle: "medium", timeStyle: "short" }).format(new Date(value)) : "미기록";
const summary = {
  referenceStates: screens.length, capturedStates: screens.filter(screen => screen.actual).length,
  uniqueCaptureFiles: uniqueCaptures, runtimeErrorScreenCount: runtimeErrorScreens.length,
  horizontalOverflowScreenCount: overflowScreens.length, overflowNotMeasuredCount: unknownOverflowScreens.length,
  firstCapturedAt: times[0] || null, lastCapturedAt: times.at(-1) || null,
};
const comparison = {
  generatedAt: new Date().toISOString(), evidenceManifest: "captures.json", platform: capture.platform,
  viewport: capture.viewport, theme: "dark", summary, groups,
  limitations: [
    "30개는 독립 페이지 수가 아니라 화면·스크롤·입력·재생 상태의 수입니다.",
    "웹 화면 구현과 실제 인증·댓글 서버·추천 서버·푸시 알림 연동을 구분합니다.",
    "Android/iOS 실기기 렌더링·키보드·성능은 이 갤러리의 캡처 증거만으로 판정할 수 없습니다.",
    "문구·데이터·폰트·플랫폼이 달라 픽셀 일치율을 계산하거나 제시하지 않습니다.",
    "런타임 오류·가로 넘침 집계는 캡처 순간의 측정입니다. 전체 기능이나 시각 품질의 통과 판정이 아닙니다.",
  ], screens,
};
fs.writeFileSync(path.join(directory, "comparison.json"), JSON.stringify(comparison, null, 2) + "\n");

function picture(src, label, caption) {
  return `<figure><figcaption>${escape(caption)}</figcaption>${src ? `<a class="image-link" href="${escape(src)}" target="_blank" rel="noopener" aria-label="${escape(label)} 원본 크기로 보기"><img loading="lazy" width="375" height="812" src="${escape(src)}" alt="${escape(label)}"></a>` : '<div class="missing">캡처 미확인</div>'}</figure>`;
}
function card(screen) {
  const warning = screen.runtimeErrors.length || screen.horizontalOverflow === true;
  const route = typeof screen.route === "string" && screen.route.startsWith("/") ? `http://127.0.0.1:8780${screen.route}` : null;
  const errorDetails = screen.runtimeErrors.length ? `<details class="error"><summary>캡처 중 오류 ${screen.runtimeErrors.length}건</summary><pre>${escape(JSON.stringify(screen.runtimeErrors, null, 2))}</pre></details>` : "";
  return `<article id="screen-${escape(screen.screen)}" data-group="${screen.group}" data-attention="${warning}" data-search="${escape(`${screen.label} ${screen.screen} ${screen.route}`.toLowerCase())}">
    <div class="card-heading"><div><p class="screen-number">${escape(screen.groupLabel)} · ${String(screen.groupOrder).padStart(2, "0")}</p><h3>${escape(screen.label)}</h3></div><span class="status ${warning ? "warning" : ""}">${warning ? "추가 확인" : "웹 캡처"}</span></div>
    <div class="pair">${picture(screen.reference, `Figma 원본 ${screen.label}`, "원본 시안 · 다크")}${picture(screen.actual, `실제 앱 ${screen.label}`, "실제 구현 · 한국어")}</div>
    <p class="comparison-note">${escape(screen.comparisonNote)}</p>
    ${screen.captureNote ? `<p class="capture-note">${escape(screen.captureNote)}</p>` : ""}
    ${screen.horizontalOverflow === true ? '<p class="error">캡처 순간 가로 넘침이 감지되었습니다.</p>' : ""}${errorDetails}
    <div class="card-links">${route ? `<a href="${escape(route)}" target="_blank" rel="noopener">앱에서 열기 <span aria-hidden="true">↗</span></a>` : ""}<a href="https://www.figma.com/design/D0l6pgIQRqw9YkdiHLkplv/?node-id=${escape(screen.nodeId.replace(":", "-"))}" target="_blank" rel="noopener">Figma 위치 ↗</a><span>${escape(screen.nodeId)}</span></div>
    <details class="evidence"><summary>경로·캡처 조건</summary><p><code>${escape(screen.route)}</code><br>${escape(localTime(screen.capturedAt))} KST<br>가로 넘침: ${screen.horizontalOverflow === null ? "미측정" : screen.horizontalOverflow ? "감지" : "감지 안 됨"} · 런타임 오류: ${screen.runtimeErrors.length}건</p><p>로컬 체험과 실제 서비스 연동은 별도입니다. 이 표시는 QA 통과 점수가 아닙니다.</p></details>
  </article>`;
}
const gallery = groups.map((group, index) => `<section id="group-${group.id}" data-section="${group.id}"><div class="section-heading"><span>${String(index + 1).padStart(2, "0")}</span><h2>${escape(group.name)}</h2><small>${group.screens.length}개 상태</small></div><div class="cards">${screens.filter(screen => screen.group === group.id).map(card).join("\n")}</div></section>`).join("\n");
const html = `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Briefly · 한국어 화면 구현 비교</title><style>
:root{color-scheme:dark;scroll-behavior:smooth;scroll-padding-top:155px;font-family:"Malgun Gothic",system-ui,sans-serif;color:#e8e9e7;background:#101214}*{box-sizing:border-box}body{margin:0}a{color:#cbd9b7;text-underline-offset:4px}a:focus-visible,button:focus-visible,select:focus-visible,input:focus-visible{outline:2px solid #cbd9b7;outline-offset:4px}header,main,.controls-inner{max-width:1440px;margin:auto;padding:28px 40px}header{padding-top:52px;padding-bottom:26px}.eyebrow{font-size:11px;letter-spacing:3px;color:#b3c79c}h1{font-size:clamp(27px,3.4vw,43px);letter-spacing:-1.8px;margin:15px 0 12px;line-height:1.4}.lede{font-size:15px;line-height:1.8;max-width:860px;color:#aeb5bc}.stats{display:flex;gap:10px;flex-wrap:wrap;margin:24px 0}.stat{padding:12px 18px;border:1px solid #343a40;border-radius:8px;min-width:140px}.stat strong{font-size:22px;margin-right:8px}.stat span{font-size:12px;color:#aeb6be}.notice{max-width:1040px;font-size:13px;line-height:1.8;color:#bfc6ce;border-left:2px solid #8c9b7d;padding:3px 0 3px 18px}.notice strong{color:#e5e9df}.resources{display:flex;flex-wrap:wrap;gap:18px;margin-top:20px;font-size:13px}.controls{position:sticky;top:0;z-index:10;background:#15181bf7;border-block:1px solid #30353b;backdrop-filter:blur(12px)}.controls-inner{padding-top:12px;padding-bottom:12px;display:flex;gap:12px;align-items:center;flex-wrap:wrap}select,input,button{font:inherit;background:#252a2f;color:#e7e9eb;border:1px solid #404850;border-radius:7px;min-height:40px;padding:8px 12px}select{font-size:13px}input{font-size:13px;flex:1;min-width:160px;max-width:340px}button{cursor:pointer;font-size:12px}.filter-label{font-size:12px;color:#aab4be}.result-count{margin-left:auto;font-size:12px;color:#b5c6a2}.jump-nav{display:flex;gap:18px;width:100%;overflow:auto;padding:4px 0 2px}.jump-nav a{font-size:12px;white-space:nowrap;text-decoration:none;color:#bdc4cc}.jump-nav a:hover{color:#fff}section{padding:12px 0 30px;scroll-margin-top:145px}.section-heading{display:flex;align-items:baseline;gap:12px;margin:20px 0}.section-heading>span{font-size:26px;font-weight:300;color:#75816a}h2{font-size:22px;margin:0}.section-heading small{color:#8e99a5;font-size:12px}.cards{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:22px}article{border:1px solid #30363d;border-radius:12px;background:#1b1f23;padding:20px;min-width:0}.card-heading{display:flex;justify-content:space-between;gap:12px;min-height:67px}.screen-number{font-size:10px;letter-spacing:.5px;color:#9aa991;margin:0 0 7px}h3{font-size:17px;line-height:1.5;margin:0}.status{font-size:10px;white-space:nowrap;color:#becbb2;align-self:flex-start;padding:4px 7px;border:1px solid #46503e;border-radius:4px}.status.warning{color:#eed49e;border-color:#8f713e}.pair{display:grid;grid-template-columns:1fr 1fr;gap:14px;align-items:start}figure{margin:0;min-width:0}figcaption{font-size:11px;color:#a8b2bd;margin:12px 0 9px}.image-link{display:block}.pair img{display:block;width:100%;height:auto;aspect-ratio:375/812;background:#101113;border:1px solid #343b43;border-radius:5px;object-fit:contain}.missing{aspect-ratio:375/812;display:grid;place-items:center;border:1px dashed #4a535e;color:#9ba7b4;font-size:12px}.comparison-note{font-size:12px;line-height:1.8;color:#c4ccd3;padding-top:16px;margin:0}.capture-note{font-size:12px;line-height:1.7;color:#dfc68d;padding:10px 12px;background:#2c291f;border-radius:6px}.card-links{display:flex;gap:14px;flex-wrap:wrap;align-items:center;margin-top:16px;padding-top:13px;border-top:1px solid #313840;font-size:11px}.card-links span:last-child{color:#7f8b98;margin-left:auto}.evidence{font-size:11px;color:#929eab;line-height:1.8;margin-top:15px}summary{cursor:pointer}code{font-size:11px;overflow-wrap:anywhere}.error{color:#efd29d;font-size:12px;line-height:1.6}pre{white-space:pre-wrap;overflow-wrap:anywhere}.empty{padding:70px 15px;text-align:center;color:#acb7c2}footer{max-width:1440px;margin:auto;padding:28px 40px 42px;color:#8d99a6;font-size:11px;border-top:1px solid #2d343c;line-height:1.8}[hidden]{display:none!important}@media(max-width:1050px){.cards{grid-template-columns:1fr}article{max-width:740px;width:100%;margin:auto}.pair{max-width:660px;margin:auto}header,main,.controls-inner{padding-left:24px;padding-right:24px}}@media(max-width:580px){header,main,.controls-inner{padding-left:14px;padding-right:14px}header{padding-top:28px}.stat{min-width:0;flex:1;padding:10px}.stat strong{font-size:18px;display:block}.stat span{font-size:10px}.controls-inner{gap:8px}.filter-label{display:none}input{min-width:110px;max-width:180px}.result-count{width:100%;margin-left:0}.jump-nav{gap:14px}article{padding:12px}.pair{gap:8px}h3{font-size:15px}.status{font-size:9px}.card-links{gap:10px}section{scroll-margin-top:170px}.card-heading{min-height:62px}}@media(prefers-reduced-motion:reduce){:root{scroll-behavior:auto}}
</style></head><body><header><div class="eyebrow">BRIEFLY / SCREEN IMPLEMENTATION</div><h1>한국어로 이어진 화면들.</h1><p class="lede">다크 원본을 왼쪽에, 실제 한국어 구현을 오른쪽에 놓았습니다. <strong>30개 화면 상태</strong>를 7개 흐름으로 묶었습니다. 스크롤·입력·플레이어 상태를 포함하며, 30개 독립 페이지를 뜻하지 않습니다.</p><div class="stats"><div class="stat"><strong>${summary.capturedStates}/30</strong><span>상태별 웹 캡처</span></div><div class="stat"><strong>${summary.runtimeErrorScreenCount}</strong><span>오류 기록 화면</span></div><div class="stat"><strong>${summary.horizontalOverflowScreenCount}</strong><span>가로 넘침 감지</span></div><div class="stat"><strong>7</strong><span>화면 묶음</span></div></div><div class="notice"><strong>화면 구현과 실제 서비스 연결은 다릅니다.</strong><br>로그인·댓글·알림·구독은 로컬 체험입니다. 실제 인증·댓글 서버·푸시 알림에 연결하지 않았습니다. Android/iOS 키보드와 실기기 렌더링은 별도 검증 대상입니다.<br>${escape(capture.platform)} · ${capture.viewport.width} × ${capture.viewport.height} · DPR ${capture.viewport.dpr} · 다크<br>캡처: ${escape(localTime(summary.firstCapturedAt))}–${escape(localTime(summary.lastCapturedAt))} KST. 오류·넘침 수치는 캡처 순간의 기록이며 QA 통과나 픽셀 일치 점수가 아닙니다.${summary.overflowNotMeasuredCount ? `<br>가로 넘침 미측정: ${summary.overflowNotMeasuredCount}개 상태` : ""}</div><div class="resources"><a href="motion-options.html">모션·결정안 보기 ↗</a><a href="REPORT.md">검증 요약</a><a href="comparison.json">비교 데이터</a><a href="captures.json">원본 캡처 기록</a></div></header><div class="controls"><div class="controls-inner"><label class="filter-label" for="group-filter">묶음</label><select id="group-filter"><option value="all">모든 화면 · 30</option>${groups.map(group => `<option value="${group.id}">${escape(group.name)} · ${group.screens.length}</option>`).join("")}</select><input id="screen-search" type="search" aria-label="화면 이름 또는 경로 검색" placeholder="화면 이름·경로 검색"><button id="reset-filter" type="button">초기화</button><span class="result-count" aria-live="polite">30개 상태 표시</span><nav class="jump-nav" aria-label="화면 묶음 이동">${groups.map(group => `<a href="#group-${group.id}" data-jump="${group.id}">${escape(group.name)}</a>`).join("")}</nav></div></div><main>${gallery}<p id="empty" class="empty" hidden>검색에 맞는 화면이 없습니다. 다른 이름이나 경로로 찾아보세요.</p></main><footer>이미지를 누르면 원본 크기로 열립니다. 앱 경로는 로컬 서버 8780이 실행 중일 때 열립니다.<br>저장된 PNG를 화면 배경으로 붙인 결과가 아니라, 앱의 실제 렌더링을 캡처한 비교입니다. 한국어·샘플 데이터·플랫폼 차이는 개별 설명과 함께 판단하세요.</footer><script>
const group = document.getElementById('group-filter'); const search = document.getElementById('screen-search');
function filter() { let visible = 0; const words = search.value.toLowerCase().trim().split(/\\s+/).filter(Boolean); for(const card of document.querySelectorAll('article')) { card.hidden = (group.value !== 'all' && card.dataset.group !== group.value) || !words.every(word => card.dataset.search.includes(word)); if(!card.hidden) visible++; } for(const section of document.querySelectorAll('section')) section.hidden = ![...section.querySelectorAll('article')].some(card => !card.hidden); document.querySelector('.result-count').textContent = visible + '개 상태 표시'; document.getElementById('empty').hidden = visible !== 0; }
group.addEventListener('change', filter);search.addEventListener('input', filter);document.getElementById('reset-filter').addEventListener('click',()=>{group.value='all';search.value='';filter()});for(const link of document.querySelectorAll('[data-jump]')) link.addEventListener('click',()=>{group.value='all';search.value='';filter()});
</script></body></html>`;
fs.writeFileSync(path.join(directory, "index.html"), html);
console.log(`Built ${path.relative(repository, directory)}/index.html: ${summary.capturedStates} captures, ${summary.referenceStates} states, ${groups.length} groups.`);
