import { expect, test, type Page } from "@playwright/test";

test.use({ colorScheme: "dark", reducedMotion: "no-preference" });

async function positions(page: Page) {
  return page.evaluate(() => ["top", "bottom"].map(row => {
    const element = document.querySelector(`[data-testid="welcome-logos-${row}"]`)!;
    return new DOMMatrixReadOnly(getComputedStyle(element).transform).m41;
  }));
}

async function sampleMotion(page: Page, duration: number) {
  return page.evaluate(async duration => {
    const start = performance.now();
    const samples: { time: number; x: number[] }[] = [];
    while (performance.now() - start < duration) {
      await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
      samples.push({ time: performance.now(), x: ["top", "bottom"].map(row => {
        const element = document.querySelector(`[data-testid="welcome-logos-${row}"]`)!;
        return new DOMMatrixReadOnly(getComputedStyle(element).transform).m41;
      }) });
    }
    return samples;
  }, duration);
}

test("logos move slowly in opposite directions and leave text and controls stationary", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto("/welcome");
  await expect.poll(() => page.locator('[data-testid="welcome-logos-top"] img').evaluateAll(images =>
    images.every(image => (image as HTMLImageElement).complete && (image as HTMLImageElement).naturalWidth > 0))).toBe(true);
  const title = page.getByText("손끝에서 만나는", { exact: false });
  const button = page.getByRole("button", { name: "시작하기", exact: true });
  const before = [await title.boundingBox(), await button.boundingBox()];
  const samples = await sampleMotion(page, 1400);
  const first = samples[0], last = samples.at(-1)!;
  const seconds = (last.time - first.time) / 1000;
  const velocities = last.x.map((x, index) => (x - first.x[index]) / seconds);
  expect(velocities[0]).toBeLessThan(-14);
  expect(velocities[0]).toBeGreaterThan(-22);
  expect(velocities[1]).toBeGreaterThan(14);
  expect(velocities[1]).toBeLessThan(22);
  expect([await title.boundingBox(), await button.boundingBox()]).toEqual(before);
  await expect(title).toHaveCSS("font-weight", "700");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await button.click();
  await expect(page).toHaveURL(/onboarding\?step=interests$/);
  expect(errors).toEqual([]);
});

test("reduced motion keeps the centered rows still, including a live setting change", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/welcome");
  const samples = await sampleMotion(page, 400);
  expect(samples.every(sample => sample.x.every((x, index) => Math.abs(x - samples[0].x[index]) < 0.01))).toBe(true);
  const tiles = await page.getByTestId("welcome-logos-top").evaluate(row =>
    [...row.children].slice(0, 2).map(tile => { const rect = tile.getBoundingClientRect(); return { x: rect.x, width: rect.width, height: rect.height }; }));
  expect(tiles[0].width).toBe(120);
  expect(tiles[0].height).toBe(120);
  expect(tiles[1].x - tiles[0].x).toBe(136);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect.poll(async () => Math.abs((await positions(page))[0] - samples[0].x[0])).toBeGreaterThan(2);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(async () => (await positions(page))[0]).toBeCloseTo(samples[0].x[0], 2);
});

test("rows wait for their images before moving", async ({ page }) => {
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  let requested = 0;
  await page.route("**/*", async route => {
    if (route.request().resourceType() !== "image") return route.continue();
    requested++;
    await gate;
    await route.continue();
  });
  try {
    await page.goto("/welcome", { waitUntil: "domcontentloaded" });
    await expect.poll(() => requested).toBeGreaterThan(0);
    await expect(page.getByTestId("welcome-logos-top")).toHaveCount(1);
    const held = await sampleMotion(page, 400);
    expect(held.every(sample => sample.x.every((x, index) => Math.abs(x - held[0].x[index]) < 0.01))).toBe(true);
    release();
    await expect.poll(async () => Math.abs((await positions(page))[0] - held[0].x[0])).toBeGreaterThan(2);
  } finally {
    release();
    await page.unrouteAll({ behavior: "wait" });
  }
});

test("the shorter row loops without opening an empty strip", async ({ page }) => {
  await page.goto("/welcome");
  const result = await page.evaluate(async () => {
    const viewport = document.querySelector('[data-testid="welcome-logos-bottom-viewport"]')!;
    const row = document.querySelector('[data-testid="welcome-logos-bottom"]')!;
    const start = performance.now();
    let previous = new DOMMatrixReadOnly(getComputedStyle(row).transform).m41;
    let wraps = 0, largestGap = 0;
    while (performance.now() - start < 25000) {
      await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
      const x = new DOMMatrixReadOnly(getComputedStyle(row).transform).m41;
      if (x - previous < -200) wraps++;
      previous = x;
      const frame = viewport.getBoundingClientRect();
      const tiles = [...row.children].map(tile => tile.getBoundingClientRect())
        .filter(tile => tile.right > frame.left && tile.left < frame.right).sort((a, b) => a.left - b.left);
      let end = frame.left;
      for (const tile of tiles) { largestGap = Math.max(largestGap, tile.left - end); end = tile.right; }
      largestGap = Math.max(largestGap, frame.right - end);
    }
    return { wraps, largestGap };
  });
  expect(result.wraps).toBeGreaterThan(0);
  expect(result.largestGap).toBeLessThanOrEqual(16.1);
});
