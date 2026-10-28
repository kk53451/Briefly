import { expect, test, type Page } from "@playwright/test";

async function sampleSwitch(page: Page, label: string, from: string, to: string) {
  return page.getByRole("tab", { name: `${label} 뉴스`, exact: true }).evaluate(async (button, keys) => {
    const frames: { oldX: number | null; newX: number | null; opacities: number[]; hidden: boolean[]; screenX: number; screenY: number; headerY: number; count: number }[] = [];
    const viewport = document.querySelector('[data-testid="home-category-viewport"]')!;
    const header = document.querySelector('[aria-label="그리드로 보기"]')!;
    const start = performance.now();
    (button as HTMLElement).click();
    await new Promise<void>(resolve => {
      const sample = () => {
        const oldPage = document.querySelector(`[data-testid="home-category-page-${keys.from}"]`);
        const newPage = document.querySelector(`[data-testid="home-category-page-${keys.to}"]`);
        const panes = [...viewport.querySelectorAll('[data-testid^="home-category-page-"]')];
        const origin = viewport.getBoundingClientRect().left;
        const screen = new DOMMatrixReadOnly(getComputedStyle(document.querySelector('[data-testid="screen-transition"]')!).transform);
        frames.push({ oldX: oldPage ? oldPage.getBoundingClientRect().left - origin : null, newX: newPage ? newPage.getBoundingClientRect().left - origin : null, opacities: panes.flatMap(el => [Number(getComputedStyle(el).opacity), Number(getComputedStyle(el.querySelector('[data-testid="home-content-motion"]')!).opacity)]), hidden: panes.map(el => el.getAttribute("aria-hidden") === "true" && el.hasAttribute("inert")), screenX: screen.m41, screenY: screen.m42, headerY: header.getBoundingClientRect().top, count: panes.length });
        if (performance.now() - start < 650) requestAnimationFrame(sample);
        else resolve();
      };
      requestAnimationFrame(sample);
    });
    return frames;
  }, { from, to });
}

test.use({ reducedMotion: "no-preference" });

for (const { from, to, label, direction } of [
  { from: "hot", to: "recent", label: "최신", direction: 1 },
  { from: "recent", to: "hot", label: "인기", direction: -1 },
  { from: "hot", to: "world", label: "세계", direction: 1 },
]) {
  test(`category ${from} to ${to} slides opaque pages in order while the header stays fixed`, async ({ page }) => {
    await page.goto(`/?view=${from}`);
    const viewport = page.getByTestId("home-category-viewport");
    const initial = (await viewport.boundingBox())!;
    const headerY = (await page.getByRole("button", { name: "그리드로 보기" }).boundingBox())!.y;
    const frames = await sampleSwitch(page, label, from, to);
    const middle = frames.filter(frame => frame.oldX !== null && frame.newX !== null && Math.abs(frame.newX) > 1 && Math.abs(frame.newX) < initial.width - 1);
    expect(middle.length).toBeGreaterThan(1);
    for (const frame of middle) {
      expect(frame.newX! * direction).toBeGreaterThan(0);
      expect(frame.oldX! * direction).toBeLessThan(0);
      expect(Math.abs(frame.newX! - frame.oldX!)).toBeCloseTo(initial.width, 0);
      expect(frame.hidden.every(Boolean)).toBe(true);
    }
    expect(frames.every(frame => frame.count <= 2 && frame.opacities.every(opacity => opacity === 1))).toBe(true);
    expect(frames.every(frame => frame.screenX === 0 && frame.screenY === 0 && Math.abs(frame.headerY - headerY) < 0.5)).toBe(true);
    await expect(page.getByTestId(`home-category-page-${from}`)).toHaveCount(0);
    expect((await page.getByTestId(`home-category-page-${to}`).boundingBox())!.x).toBeCloseTo(initial.x, 1);
    await expect(page.getByRole("tab", { name: `${label} 뉴스`, exact: true })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByTestId(`home-category-page-${to}`)).not.toHaveAttribute("inert", "");
    expect((await viewport.boundingBox())!).toEqual(initial);
    await test.info().attach(`${from}-to-${to}-frames`, { body: JSON.stringify(frames), contentType: "application/json" });
  });
}

