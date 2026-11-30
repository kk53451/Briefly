const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '../..');
const data = JSON.parse(fs.readFileSync(path.join(root, 'docs/design/mimikyu/figma-data.json'), 'utf8'));
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'docs/design/assets/news-podcast-ui-kit/manifest.json'), 'utf8'));
const doc = data.nodes[process.argv[2]]?.document;
if (!doc) throw new Error('Pass a Figma frame ID');
function walk(node) {
  if (node.visible === false) return;
  for (const fill of node.fills || []) if (fill.type === 'IMAGE') {
    const source = manifest.assets.find(a => a.sourceImageHash === fill.imageHash);
    console.log(JSON.stringify({id:node.id,name:node.name,imageHash:fill.imageHash,file:source?.file,box:node.absoluteBoundingBox}));
  }
  for (const child of node.children || []) walk(child);
}
walk(doc);
