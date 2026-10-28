import { expect, test } from "@playwright/test";

// Reducing the browser viewport models less available app height. Native system
// bar insets are verified separately on the device; no OS bar is mocked here.
for (const { width, heights } of [{ width: 375, heights: [812, 764, 716, 640] }, { width: 414, heights: [896, 848] }]) {
  test(`feed imagery keeps its source aspect ratio as available height changes at width ${width}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "dark" });
    let original: { width: number; height: number } | undefined;
    for (const height of heights) {
      await page.setViewportSize({ width, height });
      await page.goto("/feed");
      const image = page.getByTestId("feed-card").locator("img").first();
      await expect(image).toBeVisible();
      const bounds = await image.boundingBox();
      if (!bounds) throw new Error("Feed image is missing");
      expect(bounds.width / bounds.height, `${width}×${height} source aspect ratio`).toBeCloseTo(319 / 195, 2);
      if (original) {
        expect(bounds.width).toBeCloseTo(original.width, 1);
        expect(bounds.height).toBeCloseTo(original.height, 1);
      }
      original ??= bounds;
    }
  });
}

test("feed arrows remain below the card and above navigation and the bottom safe area", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "dark" });
  for (const viewport of [{ width: 375, height: 812 }, { width: 375, height: 764 }, { width: 375, height: 716 }, { width: 375, height: 640 }, { width: 414, height: 896 }, { width: 414, height: 848 }]) {
    await page.setViewportSize(viewport);
    await page.goto("/feed");
    await expect(page.getByTestId("feed-card")).toBeVisible();
    const geometry = await page.evaluate(() => {
      const card = document.querySelector('[data-testid="feed-card"]')!.getBoundingClientRect();
      const nav = document.querySelector('[role="navigation"][aria-label="주요 메뉴"]')!.getBoundingClientRect();
      const next = document.querySelector('[aria-label="다음 카드"]')!;
      const nextRect = next.getBoundingClientRect();
      const previous = document.querySelector('[aria-label="이전 카드"]')!.getBoundingClientRect();
      return { cardBottom: card.bottom, navTop: nav.top, navBottom: nav.bottom,
        controls: [nextRect, previous].map(rect => ({ top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right })),
        nextHit: next.contains(document.elementFromPoint(nextRect.x + nextRect.width / 2, nextRect.y + nextRect.height / 2)),
        overflow: document.documentElement.scrollWidth > innerWidth };
    });
    for (const control of geometry.controls) {
      expect(control.top).toBeGreaterThanOrEqual(geometry.cardBottom);
      expect(control.bottom).toBeLessThanOrEqual(geometry.navTop);
      expect(control.left).toBeGreaterThanOrEqual(0);
      expect(control.right).toBeLessThanOrEqual(viewport.width);
    }
    expect(geometry.navBottom).toBeLessThanOrEqual(viewport.height - 34 + 0.5);
    expect(geometry.nextHit).toBe(true);
    expect(geometry.overflow).toBe(false);
    await page.getByRole("button", { name: "다음 카드", exact: true }).click();
    await expect(page.getByTestId("feed-card-title")).toContainText("영국");
  }
});

test("short portrait and landscape cards scroll to Read without shrinking their images", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "dark" });
  for (const viewport of [{ width: 375, height: 680 }, { width: 375, height: 640 }, { width: 812, height: 375 }]) {
    await page.setViewportSize(viewport);
    await page.goto("/feed");
    const card = page.getByTestId("feed-card");
    await expect(card).toBeVisible();
    const bounds = await card.boundingBox();
    const image = await card.locator("img").first().boundingBox();
    if (!bounds || !image) throw new Error("Short card imagery is missing");
    if (viewport.height === 680) expect(bounds.height).toBeCloseTo(370, 1);
    expect(image.width / image.height).toBeCloseTo(319 / 195, 2);
    const scroller = page.getByTestId("feed-card-scroll");
    await scroller.hover();
    await page.mouse.wheel(0, 1000);
    await expect.poll(() => scroller.evaluate(element => element.scrollTop)).toBeGreaterThan(0);
    const read = page.getByRole("button", { name: "이 카드의 기사 읽기" });
    const button = await read.boundingBox();
    if (!button) throw new Error("Read is missing after scrolling");
    expect(button.y).toBeGreaterThanOrEqual(bounds.y);
    expect(button.y + button.height).toBeLessThanOrEqual(bounds.y + bounds.height);
    await read.click();
    await expect(page).toHaveURL(/\/stories\/bitcoin$/);
  }
});

test("home photos and podcast covers retain their dimensions when vertical space decreases", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "dark" });
  for (const route of ["/", "/podcasts"]) {
    let original: { width: number; height: number } | undefined;
    for (const height of [812, 764, 716, 640]) {
      await page.setViewportSize({ width: 375, height });
      await page.goto(route);
      const image = route === "/" ? page.getByRole("link", { name: /비행기에서 가장 의견이 갈리는 말/ }).locator("img").first() : page.getByTestId("podcast-home").locator("img").first();
      await expect(image).toBeVisible();
      const bounds = await image.boundingBox();
      if (!bounds) throw new Error("Representative image is missing");
      expect(bounds.height).toBeCloseTo(route === "/" ? 156 : 70, 1);
      if (route === "/podcasts") {
        // Expo's image pixels sit inside the source's 72px frame with a 1px
        // border on each side; measuring the pixels alone correctly gives 70px.
        const frame = await image.locator("..").locator("..").boundingBox();
        if (!frame) throw new Error("Podcast cover frame is missing");
        expect(frame.width).toBeCloseTo(72, 1);
        expect(frame.height).toBeCloseTo(72, 1);
        expect(bounds.width / bounds.height).toBeCloseTo(1, 2);
      }
      if (original) {
        expect(bounds.width).toBeCloseTo(original.width, 1);
        expect(bounds.height).toBeCloseTo(original.height, 1);
      }
      original ??= bounds;
      const nav = await page.getByRole("navigation", { name: "주요 메뉴" }).boundingBox();
      if (!nav) throw new Error("Navigation is missing");
      expect(nav.y + nav.height).toBeLessThanOrEqual(height - 34 + 0.5);
    }
  }
});
