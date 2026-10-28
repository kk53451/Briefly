const fs = require('node:fs');
const path = require('node:path');
const file = path.resolve(__dirname, '../../docs/design/mimikyu/figma-data.json');
const data = JSON.parse(fs.readFileSync(file, 'utf8'));
const id = process.argv[2];
const root = data.nodes[id]?.document;
if (!root) throw new Error('Pass a saved Figma node ID');
const maxDepth = Number(process.argv[3] || 2);
function walk(node, depth) {
  if (node.visible === false) return;
  const b = node.absoluteBoundingBox;
  const base = root.absoluteBoundingBox;
  const fills = node.fills?.filter(p => p.visible !== false).map(p => p.type === 'SOLID' ? '#' + [p.color.r,p.color.g,p.color.b].map(v => Math.round(v*255).toString(16).padStart(2,'0')).join('') : p.type === 'IMAGE' ? p.imageHash : p.type);
  if (depth <= maxDepth) console.log(JSON.stringify({depth,id:node.id,name:node.name,type:node.type,box:b&&[b.x-base.x,b.y-base.y,b.width,b.height],fills,radius:node.cornerRadius,rotation:node.rotation,text:node.characters,style:node.style,layout:node.layoutMode,padding:[node.paddingTop,node.paddingRight,node.paddingBottom,node.paddingLeft],gap:node.itemSpacing}));
  for (const child of node.children || []) walk(child, depth+1);
}
walk(root,0);
