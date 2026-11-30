// Product adaptations found in the whole-screen review; raw kit data remains unchanged.
function applyScreenRefinements(){
 const view=BRIEFLY.screen, dark=BRIEFLY.theme==='dark';
 // Small publisher marks need a foreground color, unlike opaque cover artwork.
 for(const p of canvas.querySelectorAll('.paint')){
  const r=p.getBoundingClientRect(),url=p.style.backgroundImage;
  if(url.includes('/logos/')&&r.width>1&&r.width<=24&&r.height<=24){
   p.style.backgroundImage=`url('/logos/${BRIEFLY.logo}-symbol.svg')`;
   const onCover=view==='player'||view==='edition'&&r.y<480||view==='mini'&&r.y>280&&r.y<540;
   p.style.filter=dark||onCover?'grayscale(1) invert(1)':'grayscale(1)';
   p.dataset.brandSurface=dark||onCover?'dark':'light';
  }
 }
 // Edition 024 has a dark upper field; use white chrome above the cover in both modes.
 if(view==='edition'&&dark){
  for(const img of canvas.querySelectorAll('.vector'))if(img.getBoundingClientRect().y<96)img.style.filter='invert(1)';
  for(const text of canvas.querySelectorAll('.text'))if(text.getBoundingClientRect().y<44){text.style.color='white';text.querySelectorAll('span').forEach(s=>s.style.color='white');}
 }
 if(view==='edition'){
  const label=[...canvas.querySelectorAll('.text')].find(e=>e.textContent==='전체 듣기');
  if(label){const button=label.closest('[data-name="Property 1=48px, Property 2=Filled"]');if(button){button.hidden=true;button.dataset.replacedBy='edition-play';}}
  const button=document.createElement('button');button.className='edition-play';button.id='edition-play';button.setAttribute('aria-label','회차 전체 듣기');
  button.innerHTML='<img src="/kit/icons/bold/video-audio-sound/play--1440-35708.svg" width="24" height="24" alt=""><span>전체 듣기</span>';
  button.onclick=()=>listen(0);canvas.append(button);
 }
 if(['home','mini'].includes(view))mountSearchField(false);
 if(view==='settings')mountThemeControl();
 alignLocalizedContent();
 if(view==='feed')for(const n of canvas.querySelectorAll('.text'))if(n.dataset.name.startsWith('I worry')){
  const text=n.querySelector('.text-content');Object.assign(text.style,{display:'block',height:'240px',overflow:'hidden'});
 }
}
// Source card frames stay fixed. Text stacks hug their translated line count.
function alignLocalizedContent(){
 for(const group of canvas.querySelectorAll('[data-name="Frame 787"],[data-name="Frame 4699"]')){
  const texts=[...group.children].filter(e=>e.classList.contains('text'));
  if(texts.length!==2)continue;
  const [title,summary]=texts,a=title.getBoundingClientRect(),b=summary.getBoundingClientRect();
  const gap=b.top-a.bottom;
  group.classList.add('card-copy-stack');group.dataset.copyGap=gap;
  group.style.gap=gap+'px';
  for(const text of texts){
   text.dataset.sourceMaxHeight=text.style.height;
   Object.assign(text.style,{position:'relative',transform:'none',height:'auto',maxHeight:text.style.height,flex:'none'});
   const content=text.querySelector('.text-content');content.style.transform='none';
  }
 }
 // Date and duration metadata keep their source right edge after translation.
 for(const text of canvas.querySelectorAll('.text')){
  const name=text.dataset.name;
  if(['13:24','13:02','5:02'].includes(name)||/May 2024|Feb 2024/.test(name)||text.textContent.endsWith('· 회차 024')){
   text.style.textAlign='right';text.dataset.contentAlignment='right-edge';
  }
 }
 // Re-center each short duration label with its icon inside the original 77×28 pill.
 for(const text of canvas.querySelectorAll('.text[data-name="Button"]')){
  if(text.textContent!=='1:44'||!text.dataset.nodeId.endsWith('1871:16108'))continue;
  const pill=text.parentElement,icon=[...pill.children].find(e=>e.querySelector('.vector'));
  if(!icon)continue;
  mountInlineGroup(pill,icon,text,'duration-content',6,'center');
 }
 // Source comments hug the right edge. Localized “출처 2” must do the same.
 for(const group of canvas.querySelectorAll('[data-name="Frame 4662"]')){
  const text=group.querySelector('.text'),icon=[...group.children].find(e=>e.querySelector('.vector'));
  if(text?.textContent.startsWith('출처')&&icon)mountInlineGroup(group,icon,text,'source-content',8,'flex-end');
 }
 if(BRIEFLY.screen==='player'){
  const title=[...canvas.querySelectorAll('.text')].find(e=>e.textContent===BRIEFLY_TOKENS.edition.title);
  if(title){
   const titleFrame=title.parentElement,group=titleFrame.parentElement;
   const image=[...group.children].find(e=>e!==titleFrame&&e.querySelector('.paint'));
   if(image){
    const row=document.createElement('div');row.className='player-heading-content';
    const cover=document.createElement('img');cover.src=BRIEFLY_TOKENS.imagery.editionCover;cover.width=16;cover.height=16;cover.alt='';
    const label=makeAlignedLabel(title);row.append(cover,label);
    image.hidden=true;titleFrame.hidden=true;image.dataset.replacedBy=titleFrame.dataset.replacedBy='player-heading-content';group.append(row);
   }
  }
  // The issue title follows the metadata by the source 4px, even when it fits one line.
  const issue=[...canvas.querySelectorAll('.text')].find(e=>e.dataset.name.startsWith('From Where'));
  if(issue){issue.querySelector('.text-content').style.transform='none';issue.dataset.contentAlignment='top';}
 }
}
function makeAlignedLabel(text){
 const original=text.querySelector('span')||text,css=getComputedStyle(original),label=document.createElement('span');
 label.textContent=text.textContent;
 for(const key of ['fontFamily','fontSize','fontWeight','fontVariationSettings','lineHeight','letterSpacing','color'])label.style[key]=css[key];
 label.style.opacity=getComputedStyle(text).opacity;return label;
}
function mountInlineGroup(parent,icon,text,className,gap,justify){
 const row=document.createElement('div');row.className=className;
 Object.assign(row.style,{position:'absolute',inset:'0',display:'flex',alignItems:'center',justifyContent:justify,gap:gap+'px',pointerEvents:'none'});
 const image=icon.querySelector('img').cloneNode();image.className='aligned-glyph';image.style.width=icon.style.width;image.style.height=icon.style.height;
 row.append(image,makeAlignedLabel(text));icon.hidden=true;text.hidden=true;icon.dataset.replacedBy=text.dataset.replacedBy=className;parent.append(row);
}
function mountThemeControl(){
 const labels=[...canvas.querySelectorAll('.text')].filter(e=>['라이트','다크','시스템'].includes(e.textContent));
 if(labels.length){const group=labels[0].closest('[data-name="Property 1=Default"]');if(group){group.hidden=true;group.dataset.replacedBy='theme-control';}}
 const control=document.createElement('div');control.className='theme-control';control.setAttribute('role','group');control.setAttribute('aria-label','화면 모드');
 const selected=new URLSearchParams(location.search).get('appearance')||BRIEFLY.theme;
 for(const [value,label] of [['light','라이트'],['dark','다크'],['system','시스템']]){
  const button=document.createElement('button');button.type='button';button.className='theme-option';button.textContent=label;button.setAttribute('aria-pressed',String(value===selected));
  button.onclick=()=>{const theme=value==='system'?(matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light'):value;location.href=`app.html?screen=settings&theme=${theme}&logo=${BRIEFLY.logo}&issue=${BRIEFLY.issue}&appearance=${value}`};control.append(button);
 }
 canvas.append(control);
}

// Reuse the actual source pill and icon. Center the intrinsic Korean label + 8px gap,
// instead of moving the English text box by guessed offsets.
function mountSearchField(editable){
 const source=canvas.querySelector('[data-node-id$="1858:2800"]');
 if(!source)return null;
 const icon=source.querySelector('[data-node-id$="1858:2801"]');
 const oldInput=source.querySelector('[data-node-id$="1858:2802"]');
 const iconImage=icon.querySelector('img');
 const rect=source.getBoundingClientRect(),parentRect=canvas.getBoundingClientRect();
 icon.hidden=true;oldInput.hidden=true;icon.dataset.replacedBy=oldInput.dataset.replacedBy='search-control';
 const control=document.createElement(editable?'label':'button');control.className='search-control';
 Object.assign(control.style,{left:(rect.x-parentRect.x)+'px',top:(rect.y-parentRect.y)+'px',width:rect.width+'px',height:rect.height+'px'});
 const image=iconImage.cloneNode();image.className='search-glyph';image.alt='';
 if(editable&&BRIEFLY.theme==='light')image.style.filter='invert(1)';
 control.append(image);
 if(!editable){
  control.type='button';control.setAttribute('aria-label','회차와 이슈 검색');
  const label=document.createElement('span');label.className='search-label';label.textContent='회차·이슈 검색';control.append(label);
  control.onclick=()=>navigate('search');canvas.append(control);return control;
 }
 const measure=document.createElement('span');measure.className='search-label';measure.textContent='회차·이슈 검색';control.append(measure);canvas.append(control);
 const labelWidth=measure.getBoundingClientRect().width;measure.remove();
 const input=document.createElement('input');input.type='search';input.className='search-input';input.placeholder='회차·이슈 검색';input.setAttribute('aria-label','회차·이슈 검색');input.style.width=labelWidth+'px';control.append(input);
 const layout=()=>{const active=document.activeElement===input||input.value.length>0;control.classList.toggle('editing',active);input.style.width=active?'':labelWidth+'px'};
 input.addEventListener('focus',layout);input.addEventListener('blur',layout);input.addEventListener('input',layout);
 return input;
}
