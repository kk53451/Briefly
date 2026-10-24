// Raster export of the outlined SVG; no font substitution or independent artwork.
const path=require('path');
const sharp=require('C:/Users/PC/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/sharp');
const root=path.resolve(__dirname,'..');
sharp(path.join(root,'covers/edition-024/cover.svg')).png().toFile(path.join(root,'covers/edition-024/cover.png'))
 .then(()=>console.log('Exported edition 024 PNG (1024×1024)')).catch(e=>{console.error(e);process.exitCode=1});
