// Adapt content before the SAME kit renderer runs. Raw Figma contract remains immutable.
const query=new URLSearchParams(location.search);if(!query.has('screen')){query.set('screen','home');history.replaceState({},'',location.pathname+'?'+query);}
const originalImages={...KIT_DATA.images};
window.BRIEFLY={screen:query.get('screen')||'home',theme:query.get('theme')||'light',logo:query.get('logo')||BRIEFLY_TOKENS.logo.selected,issue:Math.min(2,Math.max(0,Number(query.get('issue')||0)))};
if(!BRIEFLY_LOGOS.some(l=>l.id===BRIEFLY.logo))BRIEFLY.logo=BRIEFLY_TOKENS.logo.selected;
window.ISSUES=[
 {id:'seat',title:'자리 하나를 바꾸는 일,\n여행의 예절은 누가 정할까',short:'자리 하나를 바꾸는 일',summary:'좌석을 바꿔 달라는 작은 부탁. 누군가의 편의와 다른 사람의 선택은 어디에서 만날 수 있을까요?',body:'비행기에서 좌석을 바꿔 달라는 부탁을 받으면 잠깐 망설이게 됩니다. 함께 앉고 싶은 마음도, 미리 고른 자리를 지키고 싶은 마음도 이해되기 때문입니다.\n\n같은 상황을 서로 다른 자리에서 보면 질문이 달라집니다. 부탁하는 사람에게 필요한 것은 설명이고, 부탁받는 사람에게 필요한 것은 거절할 수 있는 여유입니다.\n\n이번 이슈는 누가 옳은지 서둘러 정하기보다, 작은 부탁이 관계에 남기는 흔적을 살펴봅니다. 글을 읽은 뒤 같은 구간을 들으며 생각을 이어 가세요.',photo:'/kit/illustrations/people.png',start:0,end:104,sources:['좌석 교환에 관한 질문 정리','서로 다른 입장에서 읽기']},
 {id:'music',title:'음악이 공간의\n분위기가 되는 순간',short:'음악이 공간의 분위기가 될 때',summary:'기억에 남는 멜로디보다 오래 머무는 분위기. 우리는 음악의 무엇을 듣고 있을까요?',body:'음악을 듣는 방식은 한 가지가 아닙니다. 가사를 따라가기도 하고, 다른 일을 하는 동안 소리의 흐름 곁에 머물기도 합니다.\n\n어떤 음악은 기억할 문장보다 머물고 싶은 공간을 만듭니다. 반복되는 리듬과 넓게 비워 둔 소리가 일상의 속도를 조금 바꾸는 순간을 떠올려 보세요.\n\n배경으로 흐르던 음악을 잠깐 앞으로 가져와 듣습니다. 같은 곡에서도 어제와 다른 소리가 들릴지 모릅니다.',photo:'/kit/photos/poolside-hat.png',start:104,end:213,sources:['음악과 공간의 관계 메모','분위기를 설명하는 단어들']},
 {id:'city',title:'도시의 빈 공간에는\n어떤 내일이 들어올까',short:'도시의 빈 공간을 다시 읽기',summary:'비어 있는 공간은 끝이 아니라 다음 질문의 시작일 수 있습니다. 무엇을 남기고, 무엇을 바꿀까요?',body:'길을 걷다 오래 비어 있는 가게 앞에 멈춥니다. 한때 그곳을 드나들던 사람들과 아직 오지 않은 사람들을 함께 떠올리게 됩니다.\n\n건물을 새롭게 쓰는 일은 벽을 고치는 데서 끝나지 않습니다. 동네에 필요한 시간을 담고, 누구나 들어올 수 있는 문턱을 만드는 일이기도 합니다.\n\n오늘은 빈 공간을 채울 정답보다 그곳에 필요한 질문을 모아 봅니다. 우리 동네라면 어떤 시간을 담고 싶나요?',photo:'/kit/photos/painting.png',start:213,end:312,sources:['공간을 다시 쓰는 질문','동네에서 관찰한 장면들']}
];
const activeIssue=ISSUES[BRIEFLY.issue];
const symbol='/logos/'+BRIEFLY.logo+'-symbol.svg';
const common={'Home':'오늘','Feed':'이슈','Podcast':'듣기','Profile':'설정','Explore':'회차·이슈 검색','Good morning':'오늘의 회차','Tuesday, 28 February':'10월 24일 토요일','36°C':'5분 12초','⛅️':'','Hot':'전체','Recent':'사회','World':'세계','Sport':'문화','Science':'과학','Health':'생활','Following':'오늘의 이슈','For You':'저장한 이슈','Read':'읽기','Listen':'듣기','The Wall Street Journal':'Briefly','COINDESK':'Briefly','CNN':'Briefly','Pushkin Industries':'2026년 10월 24일','The Loudest Girl in the World':BRIEFLY_TOKENS.edition.title,'Latest episode':'전체 듣기','Episode':'이번 회차의 이슈','FOR YOU':'오늘의 회차','CONTINUE LISTENING':'이어서 듣기','NEW EPISODES':'회차의 다른 이슈','Trung':'나의 Briefly','info.trungluu@gmail.com':'짧게 읽고, 같이 듣는 오늘','GENERAL':'보관함','Bookmarked Sessions':'저장한 이슈','Activity':'이어서 듣기','Apperance':'화면 모드','Light':'라이트','Dark':'다크','System':'시스템','SETTINGS':'설정','How to use':'Briefly 사용법','Contact us':'의견 보내기','Privacy & Safety':'개인정보 안내','Trending Searches':'이번 회차에서 찾기','Charging station':'좌석','Food':'여행','Nautical':'부탁','Healthcare':'선택','Leisure':'음악','Emergency':'공간','Cafe and restaurant':'문화','Public transport':'도시','Sightseeing':'동네','Store':'빈 공간','Filling station':'읽기','Accommodation':'듣기','Finance':'회차','Personal transport':'오늘'};
function changeText(n,value){n.characters=value;const first=n.segments?.[0]||n;n.segments=[{...first,characters:value,start:0,end:value.length}];}
function adapt(n,frameRoot=n,issueContext=null){
 const localTitle=(n.children||[]).find(c=>c.type==='TEXT'&&/^(You Might|The almost|Chelsea|The 1977)/.test(c.characters));
 if(localTitle)issueContext=ISSUES[localTitle.characters.startsWith('You Might')?0:localTitle.characters.startsWith('The almost')?1:localTitle.characters.startsWith('Chelsea')?2:BRIEFLY.issue];
 n.sourceName=n.name;
 if(n.vector)n.vector='/exact/'+n.vector;


 if(n.type==='TEXT'){
  const before=n.characters;
  if(Object.hasOwn(common,before))changeText(n,common[before]);
  else if(before.startsWith('The Four Most'))changeText(n,ISSUES[0].title.replace('\n',' '));
  else if(before.startsWith('Most fliers'))changeText(n,ISSUES[0].summary);
  else if(before.startsWith('What Middle-Aged'))changeText(n,ISSUES[1].short);
  else if(before.startsWith('Joshua Tree'))changeText(n,ISSUES[2].short);
  else if(before.startsWith('How Khruangbin')||before.startsWith("'Groundhog"))changeText(n,activeIssue.title);
  else if(before.startsWith('I worry')){
   const originalSegments=n.segments;changeText(n,activeIssue.body);
   const split=activeIssue.body.indexOf('\n\n');
   n.segments=[{...originalSegments[0],characters:activeIssue.body.slice(0,split)}, {...originalSegments[1],characters:activeIssue.body.slice(split)}];
   n.textAlignVertical='TOP';n.height=240;
  }
  else if(before.startsWith('East of Los Angeles')){changeText(n,n.fontSize===18||BRIEFLY.screen==='feed'?activeIssue.body:ISSUES[2].summary);if(n.fontSize===18){const all=n.segments[0];const split=activeIssue.body.indexOf('\n\n');n.segments=[{...all,characters:activeIssue.body.slice(0,split)},{...all,characters:activeIssue.body.slice(split),fills:[{type:'SOLID',color:{r:1,g:1,b:1},opacity:.2}]}];}}
  else if(before.startsWith('From Where'))changeText(n,activeIssue.short);
  else if(before.startsWith('Jan 2023'))changeText(n,'10월 24일 · 이슈 '+(BRIEFLY.issue+1)+' / 3');
  else if(before==='00:25')changeText(n,'00:25');else if(before==='10:25')changeText(n,'05:12');
  else if(before.startsWith('If you’ve')||before.startsWith("If you've"))changeText(n,'세 가지 이슈를 한 회차로.\n읽던 문장에서 같은 이야기를 들어 보세요.');
  else if(before.startsWith('You Might'))changeText(n,ISSUES[0].short);else if(before.startsWith('The almost'))changeText(n,ISSUES[1].short);else if(before.startsWith('Chelsea'))changeText(n,ISSUES[2].short);
  else if(before.startsWith('In this guest'))changeText(n,(issueContext||activeIssue).summary);
  else if(before.startsWith('The 1977'))changeText(n,activeIssue.short);
  else if(before.startsWith('The 70s'))changeText(n,activeIssue.summary);
  else if(before==='Shows, Episodes, and More')changeText(n,'회차·이슈 검색');
  else if(before.includes('May 2024')||before.includes('Feb 2024'))changeText(n,'10월 24일 · 회차 024');
  else if(before.startsWith('Comments'))changeText(n,'출처 2');else if(before==='21 min')changeText(n,'1:44');else if(before==='125')changeText(n,'2');else if(['13:24','13:02','5:02'].includes(before))changeText(n,'1:44');
  // Korean is an explicit locale adaptation, not a claim that the kit includes Korean fonts.
  for(const s of [n,...n.segments||[]])if(/[가-힣]/.test(n.characters)){
   const serif=s.fontName?.family==='Playfair Display';
   const originalWeight=s.fontWeight??s.fontName?.variationSettings?.wght??400;
   // Locale optical adjustment: preserve regular copy; reduce dense Korean emphasis one step.
   // Both CSS weight and variable-font axis must agree. Keep the raw kit contract untouched.
   const mapping=BRIEFLY_TOKENS.typography.koreanWeightMapping;
   const weight=(serif?mapping.serif:mapping.ui)[originalWeight]??originalWeight;
   s.sourceFontWeight=originalWeight;s.fontWeight=weight;
   s.fontName={family:serif?'Briefly Serif KR':'Pretendard',style:weight===400?'Regular':weight===500?'Medium':'SemiBold',variationSettings:{wght:weight}};
  }
  if(before==='CNN'){n.width=80;}if(before==='Trung'){n.width=220;}if(before==='info.trungluu@gmail.com'){n.width=240;n.absoluteBoundingBox.x=frameRoot.absoluteBoundingBox.x+88;}

  if(before==='36°C'){n.width=76;n.fontSize=14;n.segments[0].fontSize=14;}
  if(['Light','Dark','System'].includes(before)){n.width=50;n.absoluteBoundingBox.x-=7;}
  if(['Following','For You'].includes(before)){
   changeText(n,before==='Following'?'오늘 이슈':'저장 이슈');n.width=80;
   n.absoluteBoundingBox.x=frameRoot.absoluteBoundingBox.x+(before==='Following'?105:194);
  }
 }
 for(const f of n.fills||[])if(f.type==='IMAGE'){
  const original=originalImages[f.imageHash]||'';
  if(original.endsWith('/google-raster.png')){f.visible=false;continue;}
  if(BRIEFLY.screen==='feed'&&original.endsWith('/record-player.png'))KIT_DATA.images[f.imageHash]=activeIssue.photo;
  if(original.includes('/avatars/'))KIT_DATA.images[f.imageHash]='/logos/'+BRIEFLY.logo+'-app-icon.svg';
  // All cards in this prototype belong to edition 024; share its cover through the image hash.
  if(original.includes('/covers/')){KIT_DATA.images[f.imageHash]=BRIEFLY_TOKENS.imagery.editionCover;continue;}
  if(/logos\//.test(original)||n.width<=24&&n.height<=24&&!original.includes('emoji'))KIT_DATA.images[f.imageHash]=symbol;
 }
 for(const child of n.children||[])adapt(child,frameRoot,issueContext);
}
for(const v of Object.values(KIT_DATA.nodes))adapt(v.document);
// Product mapping does not carry over the English reference's contradictory glyph offsets.
document.documentElement.dataset.theme=BRIEFLY.theme;

if(BRIEFLY.screen==='search'&&BRIEFLY.theme==='light'){
 const frame=KIT_DATA.nodes['8201:27736'].document;
 function lightSearch(n){if(n.width===343&&n.height===44){n.fills=[{type:'SOLID',color:{r:0.9124511480331421,g:0.9124511480331421,b:0.9124511480331421},opacity:.6}];n.strokes=[{type:'SOLID',color:{r:0,g:0,b:0},opacity:.08}];}
 if(n===frame||n.absoluteBoundingBox.y-frame.absoluteBoundingBox.y<104){for(const paint of [...n.fills||[],...n.strokes||[],...(n.segments||[]).flatMap(s=>s.fills||[])])if(paint.color){const c=paint.color;if(c.r>.95&&c.g>.95&&c.b>.95)paint.color={r:0,g:0,b:0};else if(Math.abs(c.r-23/255)<.005)paint.color={r:245/255,g:245/255,b:245/255};}for(const c of n.children||[])lightSearch(c);}}
 lightSearch(frame);
}
