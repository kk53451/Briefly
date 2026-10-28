const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("D:/Github/Briefly/client/node_modules/playwright");
const label = process.argv[2] || "baseline";
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ colorScheme: "dark", reducedMotion: "reduce" });
  const results = [];
  for (const size of [{width:375,height:812},{width:375,height:764},{width:375,height:716},{width:375,height:640},{width:414,height:896},{width:414,height:848}]) {
    await page.setViewportSize(size);
    await page.goto("http://127.0.0.1:8780/feed");
    await page.getByTestId("feed-card").waitFor({state:"visible"});
    await page.waitForTimeout(150);
    const geometry = await page.evaluate(() => {
      const card = document.querySelector('[data-testid="feed-card"]');
      const image = card.querySelector('img');
      const rect = element => { const r=element.getBoundingClientRect(); return {x:r.x,y:r.y,width:r.width,height:r.height,bottom:r.bottom}; };
      return {card:rect(card),image:rect(image),controls:rect(document.querySelector('[data-testid="feed-card-controls"]')),nav:rect(document.querySelector('[role="navigation"][aria-label="주요 메뉴"]'))};
    });
    results.push({viewport:size,...geometry});
    await page.screenshot({path:path.join(__dirname,`${label}-${size.width}x${size.height}.png`)});
  }
  fs.writeFileSync(path.join(__dirname,`${label}.json`),JSON.stringify({measuredAt:new Date().toISOString(),note:"Browser viewport reduction simulates less available layout height; these are not native OS inset measurements.",results},null,2));
  console.log(JSON.stringify(results));
  await browser.close();
})().catch(error=>{console.error(error);process.exit(1)});
