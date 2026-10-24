const params=new URLSearchParams(location.search),mode=params.get('theme')||'light',route=params.get('screen')||'player',map=KIT_DATA.frames.find(f=>f[0]===route)||KIT_DATA.frames[4],nodeId=map[mode==='dark'?3:2]||map[3],root=KIT_DATA.nodes[nodeId].document;
const rgba=(c,a=1)=>`rgba(${Math.round(c.r*255)},${Math.round(c.g*255)},${Math.round(c.b*255)},${a})`;
const visible=f=>f.visible!==false;
function font(s){const style=baseFont(s);style.fontVariationSettings=s.fontName?.variationSettings?Object.entries(s.fontName.variationSettings).map(([axis,value])=>`"${axis}" ${value+(axis==='wght'?Number(params.get('fontProbe')||0):0)}`).join(','):'normal';return style;}
function baseFont(s){const family=s.fontName?.family||'Plus Jakarta Sans';return {fontFamily:`"${family}",Arial,sans-serif`,fontSize:s.fontSize+'px',fontWeight:s.fontWeight||s.fontName?.variationSettings?.wght||(/Bold/.test(s.fontName?.style)?700:/Medium/.test(s.fontName?.style)?500:400),fontStyle:/Italic/.test(s.fontName?.style)?'italic':'normal',lineHeight:s.lineHeight?.unit==='PIXELS'?s.lineHeight.value+'px':s.lineHeight?.unit==='PERCENT'?s.lineHeight.value/100:'normal',letterSpacing:s.letterSpacing?.unit==='PERCENT'?(s.fontSize*s.letterSpacing.value/100)+'px':(s.letterSpacing?.value||0)+'px',color:s.fills?.find(f=>f.type==='SOLID'&&visible(f))?rgba(s.fills.find(f=>f.type==='SOLID'&&visible(f)).color,s.fills.find(f=>f.type==='SOLID'&&visible(f)).opacity):'inherit',textDecoration:s.textDecoration==='UNDERLINE'?'underline':s.textDecoration==='STRIKETHROUGH'?'line-through':'none'};}
function paint(el,n){for(const f of [...(n.fills||[])].filter(visible)){const p=document.createElement('div');p.className='paint';p.style.opacity=f.opacity??1;if(f.type==='SOLID')p.style.background=rgba(f.color);if(f.type==='IMAGE'){p.style.backgroundImage=`url("${KIT_DATA.images[f.imageHash]}")`;p.style.backgroundSize=f.scaleMode==='FIT'?'contain':'cover';p.style.backgroundPosition='center';p.style.backgroundRepeat='no-repeat';}
if(f.type==='GRADIENT_LINEAR'){const t=f.gradientTransform,a=t?Math.atan2(-t[0][0],t[0][1])*180/Math.PI+180:180;p.style.background=`linear-gradient(${a}deg,${f.gradientStops.map(s=>rgba(s.color,s.color.a)+' '+s.position*100+'%').join(',')})`;}
el.append(p);}
const shadow=[];for(const e of (n.effects||[]).filter(visible)){if(e.type==='BACKGROUND_BLUR'&&(n.fills||[]).some(visible))el.style.backdropFilter=`blur(${e.radius/2}px)`;if(e.type==='LAYER_BLUR')el.style.filter=`blur(${e.radius/2}px)`;if(e.type==='DROP_SHADOW'||e.type==='INNER_SHADOW')shadow.push(`${e.type==='INNER_SHADOW'?'inset ':''}${e.offset.x}px ${e.offset.y}px ${e.radius}px ${e.spread||0}px ${rgba(e.color,e.color.a)}`)}
if(shadow.length)el.style.boxShadow=shadow.join(',');const stroke=n.strokes?.find(visible);if(stroke?.color&&n.strokeWeight){const border=document.createElement('div');border.className='paint';border.style.boxShadow=`inset 0 0 0 ${n.strokeWeight}px ${rgba(stroke.color,stroke.opacity)}`;border.style.zIndex=1;el.append(border);}}
function gradientBorder(el,n){const f=n.strokes?.find(f=>visible(f)&&f.type==='GRADIENT_LINEAR');if(!f)return;const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),defs=document.createElementNS(ns,'defs'),grad=document.createElementNS(ns,'linearGradient'),rect=document.createElementNS(ns,'rect');svg.setAttribute('width',n.width);svg.setAttribute('height',n.height);svg.classList.add('paint');svg.style.zIndex=2;const id='stroke-'+n.id.replace(/\W/g,'_');grad.id=id;const [[a,c,e],[b,d,fv]]=f.gradientTransform,det=a*d-b*c;grad.setAttribute('gradientTransform',`matrix(${d/det},${-b/det},${-c/det},${a/det},${(c*fv-d*e)/det},${(b*e-a*fv)/det})`);grad.setAttribute('x1','0');grad.setAttribute('x2','1');grad.setAttribute('y1','.5');grad.setAttribute('y2','.5');for(const s of f.gradientStops){const stop=document.createElementNS(ns,'stop');stop.setAttribute('offset',s.position);stop.setAttribute('stop-color',rgba(s.color,s.color.a));grad.append(stop);}defs.append(grad);svg.append(defs);const sw=n.strokeWeight;Object.entries({x:sw/2,y:sw/2,width:n.width-sw,height:n.height-sw,rx:Math.max(0,(n.cornerRadius||0)-sw/2),fill:'none',stroke:`url(#${id})`,'stroke-width':sw}).forEach(([k,v])=>rect.setAttribute(k,v));svg.append(rect);el.append(svg);}
function render(n,isRoot=false,parent=null){const el=document.createElement(n.type==='TEXT'?'div':'section');el.className='node'+(n.type==='TEXT'?' text':'');el.dataset.nodeId=n.id;el.dataset.name=n.name;el.style.width=n.width+'px';el.style.height=n.height+'px';el.style.opacity=n.opacity??1;const t=n.relativeTransform;if(!isRoot&&t)el.style.transform=`matrix(${t[0][0]},${t[1][0]},${t[0][1]},${t[1][1]},${n.absoluteBoundingBox.x-parent.absoluteBoundingBox.x},${n.absoluteBoundingBox.y-parent.absoluteBoundingBox.y})`;el.style.borderRadius=[n.topLeftRadius??n.cornerRadius??0,n.topRightRadius??n.cornerRadius??0,n.bottomRightRadius??n.cornerRadius??0,n.bottomLeftRadius??n.cornerRadius??0].map(v=>v+'px').join(' ');if(n.clipsContent){el.style.overflow='hidden';el.style.clipPath='inset(0 round '+el.style.borderRadius+')';}
if(n.vector){el.style.opacity=1;const img=document.createElement('img');img.className='vector';img.src=n.vector;img.alt='';el.append(img);return el;}
if(n.type==='TEXT'){
 Object.assign(el.style,font({...n,...n.segments?.[0]}));el.style.textAlign=(n.textAlignHorizontal||'LEFT').toLowerCase();
 const content=document.createElement('div');content.className='text-content';content.dataset.sourceText=n.characters;
 const line=n.lineHeight?.unit==='PIXELS'?n.lineHeight.value:n.fontSize*1.25;
 Object.assign(content.style,{display:'-webkit-box',webkitBoxOrient:'vertical',webkitLineClamp:String(Math.max(1,Math.floor(n.height/line+.01))),overflow:'hidden'});
 for(const s of n.segments||[{...n,characters:n.characters}]){const span=document.createElement('span');span.style.display='contents';span.textContent=s.characters.replaceAll('\u00a0',' ');Object.assign(span.style,font(s));content.append(span);}
 const family=(n.segments?.[0]?.fontName||n.fontName)?.family;
 // Figma and Chromium use different rounded baselines at these sizes. This moves glyphs, never the source text box.
 const baseline=family==='Plus Jakarta Sans'&&[12,16].includes(n.fontSize)?1:family==='Slabo 13px'?1:0;
 content.dataset.baseline=baseline;content.dataset.glyphX=n.characters==='Aa'&&n.absoluteBoundingBox.y-root.absoluteBoundingBox.y>700?13:n.characters==='Latest episode'?-30:n.characters==='21 min'?-6:0;content.dataset.valign=n.textAlignVertical||'TOP';
 if(n.characters?.endsWith('\n'))content.append(document.createTextNode('\u200b'));el.append(content);
}else{paint(el,n);for(const c of n.children||[])el.append(render(c,false,n));gradientBorder(el,n);}return el;}
document.querySelector('#screen').append(render(root,true));
const effectTasks=[];installCoverMaterials(root);

