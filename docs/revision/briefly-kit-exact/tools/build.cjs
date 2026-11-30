const fs=require('fs'),path=require('path');
const root=path.resolve(__dirname,'..'),kit=path.resolve(root,'../../design/assets/news-podcast-ui-kit');
const raw=JSON.parse(fs.readFileSync(path.join(root,'designs/figma-data.json'))),manifest=JSON.parse(fs.readFileSync(path.join(kit,'manifest.json')));
const images={};manifest.assets.filter(a=>a.sourceImageHash).forEach(a=>{images[a.sourceImageHash]='/kit/'+a.file});
const frames=[['home','홈','8201:25542','8201:26057'],['feed','피드','8203:6419','8201:27041'],['read','기사','8201:27868','8201:25514'],['edition','팟캐스트 상세','8201:29335','8201:29605'],['player','전체 플레이어','8201:28985','8201:28848'],['mini','미니 플레이어','8201:28587','8201:28928'],['search','검색',null,'8201:27736'],['settings','설정','8201:29925','8201:29502']];
fs.mkdirSync(path.join(root,'assets/vectors'),{recursive:true});
function prune(n){if(n.svg){const file='assets/vectors/'+n.id.replace(/[^a-z0-9]/gi,'_')+'.svg';fs.writeFileSync(path.join(root,file),n.svg);n.vector=file;delete n.svg;}if(n.children)n.children.forEach(prune);}
Object.values(raw.nodes).forEach(o=>prune(o.document));
fs.writeFileSync(path.join(root,'data.js'),'window.KIT_DATA='+JSON.stringify({nodes:raw.nodes,images,frames})+';');
console.log('Built '+frames.length+' screen pairs from immutable Figma data.');
