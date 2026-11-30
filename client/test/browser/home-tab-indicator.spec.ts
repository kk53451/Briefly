import { expect, test } from "@playwright/test";

test.use({ reducedMotion: "no-preference" });

test("the active topic underline slides between tabs without shifting the header or cards", async ({ page }) => {
  await page.goto("/");
  const indicator = page.getByTestId("home-topic-indicator");
  const hot = page.getByRole("tab", { name: "인기 뉴스", exact: true });
  const recent = page.getByRole("tab", { name: "최신 뉴스", exact: true });
  await expect(indicator).toBeVisible();
  await expect.poll(async () => {
    const line = (await indicator.boundingBox())!;
    const tab = (await hot.boundingBox())!;
    return Math.abs(line.x + line.width / 2 - tab.x - tab.width / 2);
  }).toBeLessThan(0.5);
  const before = {
    header: (await page.getByRole("button", { name: "그리드로 보기" }).boundingBox())!,
    viewport: (await page.getByTestId("home-category-viewport").boundingBox())!,
    hot: (await hot.boundingBox())!,
    recent: (await recent.boundingBox())!,
  };
  const frames = await recent.evaluate(async button => {
    const frames: { center: number; headerY: number; viewportY: number; selected: boolean }[] = [];
    const start = performance.now();
    (button as HTMLElement).click();
    await new Promise<void>(resolve => {
      const sample = () => {
        const line = document.querySelector('[data-testid="home-topic-indicator"]')!.getBoundingClientRect();
        frames.push({
          center: line.x + line.width / 2,
          headerY: document.querySelector('[aria-label="그리드로 보기"]')!.getBoundingClientRect().y,
          viewportY: document.querySelector('[data-testid="home-category-viewport"]')!.getBoundingClientRect().y,
          selected: button.getAttribute("aria-selected") === "true",
        });
        if (performance.now() - start < 550) requestAnimationFrame(sample);
        else resolve();
      };
      requestAnimationFrame(sample);
    });
    return frames;
  });
  const from = before.hot.x + before.hot.width / 2;
  const to = before.recent.x + before.recent.width / 2;
  expect(frames.filter(frame => frame.center > from + 1 && frame.center < to - 1).length).toBeGreaterThan(1);
  expect(frames.every(frame => frame.center >= from - 0.5 && frame.center <= to + 0.5)).toBe(true);
  expect(frames.every(frame => Math.abs(frame.headerY - before.header.y) < 0.5 && Math.abs(frame.viewportY - before.viewport.y) < 0.5)).toBe(true);
  expect(frames.at(-1)!.center).toBeCloseTo(to, 1);
  expect(frames.at(-1)!.selected).toBe(true);
  const line = (await indicator.boundingBox())!;
  expect(line.width).toBeCloseTo(24, 1);
  expect(line.height).toBeCloseTo(2, 1);
  expect(before.header.height).toBe(48);
  expect((await recent.boundingBox())!).toEqual(before.recent);
  expect((await page.getByTestId("home-category-viewport").boundingBox())!).toEqual(before.viewport);
  await expect(hot).toHaveAttribute("aria-selected", "false");
  await expect(recent).toHaveAttribute("aria-selected", "true");
  await expect(hot.getByText("인기", { exact: true })).toHaveCSS("opacity", "0.68");
  await expect(recent.getByText("최신", { exact: true })).toHaveCSS("opacity", "1");
  await test.info().attach("topic-indicator-frames", { body: JSON.stringify(frames), contentType: "application/json" });
});

test("rapid topic changes settle under the visible selected tab", async ({ page }) => {
  await page.goto("/?view=world");
  await expect(page.getByTestId("home-topic-indicator")).toBeVisible();
  await page.getByRole("tab", { name: "스포츠 뉴스", exact: true }).evaluate(async button => {
    (button as HTMLElement).click();
    await new Promise(resolve => setTimeout(resolve, 50));
    (document.querySelector('[aria-label="인기 뉴스"]') as HTMLElement).click();
    await new Promise(resolve => setTimeout(resolve, 50));
    (document.querySelector('[aria-label="스포츠 뉴스"]') as HTMLElement).click();
  });
  await expect(page).toHaveURL(/view=sports/);
  const selected = page.getByRole("tab", { name: "스포츠 뉴스", exact: true });
  await expect(selected).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("tab", { selected: true })).toHaveCount(1);
  await expect(page.getByTestId("home-topic-indicator")).toHaveCount(1);
  await expect.poll(async () => {
    const line = (await page.getByTestId("home-topic-indicator").boundingBox())!;
    const tab = (await selected.boundingBox())!;
    return Math.abs(line.x + line.width / 2 - tab.x - tab.width / 2);
  }).toBeLessThan(0.5);
  const line = (await page.getByTestId("home-topic-indicator").boundingBox())!;
  expect(line.x).toBeGreaterThanOrEqual(56);
  expect(line.x + line.width).toBeLessThanOrEqual(375);
  await expect(page.getByTestId("home-category-page-sports")).not.toHaveAttribute("inert", "");
});

