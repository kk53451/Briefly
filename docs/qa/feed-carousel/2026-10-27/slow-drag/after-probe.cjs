const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("D:/Github/Briefly/client/node_modules/playwright");

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 375, height: 812 }, hasTouch: true, colorScheme: "dark", reducedMotion: "no-preference" });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  const results = [];
  for (const input of ["mouse", "touch"]) for (const direction of ["next", "previous"]) for (const distance of [8, 16, 40]) {
    await page.goto("http://127.0.0.1:8780/feed");
    await page.getByTestId("feed-card-title").filter({ hasText: "비트코인" }).waitFor();
    if (direction === "previous") {
      await page.getByRole("button", { name: "다음 카드", exact: true }).click();
      await page.getByTestId("feed-card-title").filter({ hasText: "영국" }).waitFor();
    }
    await page.getByTestId("feed-card").waitFor({ state: "visible" });
    await page.waitForTimeout(100);
    const before = await page.getByTestId("feed-card").boundingBox();
    const x = before.x + before.width / 2, y = before.y + 45;
    if (input === "mouse") { await page.mouse.move(x, y); await page.mouse.down(); }
    else await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    for (let step = 1; step <= 6; step++) {
      await page.waitForTimeout(200);
      const nextX = x + (direction === "next" ? -1 : 1) * distance * step / 6;
      if (input === "mouse") await page.mouse.move(nextX, y);
      else await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: nextX, y }] });
    }
    await page.waitForTimeout(50);
    const held = await page.evaluate(() => {
      const current = document.querySelector('[data-testid="feed-card"]');
      const previous = document.querySelector('[data-testid="feed-card-bitcoin"]');
      const style = getComputedStyle(current), matrix = new DOMMatrixReadOnly(style.transform);
      const p = previous?.getBoundingClientRect();
      return { x: matrix.e, angle: Math.atan2(matrix.b, matrix.a) * 180 / Math.PI, scale: Math.hypot(matrix.a, matrix.b), previousRight: p?.right ?? null, previousOpacity: previous ? Number(getComputedStyle(previous).opacity) : 0, previousVisibleWidth: p ? Math.max(0, Math.min(innerWidth, p.right) - Math.max(0, p.left)) : 0 };
    });
    if (input === "mouse" && direction === "previous") await page.screenshot({ path: path.join(__dirname, `after-previous-${distance}px.png`) });
    if (input === "mouse") await page.mouse.up();
    else await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await page.waitForTimeout(300);
    results.push({ input, direction, distance, durationMs: 1200, before, held, releasedTitle: await page.getByTestId("feed-card-title").textContent() });
    fs.writeFileSync(path.join(__dirname, "after-measurements.json"), JSON.stringify({ measuredAt: new Date().toISOString(), viewport: { width: 375, height: 812 }, results }, null, 2));
    console.log(JSON.stringify(results.at(-1)));
  }
  await browser.close();
})().catch(error => { console.error(error); process.exit(1); });
