// Local, silent interaction prototype. No network data, audio service, backend or account writes.
const canvas=document.querySelector('#screen');
function readLocal(key,fallback){try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}}
const state={saved:readLocal('briefly-system-saved',[]),time:readLocal('briefly-system-time',25),playing:sessionStorage.getItem('briefly-system-playing')==='true',speed:1};
function navigate(screen,issue=BRIEFLY.issue,theme=BRIEFLY.theme){location.href=`app.html?screen=${screen}&theme=${theme}&logo=${BRIEFLY.logo}&issue=${issue}`}
go=navigate;
const selectedLogo=BRIEFLY_LOGOS.find(x=>x.id===BRIEFLY.logo);
function toast(message){document.querySelector('.preview-toast')?.remove();const e=document.createElement('output');e.className='preview-toast';e.setAttribute('role','status');e.textContent=message;canvas.append(e);setTimeout(()=>e.remove(),1800)}
function sheet(title,html){const last=document.activeElement;const mask=document.createElement('div');mask.className='sheet-mask';mask.innerHTML=`<section class="sheet" role="dialog" aria-modal="true" aria-label="${title}"><button class="close" aria-label="닫기">×</button><h2>${title}</h2>${html}</section>`;canvas.append(mask);const close=()=>{mask.remove();last?.focus()};mask.querySelector('.close').onclick=close;mask.onclick=e=>{if(e.target===mask)close()};mask.onkeydown=e=>{if(e.key==='Escape')close();if(e.key==='Tab'){const els=[...mask.querySelectorAll('button,input,a')],i=els.indexOf(document.activeElement);if(e.shiftKey&&i===0){e.preventDefault();els.at(-1).focus()}else if(!e.shiftKey&&i===els.length-1){e.preventDefault();els[0].focus()}}};mask.querySelector('button').focus();return mask;}
function save(){const id=activeIssue.id;state.saved=state.saved.includes(id)?state.saved.filter(x=>x!==id):[...state.saved,id];localStorage.setItem('briefly-system-saved',JSON.stringify(state.saved));updateSaved();toast(state.saved.includes(id)?'이슈를 저장했어요':'저장을 취소했어요')}
function updateSaved(){document.querySelector('.saved-mark')?.remove();const b=document.querySelector('[aria-label="이슈 저장"]');b?.setAttribute('aria-pressed',String(state.saved.includes(activeIssue.id)));if(state.saved.includes(activeIssue.id)&&['read','player'].includes(BRIEFLY.screen)){const e=document.createElement('span');e.className='saved-mark';e.textContent='✓';canvas.append(e)}}
function sources(){const m=sheet('이슈의 출처',activeIssue.sources.map((s,i)=>`<div class="source-row"><b>${i+1}. ${s}</b><p>이 문장의 관점과 질문을 확인하는 편집 자료</p><span class="caption">시안용 자료 · 실제 회차 발행 시 원문과 작성일 연결</span></div>`).join('')+'<button class="product-button" id="save-sheet">이슈 저장</button>');m.querySelector('#save-sheet').onclick=save}
function library(){const list=ISSUES.map((x,i)=>({x,i})).filter(({x})=>state.saved.includes(x.id));const m=sheet('저장한 이슈',list.length?list.map(({x,i})=>`<button class="result" data-issue="${i}">${x.short}<small>10월 24일 · 같은 구간 듣기 가능</small></button>`).join(''):'<p>다시 읽고 싶은 이슈를 모아 두세요.</p><p class="caption">읽기 화면 아래 저장을 누르면 이곳에서 이어갈 수 있어요.</p>');m.querySelectorAll('[data-issue]').forEach(b=>b.onclick=()=>navigate('read',Number(b.dataset.issue)))}
function issueList(){const m=sheet('이번 회차',ISSUES.map((x,i)=>`<button class="result" data-issue="${i}">${i+1}. ${x.short}<small>${format(x.start)}부터 · ${format(x.end-x.start)}</small></button>`).join(''));m.querySelectorAll('[data-issue]').forEach(b=>b.onclick=()=>{const i=Number(b.dataset.issue);localStorage.setItem('briefly-system-time',JSON.stringify(ISSUES[i].start));navigate('player',i)})}
function fontSheet(){const m=sheet('읽기 글자 크기','<div class="segment-control">'+[16,19,22].map(n=>`<button class="product-button" data-size="${n}">${n===16?'기본':n===19?'크게':'더 크게'}</button>`).join('')+'</div>');m.querySelectorAll('[data-size]').forEach(b=>b.onclick=()=>{document.documentElement.style.setProperty('--reader-size',b.dataset.size+'px');m.remove()})}
function format(n){return Math.floor(n/60).toString().padStart(2,'0')+':'+Math.floor(n%60).toString().padStart(2,'0')}
function listen(i=BRIEFLY.issue){localStorage.setItem('briefly-system-time',JSON.stringify(ISSUES[i].start));navigate('player',i)}
function bind(){
 document.querySelectorAll('.hit').forEach(e=>e.remove());
 const view=BRIEFLY.screen;
 applyScreenRefinements();
 if(view==='read'){
  const body=canvas.querySelector('.node>.node');if(body)body.style.visibility='hidden';
  const article=document.createElement('article');article.className='article-scroll';article.innerHTML=`<div class="date">10월 24일 · 이슈 ${BRIEFLY.issue+1} / 3</div><h1>${activeIssue.title}</h1><p>${activeIssue.summary}</p><figure><img src="${activeIssue.photo}" alt="이슈의 주제를 보여 주는 키트 이미지"><figcaption>시안용 편집 이미지 · News & Podcast UI Kit</figcaption></figure><h2>함께 생각할 질문</h2>${activeIssue.body.split('\n\n').map(p=>'<p>'+p+'</p>').join('')}<button class="product-button" id="listen-article">이 구간 듣기 · ${format(activeIssue.start)}</button><button class="product-button" id="sources-article">출처 2개 확인</button>`;canvas.append(article);article.querySelector('#listen-article').onclick=()=>listen();article.querySelector('#sources-article').onclick=sources;
  // Preserve the original publisher row geometry and use the candidate wordmark there.
  for(const n of canvas.querySelectorAll('.node')){const r=n.getBoundingClientRect();if(r.y>=58&&r.y<88&&r.width<130&&r.x>120)n.style.visibility='hidden';}
  const brand=document.createElement('div');brand.className='brand-header';brand.innerHTML=selectedLogo.wordmark;canvas.append(brand);
 }
 if(['read','player'].includes(view)){
  hit(0,734,60,44,'오늘로 돌아가기',()=>navigate('home'));hit(148,734,84,44,'출처 보기',sources);hit(238,734,44,44,view==='player'?'같은 이슈 읽기':'이 구간 듣기',()=>view==='player'?navigate('read'):listen());hit(287,734,44,44,'글자 크기',view==='player'?()=>sheet('전체 대본','<p>'+activeIssue.body.replaceAll('\n\n','</p><p>')+'</p>'):fontSheet);hit(330,734,45,44,'이슈 저장',save);
 }else{
  mountNavigation(canvas,view,navigate);
 }
 if(view==='home'){
  hit(287,48,44,44,'글자 크기',fontSheet);hit(331,48,44,44,'저장한 이슈',library);hit(16,228,319,336,'첫 번째 이슈 읽기',()=>navigate('read',0));hit(16,580,343,128,'두 번째 이슈 읽기',()=>navigate('read',1));hit(16,156,343,64,'오늘 회차 자세히',()=>navigate('edition'));
 }
 if(view==='feed'){hit(16,620,343,66,'이슈 읽기',()=>navigate('read'));hit(100,48,90,44,'오늘 이슈',()=>navigate('feed',0));hit(198,48,94,44,'저장한 이슈',library)}
 if(view==='edition'){hit(0,44,56,52,'오늘로 돌아가기',()=>navigate('home'));hit(16,530,343,180,'첫 번째 이슈 읽기',()=>navigate('read',0));}
 if(view==='mini'){
  const y=BRIEFLY.theme==='dark'?718:64;
  hit(0,y,277,60,'전체 플레이어 열기',()=>navigate('player'));
  for(const n of canvas.querySelectorAll('.node')){const r=n.getBoundingClientRect();if(Math.abs(r.x-287)<.1&&Math.abs(r.y-y-12)<.1&&r.width===76&&r.height===40){n.hidden=true;n.dataset.replacedBy='mini-controls';}}
  const controls=document.createElement('div');controls.className='mini-controls';controls.style.top=(y+10)+'px';
  controls.innerHTML='<button aria-label="미니 플레이어 10초 뒤로"><img width="24" height="24" src="/kit/icons/linear/video-audio-sound/rewind-10-seconds-back--1440-35365.svg" alt=""></button><button aria-label="미니 플레이어 재생"><img width="32" height="32" alt=""></button>';
  const [back,play]=controls.querySelectorAll('button');const paintPlay=()=>{play.setAttribute('aria-pressed',String(state.playing));play.querySelector('img').src='/kit/icons/bold/video-audio-sound/'+(state.playing?'pause-circle--1440-35792.svg':'play-circle--1440-35790.svg')};
  back.onclick=()=>{state.time=Math.max(0,state.time-10);updateTime();toast('10초 뒤로 · '+format(state.time))};play.onclick=()=>{state.playing=!state.playing;sessionStorage.setItem('briefly-system-playing',String(state.playing));paintPlay();toast(state.playing?'무음 재생 시안':'일시정지')};paintPlay();canvas.append(controls);
  hit(16,430,343,200,'회차 자세히',()=>navigate('edition'));
 }

 if(view==='player'){
  hit(155.5,642,64,64,'재생 또는 일시정지',()=>{state.playing=!state.playing;sessionStorage.setItem('briefly-system-playing',String(state.playing));setPlaybackGlyph(state.playing);const b=document.querySelector('[aria-label="재생 또는 일시정지"]');b.setAttribute('aria-pressed',String(state.playing));b.innerHTML=state.playing?'<img src="/kit/icons/bold/video-audio-sound/pause-circle--1440-35792.svg" width="64" height="64" alt="">':'';toast(state.playing?'무음 재생 시안 · 구간과 대본을 확인하세요':'일시정지')});
  hit(77,642,44,64,'10초 뒤로',()=>{state.time=Math.max(0,state.time-10);updateTime()});hit(250,642,44,64,'10초 앞으로',()=>{state.time=Math.min(312,state.time+10);updateTime()});hit(315,642,44,64,'회차 구간 목록',issueList);hit(15,642,44,64,'재생 속도',()=>{state.speed=state.speed===1?1.25:state.speed===1.25?1.5:1;toast(state.speed+'배속')});
  const range=document.createElement('input');range.type='range';range.className='seek';range.min=0;range.max=312;range.value=state.time;range.setAttribute('aria-label','회차 재생 위치');range.oninput=()=>{state.time=Number(range.value);updateTime()};canvas.append(range);if(state.time<activeIssue.start||state.time>=activeIssue.end)state.time=activeIssue.start;updateTime();
 }
 if(view==='search'){
  if(BRIEFLY.theme==='light'){for(const img of canvas.querySelectorAll('.vector'))if(img.getBoundingClientRect().y<104)img.style.filter='invert(1)';}
  const input=mountSearchField(true);
  const results=document.createElement('section');results.className='search-results';canvas.append(results);const search=()=>{const found=ISSUES.map((x,i)=>({x,i})).filter(({x})=>(x.title+x.body).includes(input.value));results.innerHTML='<h2>'+ (input.value?'검색 결과':'이번 회차의 이슈')+'</h2>'+ (found.length?found.map(({x,i})=>`<button class="result" data-issue="${i}">${x.short}</button>`).join(''):'<p>일치하는 이슈가 없어요.</p><p>다른 단어로 검색해 보세요.</p>');results.querySelectorAll('button').forEach(b=>b.onclick=()=>navigate('read',+b.dataset.issue))};input.addEventListener('input',search);search();
 }
 if(view==='settings'){
  for(const n of canvas.querySelectorAll('.text')){const rect=n.getBoundingClientRect(),label=n.textContent;if(rect.width<1||rect.height<1)continue;const f={'라이트':()=>navigate('settings',BRIEFLY.issue,'light'),'다크':()=>navigate('settings',BRIEFLY.issue,'dark'),'시스템':()=>navigate('settings',BRIEFLY.issue,matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light'),'저장한 이슈':library,'이어서 듣기':()=>navigate('player'),'Briefly 사용법':()=>sheet('읽고, 같은 이야기를 듣기','<p>오늘의 회차에서 이슈를 고르고 읽어 보세요. 아래 헤드폰을 누르면 그 이슈의 시작 지점으로 이동합니다.</p>'),'의견 보내기':()=>sheet('의견 보내기','<p>이 화면은 디자인 시안입니다. 실제 문의 전송은 연결 전입니다.</p>'),'개인정보 안내':()=>sheet('시안의 저장 방식','<p>저장한 이슈와 재생 위치만 이 브라우저에 저장됩니다. 서버로 전송하지 않습니다.</p>') }[label];if(f)hit(Math.max(0,rect.x-8),rect.y-10,Math.max(64,rect.width+16),44,label,f);}
 }
 if(view==='player'&&state.playing){setPlaybackGlyph(true);const b=document.querySelector('[aria-label="재생 또는 일시정지"]');b.setAttribute('aria-pressed','true');b.innerHTML='<img src="/kit/icons/bold/video-audio-sound/pause-circle--1440-35792.svg" width="64" height="64" alt="">';}
 updateSaved();parent.postMessage({type:'briefly-system',screen:view,theme:BRIEFLY.theme,logo:BRIEFLY.logo,issue:BRIEFLY.issue},location.origin);
}
function updateTime(){const progress=canvas.querySelector('[data-name="Progress=50%"]');if(progress){const x=6+state.time/312*323;progress.innerHTML=`<svg width="335" height="12" viewBox="0 0 335 12"><rect y="4" width="335" height="4" rx="2" fill="#E9E9E9" fill-opacity=".3"/><rect y="4" width="${x}" height="4" rx="2" fill="white"/><circle cx="${x}" cy="6" r="6" fill="white"/></svg>`;}const next=ISSUES.findIndex(x=>state.time>=x.start&&state.time<x.end);if(BRIEFLY.screen==='player'&&next>=0&&next!==BRIEFLY.issue){localStorage.setItem('briefly-system-time',JSON.stringify(state.time));navigate('player',next);return;}localStorage.setItem('briefly-system-time',JSON.stringify(state.time));const e=[...canvas.querySelectorAll('.text')].find(e=>e.dataset.name==='00:25');if(e)e.querySelector('.text-content').textContent=format(state.time);const input=canvas.querySelector('.seek');if(input){input.value=state.time;input.setAttribute('aria-valuetext',format(state.time)+' / 05:12')} }
setInterval(()=>{if(state.playing){state.time=Math.min(312,state.time+state.speed);if(state.time===312)state.playing=false;updateTime()}},1000);
const waitReady=setInterval(async()=>{if(document.body.dataset.ready==='true'){clearInterval(waitReady);await Promise.all([document.fonts.load('400 16px Pretendard','가나다'),document.fonts.load('600 18px Pretendard','가나다'),document.fonts.load('500 24px "Briefly Serif KR"','가나다')]);bind();await Promise.all([document.fonts.ready,...[...document.querySelectorAll("img")].map(i=>i.decode())]);requestAnimationFrame(()=>requestAnimationFrame(()=>document.body.dataset.productReady='true'))}},25);
