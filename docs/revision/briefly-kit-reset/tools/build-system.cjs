// Local, deterministic build. No service credentials or application data.
const fs=require('fs'),path=require('path');
const root=path.resolve(__dirname,'..'), kit=path.resolve(root,'../../design/assets/news-podcast-ui-kit');
const manifest=JSON.parse(fs.readFileSync(path.join(kit,'manifest.json')));
const vars=JSON.parse(fs.readFileSync(path.join(kit,'metadata/variables.json'))).variables;
const cssName=n=>n.replaceAll('.','-');
const colors={};
function color(name,light,dark,origin,source,reason){colors[name]={light,dark,origin,source,reason};}
color('background','#F5F5F5','#171717','kit','VariableID:1937:2834','Neutral/Background/Fill/200 그대로');
color('surface','#FFFFFF','#262626','adapted','VariableID:1937:2833; VariableID:1940:15','밝은 표면 100, 어두운 표면 300으로 높이 차이');
color('surface.subtle','#F5F5F5','#171717','kit','VariableID:1937:2834','입력과 읽기 보조 영역');
color('text.primary','#000000','#FFFFFF','kit','VariableID:2027:3163','본문·제목');
color('text.secondary','#595959','#BFBFBF','kit','VariableID:2027:3166','작은 보조 정보도 명도 대비 유지');
color('text.tertiary','#595959','#BFBFBF','adapted','VariableID:2027:3167 → 2027:3166','키트의 #8C8C8C를 작은 본문에 쓰지 않음');
color('border','#D9D9D9','#434343','adapted','VariableID:1832:1151; VariableID:1832:1155','비상호작용 구획선');
color('border.control','#767676','#8C8C8C','new','Briefly 2026-10-24','입력·컨트롤 경계 대비 3:1 목표');
color('action.primary','#000000','#FFFFFF','kit','VariableID:2023:3214','브랜드색과 주요 행동 분리');
color('action.onPrimary','#FFFFFF','#000000','adapted','VariableID:1832:1149; VariableID:1832:1157','단색 행동 반전');
color('action.hover','#262626','#D9D9D9','adapted','VariableID:1832:1156; VariableID:1832:1151','누름/호버 대비 유지');
color('focus','#000000','#FFFFFF','adapted','VariableID:2027:3163','중립색 포커스, 표면과 3px 간격');
color('selection','#D9D9D9','#434343','adapted','VariableID:1832:1151; VariableID:1832:1155','현재 이슈·선택된 구간의 회색 면');
color('selection.text','#000000','#FFFFFF','kit','VariableID:2027:3163','선택 배경 위 본문');
color('player.background','#F5F5F5','#171717','adapted','VariableID:1937:2834','실제 커버 색이 없는 샘플의 중립 플레이어; 브랜드색을 가정하지 않음');
color('player.foreground','#000000','#FFFFFF','kit','VariableID:2027:3163','현재 구간 정보와 조작');
color('player.track','#8C8C8C','#8C8C8C','kit','VariableID:1832:1153','트랙 경계');
color('player.progress','#000000','#FFFFFF','kit','VariableID:2027:3163','재생 위치');
color('player.button','#000000','#FFFFFF','kit','VariableID:2023:3214','전체 재생 버튼');
color('player.onButton','#FFFFFF','#000000','adapted','VariableID:1832:1149; VariableID:1832:1157','재생 아이콘');
color('status.success','#000000','#FFFFFF','adapted','VariableID:2027:3163','체크와 저장됨 문구로 구분');
color('status.warning','#595959','#BFBFBF','adapted','VariableID:2027:3166','오디오 준비 중 문구로 구분');
color('status.error','#000000','#FFFFFF','adapted','VariableID:2027:3163','오류 문구·재시도 행동으로 구분');
color('status.disabled','#595959','#BFBFBF','adapted','VariableID:2027:3166','비활성도 읽을 수 있게, disabled 속성과 병기');
color('chrome','#000000','#000000','kit','VariableID:1832:1157','키트의 검정 하단 바 유지');
color('chrome.text','#FFFFFF','#FFFFFF','kit','VariableID:1832:1149','하단 바 활성');
color('chrome.muted','#BFBFBF','#BFBFBF','kit','VariableID:1832:1152','하단 바 비활성');
for(const [name,light,dark,source,reason] of [
 ['cover.background','#FFFFFF','#262626','1937:2833; 1940:15','이미지 없는 샘플의 중립 커버'],['cover.foreground','#000000','#FFFFFF','2027:3163','커버 본문'],['cover.strong','#000000','#000000','1832:1157','커버 하단·첫 구간'],['cover.onStrong','#FFFFFF','#FFFFFF','1832:1149','커버 하단 본문'],['cover.segment2','#595959','#595959','1832:1154','두 번째 구간'],['cover.segment3','#8C8C8C','#8C8C8C','1832:1153','세 번째 구간'],['content.thumbnail','#D9D9D9','#434343','1832:1151; 1832:1155','이슈 썸네일 회색 면'],['content.onThumbnail','#000000','#FFFFFF','2027:3163','이슈 번호']
])color(name,light,dark,'adapted','VariableID:'+source,reason);
const tokens={status:'monochrome draft; no approved logo',version:'0.2',date:'2026-10-24',colors,
 spacing:[4,8,12,16,20,24,32,40,48,64].map(value=>({value,unit:'px',origin:'kit',source:vars.find(v=>v.name==='units/4 point/unit-'+value*10)?.id})),
 radius:{control:{value:12,origin:'adapted',source:'visual: Search Field / Button'},card:{value:16,origin:'adapted',source:'visual: 8201:25542'},cover:{value:20,origin:'new'},shell:{value:32,origin:'adapted',source:'visual: 1346:15590'},pill:{value:888,origin:'kit',source:'VariableID:1960:12700'}},
 typography:{family:{korean:'Pretendard Variable',latin:'Pretendard Variable',origin:'new',reason:'키트 Plus Jakarta Sans에는 한글이 없어 혼합 문장 흐름을 하나의 가족으로 통일'},roles:{screen:{size:28,line:36,weight:700,origin:'new'},issue:{size:24,line:34,weight:700,origin:'adapted',source:'Font Style/Title/24px/Medium; line 32→34'},row:{size:17,line:25,weight:650,origin:'new'},reading:{size:18,line:31,weight:420,origin:'adapted',source:'Font Style/Body/18px/Medium; line 28→31'},body:{size:16,line:24,weight:450,origin:'kit-size / new-font',source:'Font Style/Body/16px/Medium'},meta:{size:13,line:20,weight:500,origin:'new'},button:{size:15,line:22,weight:650,origin:'new'}}},
 layout:{referenceWidth:375,draftWidth:390,minWidth:320,gutter:20,smallGutter:16,readingMax:640,touchMin:44,buttonHeight:48,miniPlayerMin:72},motion:{duration:160,reducedMotion:'none',origin:'new'}};
