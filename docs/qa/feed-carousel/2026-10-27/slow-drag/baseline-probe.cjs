const path = require("node:path");
const fs = require("node:fs");
const { chromium } = require("D:/Github/Briefly/client/node_modules/playwright");
const output = __dirname;

async function snapshot(page) {
  return page.evaluate(() => {
    const card = document.querySelector('[data-testid="feed-card"]');
    const previous = document.querySelector('[data-testid="feed-card-bitcoin"]');
    const measure = element => {
      if (!element) return null;
      const style = getComputedStyle(element);
      const matrix = new DOMMatrixReadOnly(style.transform);
      const rect = element.getBoundingClientRect();
      return { x: matrix.e, angle: Math.atan2(matrix.b, matrix.a) * 180 / Math.PI, scale: Math.hypot(matrix.a, matrix.b), opacity: Number(style.opacity), left: rect.left, right: rect.right, width: rect.width, height: rect.height };
    };
    const active = measure(card), returning = measure(previous);
    return { url: location.pathname, title: document.querySelector('[data-testid="feed-card-title"]')?.textContent || null, active, returning,
      returningVisibleWidth: returning?.opacity ? Math.max(0, Math.min(innerWidth, returning.right) - Math.max(0, returning.left)) : 0,
      returningOverlapWidth: returning?.opacity && active ? Math.max(0, Math.min(active.right, returning.right) - Math.max(active.left, returning.left)) : 0 };
  });
}

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 375, height: 812 }, hasTouch: true, colorScheme: "dark", reducedMotion: "no-preference" });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  const cases = [];
  for (const input of ["mouse", "touch"]) for (const direction of ["next", "previous"]) for (const distance of [8, 16, 24, 40, 60, 120]) cases.push({ input, direction, distance, origin: "title", duration: 1200 });
  for (const input of ["mouse", "touch"]) for (const direction of ["next", "previous"]) for (const origin of ["image", "body", "read"]) cases.push({ input, direction, distance: 60, origin, duration: 2000 });
  const results = [];
  for (const item of cases) {
    await page.goto("http://127.0.0.1:8780/feed");
    await page.getByTestId("feed-card-title").filter({ hasText: "비트코인" }).waitFor();
    if (item.direction === "previous") {
      await page.getByRole("button", { name: "다음 카드", exact: true }).click();
      await page.getByTestId("feed-card-title").filter({ hasText: "영국" }).waitFor();
    }
    await page.getByTestId("feed-card").waitFor({ state: "visible" });
    await page.waitForTimeout(200);
    const card = await page.getByTestId("feed-card").boundingBox();
    const read = await page.getByRole("button", { name: "이 카드의 기사 읽기" }).boundingBox();
    const x = card.x + card.width * 0.5;
    const y = item.origin === "title" ? card.y + 45 : item.origin === "image" ? card.y + 145 : item.origin === "body" ? read.y - 24 : read.y + read.height / 2;
    const direction = item.direction === "next" ? -1 : 1;
    const samples = [];
    if (item.input === "mouse") { await page.mouse.move(x, y); await page.mouse.down(); }
    else await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    for (let step = 1; step <= 6; step++) {
      await page.waitForTimeout(item.duration / 6);
      const dx = direction * item.distance * step / 6;
      if (item.input === "mouse") await page.mouse.move(x + dx, y);
      else await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x + dx, y }] });
      samples.push({ distance: dx, ...(await snapshot(page)) });
    }
    if (item.input === "mouse" && item.direction === "previous" && item.origin === "title") await page.screenshot({ path: path.join(output, `baseline-previous-${item.distance}px.png`) });
    if (item.input === "mouse") await page.mouse.up();
    else await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await page.waitForTimeout(400);
    results.push({ ...item, samples, released: await snapshot(page) });
    fs.writeFileSync(path.join(output, "baseline.json"), JSON.stringify({ capturedAt: new Date().toISOString(), viewport: { width: 375, height: 812 }, results }, null, 2));
    console.log(JSON.stringify({ case: results.length, ...item, heldX: samples.at(-1).active?.x, visible: samples.at(-1).returningVisibleWidth, overlap: samples.at(-1).returningOverlapWidth, release: results.at(-1).released.title?.slice(0, 15), url: results.at(-1).released.url }));
  }
  await browser.close();
})().catch(error => { console.error(error); process.exit(1); });
