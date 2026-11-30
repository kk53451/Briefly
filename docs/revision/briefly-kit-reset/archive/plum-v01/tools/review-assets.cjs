// Contact sheets preserve original pixels; no kit assets are changed.
const fs = require('fs'), path = require('path');
const sharp = require(process.env.BRIEFLY_NODE_MODULES ? path.join(process.env.BRIEFLY_NODE_MODULES,'sharp') : 'sharp');
const root = path.resolve(__dirname, '..'), kit = path.resolve(root, '../../design/assets/news-podcast-ui-kit');
const manifest = JSON.parse(fs.readFileSync(path.join(kit,'manifest.json')));
const out = path.join(root,'review'); fs.mkdirSync(out,{recursive:true});
async function sheet(items, name, w=250, h=570, cols=5) {
  const parts=[];
  for (let i=0;i<items.length;i++) {
    const a=items[i], x=(i%cols)*w, y=Math.floor(i/cols)*h;
    const input=await sharp(path.join(kit,a.file)).resize(w-16,h-42,{fit:'inside'}).png().toBuffer();
    parts.push({input,left:x+8,top:y+30});
    const label=a.id+' '+(a.group||'');
    parts.push({input:Buffer.from(`<svg width="${w}" height="26"><text x="8" y="20" font-family="Arial" font-size="14" fill="#111">${label}</text></svg>`),left:x,top:y});
  }
  await sharp({create:{width:w*cols,height:h*Math.ceil(items.length/cols),channels:3,background:'#dddddd'}}).composite(parts).png().toFile(path.join(out,name+'.png'));
}
(async()=>{
 const screens=manifest.assets.filter(a=>a.category==='screens');
 for(const mode of ['light','dark']){
   const list=screens.filter(a=>a.file.includes('/'+mode+'/'));
   for(let i=0;i<list.length;i+=10) await sheet(list.slice(i,i+10),`${mode}-${i/10+1}`);
 }
 const comps=manifest.assets.filter(a=>a.category==='components');
 const ids=['1346:15590','1543:13603','1346:15261','1346:14856','1346:14871','1908:2535','1871:13911','1616:6146','2129:8527','1535:5433'];
 await sheet(ids.map(id=>comps.find(a=>a.id===id)).filter(Boolean),'components',380,250,2);
 fs.writeFileSync(path.join(out,'component-index.json'),JSON.stringify(comps.map(({id,name,file,width,height,group})=>({id,name,file,width,height,group})),null,2));
 console.log('Created 5 screen contact sheets; component index', comps.length);
})();