test("rapid category choices settle on the latest request with one interactive page", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("tab", { name: "최신 뉴스", exact: true }).evaluate(async button => {
    (button as HTMLElement).click();
    await new Promise(resolve => setTimeout(resolve, 35));
    (document.querySelector('[aria-label="세계 뉴스"]') as HTMLElement).click();
    await new Promise(resolve => setTimeout(resolve, 35));
    (document.querySelector('[aria-label="인기 뉴스"]') as HTMLElement).click();
  });
  await expect(page).toHaveURL(/view=hot/);
  await expect(page.locator('[data-testid^="home-category-page-"]')).toHaveCount(1);
  await expect(page.getByTestId("home-category-page-hot")).toBeVisible();
  await expect(page.getByRole("tab", { name: "인기 뉴스", exact: true })).toHaveAttribute("aria-selected", "true");
  const viewport = (await page.getByTestId("home-category-viewport").boundingBox())!;
  expect((await page.getByTestId("home-category-page-hot").boundingBox())!.x).toBeCloseTo(viewport.x, 1);
  await page.getByTestId("home-category-page-hot").getByRole("link").first().click();
  await expect(page).not.toHaveURL(/view=hot/);
});

test("reduced motion changes categories immediately without off-center frames", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const frames = await sampleSwitch(page, "최신", "hot", "recent");
  await test.info().attach("reduced-category-frames", { body: JSON.stringify(frames), contentType: "application/json" });
  expect(frames.every(frame => frame.count === 1 && (frame.oldX === null || frame.oldX === 0) && (frame.newX === null || frame.newX === 0))).toBe(true);
  await expect(page.getByTestId("home-category-page-recent")).toBeVisible();
});

test("category pages preserve vertical scrolling and their horizontal news strip", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 640 });
  await page.goto("/");
  const scroll = page.getByTestId("home-category-scroll-hot");
  const box = (await scroll.boundingBox())!;
  const header = page.getByRole("button", { name: "그리드로 보기" });
  const headerY = (await header.boundingBox())!.y;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height - 35);
  await page.mouse.wheel(0, 250);
  await expect.poll(() => scroll.evaluate(el => el.scrollTop)).toBeGreaterThan(20);
  expect((await header.boundingBox())!.y).toBe(headerY);
  await page.mouse.wheel(0, -600);
  await expect.poll(() => scroll.evaluate(el => el.scrollTop)).toBe(0);
  const first = page.getByTestId("home-category-page-hot").getByRole("link").first();
  const firstBox = (await first.boundingBox())!;
  await page.mouse.move(firstBox.x + firstBox.width / 2, firstBox.y + 60);
  await page.mouse.wheel(250, 0);
  await expect.poll(async () => (await first.boundingBox())!.x).toBeLessThan(firstBox.x - 30);
  await expect(page.getByRole("tab", { name: "인기 뉴스", exact: true })).toHaveAttribute("aria-selected", "true");
  await expect(page.locator('[data-testid^="home-category-page-"]')).toHaveCount(1);
});

for (const interruption of ["resize", "live reduced motion"] as const) {
  test(`an active category slide settles safely after ${interruption}`, async ({ page }) => {
    await page.goto("/");
    await page.getByRole("tab", { name: "최신 뉴스", exact: true }).evaluate(async button => {
      (button as HTMLElement).click();
      const deadline = performance.now() + 1500;
      await new Promise<void>((resolve, reject) => {
        const sample = () => {
          const incoming = document.querySelector('[data-testid="home-category-page-recent"]');
          const x = incoming ? new DOMMatrixReadOnly(getComputedStyle(incoming).transform).m41 : 0;
          if (x > 10 && x < 350) resolve();
          else if (performance.now() > deadline) reject(new Error("No intermediate category frame appeared"));
          else requestAnimationFrame(sample);
        };
        requestAnimationFrame(sample);
      });
    });
    if (interruption === "resize") await page.setViewportSize({ width: 414, height: 896 });
    else await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(page.locator('[data-testid^="home-category-page-"]')).toHaveCount(1);
    const current = page.getByTestId("home-category-page-recent");
    await expect(current).toBeVisible();
    await expect.poll(() => current.evaluate(el => new DOMMatrixReadOnly(getComputedStyle(el).transform).m41)).toBe(0);
    await expect(current).not.toHaveAttribute("inert", "");
    const viewport = (await page.getByTestId("home-category-viewport").boundingBox())!;
    expect((await current.boundingBox())!.width).toBe(viewport.width);
    await page.getByRole("tab", { name: "인기 뉴스", exact: true }).click();
    await expect(page.getByTestId("home-category-page-recent")).toHaveCount(0);
    await expect(page.getByTestId("home-category-page-hot")).not.toHaveAttribute("inert", "");
  });
}
