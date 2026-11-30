// Generate runtime copies; retain the source PNGs and saved Figma references.
/* global __dirname */
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const sharp = require("sharp");

const root = path.resolve(__dirname, "..");
const reportDir = path.resolve(root, "../docs/qa/navigation-latency/2026-10-27");
const sourceFiles = fs.readdirSync(path.join(root, "src"), { recursive: true })
  .filter(file => /\.[jt]sx?$/.test(file)).map(file => path.join(root, "src", file));

async function main() {
  const references = new Map();
  for (const file of sourceFiles) {
    for (const match of fs.readFileSync(file, "utf8").matchAll(/require\(["']([^"']+\.(?:png|webp))["']\)/g)) {
      // Re-running always starts from the original, never a compressed copy.
      const source = path.resolve(path.dirname(file), match[1].replace(/\.webp$/, ".png"));
      if (!source.startsWith(path.join(root, "assets") + path.sep) || !fs.existsSync(source)) continue;
      if (fs.statSync(source).size < 80 * 1024) continue;
      const uses = references.get(source) || [];
      uses.push({ file, reference: match[1] });
      references.set(source, uses);
    }
  }
  const assets = [];
  for (const [source, uses] of references) {
    const relative = path.relative(root, source).replaceAll("\\", "/");
    const original = fs.readFileSync(source);
    const metadata = await sharp(original).metadata();
    const avatar = /(?:profile|memoji-shushing)\.png$/.test(relative);
    const podcast = relative.includes("/podcasts/");
    // 1200px width covers the 1080px Note display without shrinking portrait
    // photos to thumbnail width. Podcast covers reach 180dp; avatars 64dp.
    const bounds = avatar ? { width: 288, height: 288 }
      : podcast ? { width: 900, height: 900 } : { width: 1200, height: 1800 };
    const output = source.replace(/\.png$/, ".webp");
    const result = await sharp(original)
      .resize({ ...bounds, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 88, alphaQuality: 100, effort: 6, lossless: metadata.hasAlpha })
      .toBuffer({ resolveWithObject: true });
    if (result.data.length >= original.length) continue;
    fs.writeFileSync(output, result.data);
    for (const use of uses) {
      const content = fs.readFileSync(use.file, "utf8");
      fs.writeFileSync(use.file, content.replaceAll(use.reference, use.reference.replace(/\.png$/, ".webp")));
    }
    assets.push({ source: relative, runtime: relative.replace(/\.png$/, ".webp"),
      originalBytes: original.length, runtimeBytes: result.data.length,
      originalWidth: metadata.width, originalHeight: metadata.height,
      runtimeWidth: result.info.width, runtimeHeight: result.info.height,
      alpha: metadata.hasAlpha, sourceSha256: crypto.createHash("sha256").update(original).digest("hex"),
      uses: uses.map(use => path.relative(root, use.file).replaceAll("\\", "/")) });
  }
  const sum = key => assets.reduce((total, asset) => total + asset[key], 0);
  const report = { format: "WebP", quality: 88, alpha: "lossless for transparent sources",
    originalBytes: sum("originalBytes"), runtimeBytes: sum("runtimeBytes"),
    originalPixels: assets.reduce((sum, a) => sum + a.originalWidth * a.originalHeight, 0),
    runtimePixels: assets.reduce((sum, a) => sum + a.runtimeWidth * a.runtimeHeight, 0), assets };
  fs.mkdirSync(reportDir, { recursive: true });
  fs.writeFileSync(path.join(reportDir, "asset-optimization.json"), JSON.stringify(report, null, 2) + "\n");
  console.log(JSON.stringify({ assets: assets.length, originalBytes: report.originalBytes,
    runtimeBytes: report.runtimeBytes, originalPixels: report.originalPixels, runtimePixels: report.runtimePixels }));
}

main().catch(error => { console.error(error); process.exitCode = 1; });