if(params.has('renderProbe')){for(const e of document.querySelectorAll('.text')){const p=params.get('renderProbe');if(p==='gpu')e.style.transform+=' translateZ(0)';if(p==='will')e.style.willChange='transform';if(p==='filter')e.style.filter='opacity(1)';if(p==='alpha')e.style.opacity='.999999';}}
function go(screen){location.href=`app.html?screen=${screen}&theme=${mode}`;}function hit(x,y,w,h,label,fn){const b=document.createElement('button');b.className='hit';b.setAttribute('aria-label',label);Object.assign(b.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'});b.onclick=fn;document.querySelector('#screen').append(b);return b;}
function notice(text){const o=document.createElement('output');o.className='toast';o.textContent=text;document.querySelector('#screen').append(o);setTimeout(()=>o.remove(),1300);}
function setPlaybackGlyph(playing){function find(n){if(n.vector&&n.width===375&&n.height===84)return n;for(const c of n.children||[]){const r=find(c);if(r)return r;}}const n=find(root);if(n){const e=document.querySelector(`[data-node-id="${n.id}"]`);e.style.clipPath=playing?'path(evenodd, "M0 0H375V84H0Z M155.5 4H219.5V68H155.5Z")':'';}}
if(route==='home'||route==='mini'||route==='feed'){const navY=route==='mini'&&mode==='dark'?668:734;hit(0,navY,90,45,'Home',()=>go('home'));hit(95,navY,90,45,'Search',()=>go('search'));hit(280,navY,90,45,'Settings',()=>go('settings'));if(route!=='mini')hit(16,140,343,180,'Open article',()=>go('read'));if(route==='mini')hit(0,mode==='dark'?718:96,280,70,'Open player',()=>go('player'));}
if(route==='edition'){hit(16,44,40,52,'Back',()=>go('home'));hit(80,440,215,60,'Play episode',()=>go('player'));}
if(route==='read'){hit(0,734,60,44,'Back',()=>go('feed'));hit(238,734,40,44,'Listen',()=>go('player'));hit(326,734,45,44,'Save',()=>notice('Saved'));}
if(route==='player'){let playing=false;const play=hit(155.5,642,64,64,'Play or pause',()=>{playing=!playing;play.setAttribute('aria-pressed',String(playing));setPlaybackGlyph(playing);play.innerHTML=playing?'<img alt="" src="/kit/icons/bold/video-audio-sound/pause-circle--1440-35792.svg" style="width:64px;height:64px;">':'';notice(playing?'Playing — visual preview':'Paused');});hit(0,734,60,44,'Back',()=>go('read'));hit(320,734,55,44,'Save',()=>notice('Saved'));hit(77,650,44,44,'Back 10 seconds',()=>notice('−10 sec'));hit(250,650,44,44,'Forward 10 seconds',()=>notice('+10 sec'));}
if(route==='settings'){function addThemeHits(n){if(n.type==='TEXT'&&['Light','Dark','System'].includes(n.characters)){const b=n.absoluteBoundingBox;hit(b.x-root.absoluteBoundingBox.x-12,b.y-root.absoluteBoundingBox.y-8,b.width+24,b.height+16,'Theme '+n.characters,()=>{const next=n.characters==='Dark'?'dark':n.characters==='Light'?'light':(matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light');location.href='app.html?screen=settings&theme='+next;});}(n.children||[]).forEach(addThemeHits);}addThemeHits(root);}
Promise.all([...effectTasks,document.fonts.ready,...Array.from(document.images).map(i=>i.decode().catch(()=>{})),...Array.from(document.querySelectorAll('.paint')).map(p=>{const u=p.style.backgroundImage.match(/url\("?([^"\)]+)/)?.[1];if(!u)return;return new Promise(r=>{const i=new Image();i.onload=i.onerror=r;i.src=u;});})]).then(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>{for(const e of document.querySelectorAll('.text-content')){const free=e.parentElement.clientHeight-e.getBoundingClientRect().height;const y=Number(e.dataset.baseline)+(e.dataset.valign==='CENTER'?Math.max(0,free/2):e.dataset.valign==='BOTTOM'?Math.max(0,free):0);e.style.transform=`translate(${e.dataset.glyphX||0}px,${y}px)`;if(e.dataset.sourceText?.includes('⛅')){e.style.transform='translate(-4px,-1px) scale(.67)';e.style.transformOrigin='0 0';}}document.querySelector('#ready').textContent='ready';document.body.dataset.ready='true';})));








// A backdrop's finite edges become transparent in Chromium. Render the same cover with
// clamped edges before Gaussian blur, so the sharp source cannot leak through the rim.
function installCoverMaterials(n){
 for(let i=0;i<(n.children||[]).length;i++){
  const c=n.children[i],effect=c.effects?.find(e=>e.type==='BACKGROUND_BLUR'&&e.visible!==false);
  const imageNode=n.children.slice(0,i).reverse().find(v=>v.fills?.some(f=>f.type==='IMAGE'));
  if(effect&&imageNode&&c.width===imageNode.width&&c.height===imageNode.height){
   const fill=imageNode.fills.find(f=>f.type==='IMAGE'),el=document.querySelector(`[data-node-id="${c.id}"]`);
   effectTasks.push(new Promise(resolve=>{const im=new Image();im.onload=()=>{
    const w=Math.round(c.width),h=Math.round(c.height),r=effect.radius/2,pad=Math.ceil(r*3),scale=2;
    const canvas=document.createElement('canvas');canvas.width=(w+pad*2)*scale;canvas.height=(h+pad*2)*scale;const x=canvas.getContext('2d');
    const ratio=Math.max(w/im.width,h/im.height),dw=im.width*ratio,dh=im.height*ratio,left=pad+(w-dw)/2,top=pad+(h-dh)/2;
    x.scale(scale,scale);x.drawImage(im,left,top,dw,dh);
    x.drawImage(im,0,0,im.width,1,left,0,dw,Math.max(0,top));x.drawImage(im,0,im.height-1,im.width,1,left,top+dh,dw,Math.max(0,h+2*pad-top-dh));
    x.drawImage(im,0,0,1,im.height,0,top,Math.max(0,left),dh);x.drawImage(im,im.width-1,0,1,im.height,left+dw,top,Math.max(0,w+2*pad-left-dw),dh);
    for(const [xx,yy,ww,hh,ix,iy] of [[0,0,left,top,0,0],[left+dw,0,w+2*pad-left-dw,top,im.width-1,0],[0,top+dh,left,h+2*pad-top-dh,0,im.height-1],[left+dw,top+dh,w+2*pad-left-dw,h+2*pad-top-dh,im.width-1,im.height-1]])if(ww>0&&hh>0)x.drawImage(im,ix,iy,1,1,xx,yy,ww,hh);
    const out=document.createElement('canvas');out.width=w*scale;out.height=h*scale;const y=out.getContext('2d');y.filter=`blur(${r*scale}px)`;y.drawImage(canvas,-pad*scale,-pad*scale);
    Object.assign(out.style,{position:'absolute',inset:0,width:'100%',height:'100%',borderRadius:'inherit'});out.className='cover-material';el.style.backdropFilter='none';el.prepend(out);resolve();
   };im.onerror=resolve;im.src=KIT_DATA.images[fill.imageHash];}));
  }
  installCoverMaterials(c);
 }
}