fs.writeFileSync(path.join(root,'tokens.json'),JSON.stringify(tokens,null,2)+'\n');
let css='/* Generated by tools/build-system.cjs. Edit generator, then rebuild. */\n';
for(const mode of ['light','dark'])css+=(mode==='light'?':root, [data-theme="light"]':'[data-theme="dark"]')+'{\n'+Object.entries(colors).map(([n,c])=>`  --${cssName(n)}:${c[mode]};`).join('\n')+'\n}\n';
css+=':root{'+tokens.spacing.map(x=>`--space-${x.value}:${x.value}px`).join(';')+';'+Object.entries(tokens.radius).map(([k,v])=>`--radius-${k}:${v.value}px`).join(';')+';}\n';
fs.writeFileSync(path.join(root,'tokens.css'),css);
const names={home:'Home Smile',search:'Magnifer',settings:'Settings Minimalistic',back:'Alt Arrow Left',down:'Alt Arrow Down',play:'Play',pause:'Pause',bookmark:'Bookmark',headphones:'Headphones Round',document:'Document Text',close:'Close',check:'Check Circle',rewind:'Rewind 10 Seconds Back',forward:'Rewind 10 Seconds Forward',list:'Playlist Minimalistic 2'};
const icons={},iconSources={};
for(const [key,name] of Object.entries(names)){
 const a=manifest.assets.find(x=>x.category==='icons'&&x.style==='Linear'&&x.name===name); if(!a)throw Error(name);
 icons[key]=fs.readFileSync(path.join(kit,a.file),'utf8').replace(/<\?xml[^>]*>/g,'').replace(/(stroke|fill)="(?:#[A-Fa-f0-9]+|white|black)"/g,'$1="currentColor"').replace('<svg ','<svg aria-hidden="true" ');
 iconSources[key]={id:a.id,file:a.file,modification:'solid stroke/fill → currentColor; geometry unchanged'};
}
const selected=[['home','홈','8201:25542','8201:26057'],['feed','피드','8203:6419','8201:27041'],['read','기사 읽기','8201:27868','8201:25514'],['detail','팟캐스트 상세','8201:29335','8201:29605'],['player','전체 플레이어','8201:28985','8201:28848'],['mini','미니 플레이어','8201:28587','8201:28928'],['search','검색',null,'8201:27736'],['settings','설정','8201:29925','8201:29502']].map(([key,title,light,dark])=>({key,title,light:manifest.assets.find(a=>a.id===light)?.file||null,dark:manifest.assets.find(a=>a.id===dark)?.file||null,lightId:light,darkId:dark}));
fs.writeFileSync(path.join(root,'system-data.js'),'window.BRIEFLY_SYSTEM='+JSON.stringify({tokens,icons,iconSources,selected})+';\n');
fs.writeFileSync(path.join(root,'icon-provenance.json'),JSON.stringify(iconSources,null,2)+'\n');
console.log('Built semantic tokens, CSS, icon provenance and reference gallery.');