test("sports to science preserves the topic strip and its scroll position", async ({ page }) => {
  await page.goto("/");
  const topics = page.getByRole("tab", { name: / 뉴스$/ });
  const before = await topics.evaluateAll(elements => elements.map(el => ({ label: el.getAttribute("aria-label"), x: el.getBoundingClientRect().x, width: el.getBoundingClientRect().width })));
  await page.getByRole("tab", { name: "스포츠 뉴스", exact: true }).click();
  await expect(page.getByRole("tab", { name: "스포츠 뉴스", exact: true })).toHaveAttribute("aria-selected", "true");
  expect(await topics.evaluateAll(elements => elements.map(el => ({ label: el.getAttribute("aria-label"), x: el.getBoundingClientRect().x, width: el.getBoundingClientRect().width })))).toEqual(before);
  await page.getByRole("tab", { name: "과학 뉴스", exact: true }).evaluate(button => (button as HTMLElement).click());
  await expect(page.getByRole("tab", { name: "과학 뉴스", exact: true })).toHaveAttribute("aria-selected", "true");
  expect(await topics.evaluateAll(elements => elements.map(el => ({ label: el.getAttribute("aria-label"), x: el.getBoundingClientRect().x, width: el.getBoundingClientRect().width })))).toEqual(before);
});

test("science mock articles scroll and the last article opens its own detail", async ({ page }) => {
  await page.goto("/?view=science");
  const articles = page.getByTestId("home-category-page-science").getByRole("link");
  await expect(articles).toHaveCount(8);
  const last = articles.last();
  const label = await last.getAttribute("aria-label");
  await last.click();
  await expect(page).toHaveURL(/\/stories\/sample-science-/);
  await expect(page.getByRole("heading", { name: label!.replace(/ 읽기$/, ""), exact: true })).toBeVisible();
});

test("reduced motion updates the underline directly to the selected topic", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.getByTestId("home-topic-indicator")).toBeVisible();
  const frames = await page.getByRole("tab", { name: "최신 뉴스", exact: true }).evaluate(async button => {
    const frames: { error: number; selected: boolean }[] = [];
    const start = performance.now();
    (button as HTMLElement).click();
    await new Promise<void>(resolve => {
      const sample = () => {
        const line = document.querySelector('[data-testid="home-topic-indicator"]')!.getBoundingClientRect();
        const target = button.getBoundingClientRect();
        frames.push({ error: Math.abs(line.x + line.width / 2 - target.x - target.width / 2), selected: button.getAttribute("aria-selected") === "true" });
        if (performance.now() - start < 350) requestAnimationFrame(sample);
        else resolve();
      };
      requestAnimationFrame(sample);
    });
    return frames;
  });
  expect(frames.some(frame => frame.selected)).toBe(true);
  expect(frames.filter(frame => frame.selected).every(frame => frame.error < 0.5)).toBe(true);
  await test.info().attach("reduced-topic-indicator-frames", { body: JSON.stringify(frames), contentType: "application/json" });
});

for (const category of ["hot", "recent", "world", "sports", "science", "health", "business", "culture"]) {
  test(`${category} has varied articles with scrollable content and working details`, async ({ page }) => {
    await page.goto(`/?view=${category}`);
    const pane = page.getByTestId(`home-category-page-${category}`);
    const articles = pane.getByRole("link");
    await expect(articles).toHaveCount(8);
    const labels = await articles.evaluateAll(nodes => nodes.map(node => node.getAttribute("aria-label")));
    expect(new Set(labels).size).toBe(8);
    await expect(pane.getByText(/\[샘플\]|Briefly 샘플|UI 검증용/)).toHaveCount(0);
    const last = articles.last();
    const label = await last.getAttribute("aria-label");
    const bounds = (await last.boundingBox())!;
    const viewport = (await page.getByTestId("home-category-viewport").boundingBox())!;
    expect(bounds.y + bounds.height).toBeGreaterThan(viewport.y + viewport.height);
    await last.click();
    await expect(page).toHaveURL(/\/stories\//);
    await expect(page.getByRole("heading", {name: label!.replace(/ 읽기$/, ""), exact: true})).toBeVisible();
  });
}
