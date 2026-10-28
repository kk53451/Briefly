import { expect, test, type Page } from "@playwright/test";

const recommendedTitles = ["비트코인", "영국", "조슈아트리", "비행기", "치매 예방", "로스앤젤레스 도심", "독일 자동차", "다음 여행", "일식 관광", "로보택시"];
const followingTitles = ["크루앙빈", "조슈아트리", "로스앤젤레스 도심", "다음 여행", "비행기", "치매 예방", "독일 자동차", "무역 전쟁", "일식 관광", "로보택시"];

function previousLayerSnapshot() {
  const current = document.querySelector<HTMLElement>('[data-testid="feed-card"]');
  const previous = document.querySelector<HTMLElement>('[data-testid="feed-card-bitcoin"]');
  if (!current || !previous) throw new Error("Current and returning cards must both exist");
  const currentStyle = getComputedStyle(current);
  const previousStyle = getComputedStyle(previous);
  const currentMatrix = new DOMMatrixReadOnly(currentStyle.transform);
  const previousMatrix = new DOMMatrixReadOnly(previousStyle.transform);
  const currentRect = current.getBoundingClientRect();
  const previousRect = previous.getBoundingClientRect();
  const x = (Math.max(currentRect.left, previousRect.left, 0) + Math.min(currentRect.right, previousRect.right, innerWidth)) / 2;
  const y = (Math.max(currentRect.top, previousRect.top) + Math.min(currentRect.bottom, previousRect.bottom)) / 2;
  // Transition layers intentionally ignore input. Temporarily enable hit testing
  // only to inspect their paint order, then restore the real interaction styles.
  const currentPointer = current.style.pointerEvents;
  const previousPointer = previous.style.pointerEvents;
  const currentPriority = current.style.getPropertyPriority("pointer-events");
  const previousPriority = previous.style.getPropertyPriority("pointer-events");
  current.style.setProperty("pointer-events", "auto", "important");
  previous.style.setProperty("pointer-events", "auto", "important");
  const previousOnTop = previous.contains(document.elementFromPoint(x, y));
  current.style.setProperty("pointer-events", currentPointer, currentPriority);
  previous.style.setProperty("pointer-events", previousPointer, previousPriority);
  return {
    currentX: currentMatrix.e, currentScale: Math.hypot(currentMatrix.a, currentMatrix.b),
    currentAngle: Math.atan2(currentMatrix.b, currentMatrix.a) * 180 / Math.PI,
    previousX: previousMatrix.e, previousAngle: Math.atan2(previousMatrix.b, previousMatrix.a) * 180 / Math.PI,
    previousOpacity: Number(previousStyle.opacity), previousRight: previousRect.right,
    previousPointerEvents: previousStyle.pointerEvents,
    above: Number(previousStyle.zIndex) > Number(currentStyle.zIndex), previousOnTop,
    previousText: previous.textContent || "",
  };
}

async function dragCard(page: Page, distance: number, duration = 0) {
  const card = await page.getByTestId("feed-card").boundingBox();
  if (!card) throw new Error("Feed card is missing");
  const startX = card.x + card.width * (distance < 0 ? 0.75 : 0.25);
  await page.mouse.move(startX, card.y + 45);
  await page.mouse.down();
  await page.mouse.move(startX + distance, card.y + 46, { steps: 8 });
  // A small, slow drag must snap back rather than count as a velocity flick.
  if (duration) await page.waitForTimeout(duration);
  await page.mouse.up();
}

for (const viewport of [{ width: 375, height: 812 }, { width: 320, height: 640 }, { width: 414, height: 896 }]) {
  test(`feed starts with one centered upright surface and usable bottom arrows at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "dark" });
    await page.goto("/feed");
    const title = page.getByTestId("feed-card-title");
    await expect(title).toContainText("비트코인");
    const geometry = await page.evaluate(() => {
      const card = document.querySelector<HTMLElement>('[data-testid="feed-card"]');
      const viewport = document.querySelector<HTMLElement>('[data-testid="feed-card-viewport"]');
      const nav = document.querySelector<HTMLElement>('[role="navigation"][aria-label="주요 메뉴"]');
      const previous = document.querySelector<HTMLElement>('[aria-label="이전 카드"]');
      const next = document.querySelector<HTMLElement>('[aria-label="다음 카드"]');
      if (!card || !viewport || !nav || !previous || !next) throw new Error("Feed layout elements are missing");
      const rect = card.getBoundingClientRect();
      const viewportRect = viewport.getBoundingClientRect();
      const matrix = new DOMMatrixReadOnly(getComputedStyle(card).transform);
      const buttons = [previous, next].map(button => {
        const bounds = button.getBoundingClientRect();
        return { x: bounds.x, y: bounds.y, right: bounds.right, bottom: bounds.bottom };
      });
      const nextRect = next.getBoundingClientRect();
      return {
        card: { x: rect.x, y: rect.y, right: rect.right, bottom: rect.bottom, width: rect.width, height: rect.height },
        viewport: { x: viewportRect.x, y: viewportRect.y, right: viewportRect.right, bottom: viewportRect.bottom, width: viewportRect.width },
        rotation: { a: matrix.a, b: matrix.b, c: matrix.c, d: matrix.d },
        navTop: nav.getBoundingClientRect().top,
        buttons,
        nextIsHit: next.contains(document.elementFromPoint(nextRect.x + nextRect.width / 2, nextRect.y + nextRect.height / 2)),
        surfaces: Array.from(document.querySelectorAll<HTMLElement>('[data-testid="feed-card-surface"]')).map(surface => {
          const bounds = surface.getBoundingClientRect();
          let opacity = 1;
          for (let element: HTMLElement | null = surface; element; element = element.parentElement) opacity *= Number(getComputedStyle(element).opacity);
          return { x: bounds.x, y: bounds.y, right: bounds.right, bottom: bounds.bottom, opacity };
        }),
        scrollWidth: document.documentElement.scrollWidth,
      };
    });
    expect(geometry.card.x).toBeGreaterThanOrEqual(0);
    expect(geometry.card.right).toBeLessThanOrEqual(viewport.width);
    expect(geometry.card.x + geometry.card.width / 2).toBeCloseTo(viewport.width / 2, 0);
    expect(geometry.card.x - geometry.viewport.x).toBeGreaterThan(geometry.viewport.width * 0.06);
    expect(geometry.viewport.right - geometry.card.right).toBeGreaterThan(geometry.viewport.width * 0.06);
    expect(geometry.card.y - geometry.viewport.y).toBeGreaterThanOrEqual(25.5);
    expect(geometry.viewport.bottom - geometry.card.bottom).toBeGreaterThanOrEqual(25.5);
    expect(geometry.rotation).toEqual({ a: 1, b: 0, c: 0, d: 1 });
    expect(geometry.card.height).toBeGreaterThan(250);
    expect(geometry.surfaces.length).toBeGreaterThan(0);
    // Back cards may exist underneath the opaque front card, but none may form
    // a second visible inner/outer tray or protrude from its resting bounds.
    for (const surface of geometry.surfaces.filter(surface => surface.opacity > 0 && surface.right > 0 && surface.x < viewport.width)) {
      expect(surface.x).toBeCloseTo(geometry.card.x, 0);
      expect(surface.y).toBeCloseTo(geometry.card.y, 0);
      expect(surface.right).toBeCloseTo(geometry.card.right, 0);
      expect(surface.bottom).toBeCloseTo(geometry.card.bottom, 0);
    }
    for (const button of geometry.buttons) {
      expect(button.y).toBeGreaterThanOrEqual(geometry.card.bottom);
      expect(button.bottom).toBeLessThanOrEqual(geometry.navTop);
      expect(button.x).toBeGreaterThanOrEqual(0);
      expect(button.right).toBeLessThanOrEqual(viewport.width);
      expect(button.bottom).toBeLessThanOrEqual(viewport.height);
    }
    expect(geometry.nextIsHit).toBe(true);
    expect(geometry.scrollWidth).toBeLessThanOrEqual(viewport.width);
    const next = page.getByRole("button", { name: "다음 카드", exact: true });
    const previous = page.getByRole("button", { name: "이전 카드", exact: true });
    await next.click();
    await expect(title).toContainText("영국");
    await previous.click();
    await expect(title).toContainText("비트코인");
  });
}

test("landscape keeps arrows separate while card content scrolls to its readable article", async ({ page }) => {
  await page.setViewportSize({ width: 812, height: 375 });
  await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "dark" });
  await page.goto("/feed");
  await expect(page.getByTestId("feed-card-title")).toContainText("비트코인");
  const card = page.getByTestId("feed-card");
  const scroller = page.getByTestId("feed-card-scroll");
  const next = page.getByRole("button", { name: "다음 카드", exact: true });
  const controlsBefore = await next.boundingBox();
  const cardBefore = await card.boundingBox();
  const nav = await page.getByRole("navigation", { name: "주요 메뉴" }).boundingBox();
  if (!controlsBefore || !cardBefore || !nav) throw new Error("Landscape layout is missing");
  expect(cardBefore.x + cardBefore.width / 2).toBeCloseTo(812 / 2, 0);
  expect(controlsBefore.y).toBeGreaterThanOrEqual(cardBefore.y + cardBefore.height);
  expect(controlsBefore.y + controlsBefore.height).toBeLessThanOrEqual(nav.y);
  expect(nav.y + nav.height).toBeLessThanOrEqual(375);
  await scroller.hover();
  await page.mouse.wheel(0, 500);
  await expect.poll(() => scroller.evaluate(element => element.scrollTop)).toBeGreaterThan(0);
  await expect(page.getByTestId("feed-card-title")).toContainText("비트코인");
  const read = page.getByRole("button", { name: "이 카드의 기사 읽기" });
  const readBounds = await read.boundingBox();
  if (!readBounds) throw new Error("Read control is missing");
  expect(readBounds.y).toBeGreaterThanOrEqual(cardBefore.y);
  expect(readBounds.y + readBounds.height).toBeLessThanOrEqual(cardBefore.y + cardBefore.height);
  expect(await next.boundingBox()).toEqual(controlsBefore);
  await read.click();
  await expect(page).toHaveURL(/\/stories\/bitcoin$/);
  await expect(page.getByRole("heading")).toContainText("비트코인");
});

test("dragging the front card sideways reveals a centered next card before release", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference", colorScheme: "dark" });
  await page.goto("/feed");
  const title = page.getByTestId("feed-card-title");
  await expect(title).toContainText("비트코인");
  const before = await page.getByTestId("feed-card").boundingBox();
  if (!before) throw new Error("Feed card is missing");
  const x = before.x + before.width * 0.8;
  const y = before.y + 45;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 120, y, { steps: 8 });
  const dragged = await page.getByTestId("feed-card").boundingBox();
  const underneath = await page.getByTestId("feed-card-england-medication").boundingBox();
  if (!dragged || !underneath) throw new Error("Both cards must exist while dragging");
  expect(dragged.x + dragged.width / 2).toBeCloseTo(before.x + before.width / 2 - 120, 0);
  const turn = await page.getByTestId("feed-card").evaluate(element => {
    const matrix = new DOMMatrixReadOnly(getComputedStyle(element).transform);
    return { angle: Math.atan2(matrix.b, matrix.a) * 180 / Math.PI, y: matrix.f };
  });
  expect(turn.angle).toBeLessThan(-1);
  expect(turn.angle).toBeGreaterThanOrEqual(-8);
  expect(turn.y).toBeLessThan(0);
  expect(underneath.x + underneath.width / 2).toBeCloseTo(before.x + before.width / 2, 0);
  expect(underneath.y + underneath.height / 2).toBeGreaterThanOrEqual(before.y + before.height / 2);
  expect(underneath.y + underneath.height / 2).toBeLessThanOrEqual(before.y + before.height / 2 + 8);
  expect(underneath.width / before.width).toBeGreaterThanOrEqual(0.9);
  expect(underneath.width).toBeLessThanOrEqual(before.width + 0.5);
  expect(underneath.height).toBeLessThanOrEqual(before.height + 0.5);
  // Rotation widens the outgoing bounding box; the uncovered strip still has
  // to be visibly substantial instead of assuming a translation-only width.
  expect(underneath.x + underneath.width - (dragged.x + dragged.width)).toBeGreaterThan(60);
  const opacity = await page.getByTestId("feed-card-england-medication").evaluate(element => {
    let result = 1;
    for (let current: Element | null = element; current; current = current.parentElement) result *= Number(getComputedStyle(current).opacity);
    return result;
  });
  expect(opacity).toBeGreaterThan(0.9);
  await expect(title).toContainText("비트코인");
  await page.mouse.up();
  await expect(title).toContainText("영국");
  expect((await page.getByTestId("feed-card").boundingBox())?.x).toBeCloseTo(before.x, 0);
  const settled = await page.getByTestId("feed-card").boundingBox();
  if (!settled) throw new Error("Settled next card is missing");
  expect(settled.width).toBeCloseTo(before.width, 0);
  expect(settled.height).toBeCloseTo(before.height, 0);
  expect(settled.y).toBeCloseTo(before.y, 0);
  await page.mouse.move(settled.x + settled.width * 0.2, settled.y + 45);
  await page.mouse.down();
  await page.mouse.move(settled.x + settled.width * 0.2 + 120, settled.y + 45, { steps: 8 });
  const returning = await page.evaluate(previousLayerSnapshot);
  expect(returning.currentX).toBeCloseTo(0, 2);
  expect(returning.currentAngle).toBeCloseTo(0, 2);
  expect(returning.previousX).toBeLessThan(-100);
  expect(returning.previousAngle).toBeLessThan(-1);
  expect(returning.above).toBe(true);
  await expect(title).toContainText("영국");
  await page.mouse.up();
  await expect(title).toContainText("비트코인");
});

test("previous arrow returns the old card from the left above a stationary current card", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference", colorScheme: "dark" });
  await page.goto("/feed");
  await page.getByRole("button", { name: "다음 카드", exact: true }).click();
  await expect(page.getByTestId("feed-card-title")).toContainText("영국");
  const frames = await page.evaluate(async () => {
    const current = document.querySelector<HTMLElement>('[data-testid="feed-card"]');
    const previous = document.querySelector<HTMLElement>('[data-testid="feed-card-bitcoin"]');
    const button = document.querySelector<HTMLElement>('[aria-label="이전 카드"]');
    if (!current || !previous || !button) throw new Error("Previous-card controls are missing");
    const result: { title: string; currentX: number; currentScale: number; previousX: number; previousAngle: number; above: boolean }[] = [];
    button.click();
    const start = performance.now();
    while (performance.now() - start < 600) {
      await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
      const currentStyle = getComputedStyle(current);
      const previousStyle = getComputedStyle(previous);
      const a = new DOMMatrixReadOnly(currentStyle.transform);
      const b = new DOMMatrixReadOnly(previousStyle.transform);
      result.push({ title: document.querySelector('[data-testid="feed-card-title"]')?.textContent || "", currentX: a.e, currentScale: Math.hypot(a.a, a.b), previousX: b.e, previousAngle: Math.atan2(b.b, b.a) * 180 / Math.PI, above: Number(previousStyle.zIndex) > Number(currentStyle.zIndex) });
    }
    return result;
  });
  const beforeCommit = frames.filter(frame => frame.title.includes("영국"));
  expect(beforeCommit.length).toBeGreaterThan(2);
  expect(beforeCommit.every(frame => Math.abs(frame.currentX) < 0.1)).toBe(true);
  expect(beforeCommit.some(frame => frame.previousX < -100 && frame.previousAngle < -1 && frame.above)).toBe(true);
  expect(beforeCommit.some(frame => frame.currentScale < 0.99 && frame.previousX > -150)).toBe(true);
  expect(beforeCommit.at(-1)!.previousX).toBeGreaterThan(beforeCommit[0].previousX);
  await expect(page.getByTestId("feed-card-title")).toContainText("비트코인");
  const settled = await page.getByTestId("feed-card").evaluate(element => {
    const matrix = new DOMMatrixReadOnly(getComputedStyle(element).transform);
    return { x: matrix.e, angle: Math.atan2(matrix.b, matrix.a) * 180 / Math.PI, scale: Math.hypot(matrix.a, matrix.b) };
  });
  expect(settled.x).toBeCloseTo(0, 2);
  expect(settled.angle).toBeCloseTo(0, 2);
  expect(settled.scale).toBeCloseTo(1, 2);
});

test("right drag paints the returning article on top and a short reverse drag cancels", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference", colorScheme: "dark" });
  await page.goto("/feed");
  const title = page.getByTestId("feed-card-title");
  await page.getByRole("button", { name: "다음 카드", exact: true }).click();
  await expect(title).toContainText("영국");
  await dragCard(page, 28, 180);
  await expect(page.getByRole("button", { name: "다음 카드", exact: true })).toBeEnabled();
  await expect(title).toContainText("영국");
  const cancelled = await page.evaluate(previousLayerSnapshot);
  expect(cancelled.currentX).toBeCloseTo(0, 2);
  expect(cancelled.currentScale).toBeCloseTo(1, 2);
  expect(cancelled.previousOpacity === 0 || cancelled.previousRight <= 0).toBe(true);
  const bounds = await page.getByTestId("feed-card").boundingBox();
  if (!bounds) throw new Error("Current card is missing");
  const x = bounds.x + bounds.width * 0.1;
  const y = bounds.y + bounds.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 260, y, { steps: 12 });
  const overlap = await page.evaluate(previousLayerSnapshot);
  expect(overlap.currentX).toBeCloseTo(0, 2);
  expect(overlap.currentScale).toBeLessThan(0.99);
  expect(overlap.previousX).toBeLessThan(0);
  expect(overlap.previousAngle).toBeLessThan(-1);
  expect(overlap.previousOpacity).toBe(1);
  expect(overlap.previousText).toContain("비트코인");
  expect(overlap.previousPointerEvents).toBe("none");
  expect(overlap.above).toBe(true);
  expect(overlap.previousOnTop).toBe(true);
  await expect(title).toContainText("영국");
  await page.mouse.up();
  await expect(title).toContainText("비트코인");
  await dragCard(page, 80, 180);
  await expect(page.getByRole("button", { name: "다음 카드", exact: true })).toBeEnabled();
  await expect(title).toContainText("비트코인");
  await expect(page.getByRole("button", { name: "이전 카드", exact: true })).toBeDisabled();
  expect(await page.getByTestId("feed-card").evaluate(element => new DOMMatrixReadOnly(getComputedStyle(element).transform).e)).toBeCloseTo(0, 2);
});

test("changing drag direction through rest swaps the correct returning and next cards", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference", colorScheme: "dark" });
  await page.goto("/feed");
  await page.getByRole("button", { name: "다음 카드", exact: true }).click();
  await expect(page.getByTestId("feed-card-title")).toContainText("영국");
  const bounds = await page.getByTestId("feed-card").boundingBox();
  if (!bounds) throw new Error("Current card is missing");
  const x = bounds.x + bounds.width / 2;
  const y = bounds.y + 45;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 120, y, { steps: 8 });
  expect((await page.evaluate(previousLayerSnapshot)).previousAngle).toBeLessThan(-1);
  await page.mouse.move(x, y, { steps: 8 });
  const atRest = await page.evaluate(previousLayerSnapshot);
  expect(atRest.currentX).toBeCloseTo(0, 2);
  expect(atRest.currentScale).toBeCloseTo(1, 2);
  expect(atRest.previousOpacity).toBe(0);
  await page.mouse.move(x - 120, y, { steps: 8 });
  const forward = await page.evaluate(previousLayerSnapshot);
  expect(forward.currentX).toBeLessThan(-100);
  expect(forward.currentAngle).toBeLessThan(-1);
  expect(forward.previousOpacity).toBe(0);
  await page.mouse.up();
  await expect(page.getByTestId("feed-card-title")).toContainText("조슈아트리");
});

test("feed arrows, swipe and keyboard share the bounded article selection", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "dark" });
  await page.goto("/feed");
  const title = page.getByTestId("feed-card-title");
  const previous = page.getByRole("button", { name: "이전 카드", exact: true });
  const next = page.getByRole("button", { name: "다음 카드", exact: true });
  await expect(title).toContainText("비트코인");
  await expect(previous).toBeDisabled();
  await next.click();
  await expect(title).toContainText("영국");
  await dragCard(page, -140);
  await expect(title).toContainText("조슈아트리");
  await expect(next).toBeEnabled();
  for (const expected of recommendedTitles.slice(3)) {
    await next.click();
    await expect(title).toContainText(expected);
  }
  await expect(next).toBeDisabled();
  await page.keyboard.press("ArrowRight");
  await expect(title).toContainText("로보택시");
  for (const expected of recommendedTitles.slice(0, -1).reverse()) {
    await page.keyboard.press("ArrowLeft");
    await expect(title).toContainText(expected);
  }
  await expect(previous).toBeDisabled();
  await next.click();
  await expect(title).toContainText("영국");
  await page.getByRole("tab", { name: "팔로잉", exact: true }).click();
  await expect(title).toContainText("크루앙빈");
  await expect(previous).toBeDisabled();
  for (const expected of followingTitles.slice(1)) {
    await next.click();
    await expect(title).toContainText(expected);
  }
  await expect(next).toBeDisabled();
  await previous.click();
  await expect(title).toContainText("일식 관광");
  await expect(page.getByRole("button", { name: "이 카드의 기사 읽기" })).toHaveCount(1);
  await page.getByRole("button", { name: "이 카드의 기사 읽기" }).click();
  await expect(page).toHaveURL(/\/stories\/eclipse-flights$/);
  await expect(page.getByRole("heading")).toContainText("일식 관광");
});

test("normal motion moves the outgoing card before selecting the next and ignores repeated input", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference", colorScheme: "dark" });
  await page.goto("/feed?tab=following");
  await expect(page.getByTestId("feed-card-title")).toContainText("크루앙빈");
  const samples = await page.evaluate(async () => {
    const card = document.querySelector<HTMLElement>('[data-testid="feed-card"]');
    const next = document.querySelector<HTMLElement>('[aria-label="다음 카드"]');
    if (!card || !next) throw new Error("Feed controls are missing");
    const initialX = card.getBoundingClientRect().x;
    const frames: { x: number; right: number; title: string; readDisabled: boolean }[] = [];
    next.click();
    const start = performance.now();
    let frame = 0;
    while (performance.now() - start < 900) {
      await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
      const read = document.querySelector<HTMLElement>('[aria-label="이 카드의 기사 읽기"]');
      const rect = card.getBoundingClientRect();
      frames.push({ x: rect.x, right: rect.right, title: document.querySelector('[data-testid="feed-card-title"]')?.textContent || "", readDisabled: read?.getAttribute("aria-disabled") === "true" || read?.matches(":disabled") === true });
      // Bypass Playwright's disabled-button waiting: these are genuinely rapid
      // inputs during the same transition, not queued clicks after it settles.
      if (++frame === 2) {
        next.click(); next.click();
        window.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight" }));
        read?.click();
      }
    }
    return { initialX, frames };
  });
  expect(samples.frames.some(frame => frame.title.includes("크루앙빈") && frame.x < samples.initialX - 60)).toBe(true);
  expect(samples.frames.some(frame => frame.title.includes("크루앙빈") && frame.right <= 0)).toBe(true);
  expect(samples.frames.filter(frame => frame.title.includes("크루앙빈") && frame.x < samples.initialX - 60).every(frame => frame.readDisabled)).toBe(true);
  await expect(page).toHaveURL(/\/feed\?tab=following$/);
  await expect(page.getByTestId("feed-card-title")).toContainText("조슈아트리");
  await expect(page.getByRole("button", { name: "이 카드의 기사 읽기" })).toBeEnabled();
  await dragCard(page, 140);
  await expect(page.getByTestId("feed-card-title")).toContainText("크루앙빈");
  await expect(page.getByRole("button", { name: "이전 카드", exact: true })).toBeDisabled();
});

test("keyboard cannot open the outgoing article while cards are sliding", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference", colorScheme: "dark" });
  await page.goto("/feed?tab=following");
  const read = page.getByRole("button", { name: "이 카드의 기사 읽기" });
  await expect(read).toBeEnabled();
  await read.focus();
  await page.keyboard.press("ArrowRight");
  await expect(read).toBeDisabled();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/feed\?tab=following$/);
  await expect(page.getByTestId("feed-card-title")).toContainText("조슈아트리");
  await expect(read).toBeEnabled();
  await read.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/stories\/joshua-tree$/);
});

test("a short slow drag returns to the same card", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference", colorScheme: "dark" });
  await page.goto("/feed?tab=following");
  const title = page.getByTestId("feed-card-title");
  await expect(title).toContainText("크루앙빈");
  const original = await page.getByTestId("feed-card").boundingBox();
  if (!original) throw new Error("Feed card is missing");
  await dragCard(page, -28, 180);
  await expect(title).toContainText("크루앙빈");
  await expect.poll(async () => (await page.getByTestId("feed-card").boundingBox())?.x).toBeCloseTo(original.x, 0);
  await expect.poll(() => page.getByTestId("feed-card").evaluate(element => {
    const matrix = new DOMMatrixReadOnly(getComputedStyle(element).transform);
    return Math.atan2(matrix.b, matrix.a) * 180 / Math.PI;
  })).toBeCloseTo(0, 2);
});

test("reduced motion keeps cards upright during a horizontal drag", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "dark" });
  await page.goto("/feed");
  const card = page.getByTestId("feed-card");
  await expect(page.getByTestId("feed-card-title")).toContainText("비트코인");
  const bounds = await card.boundingBox();
  if (!bounds) throw new Error("Feed card is missing");
  const x = bounds.x + bounds.width * 0.8;
  const y = bounds.y + 45;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 120, y, { steps: 8 });
  const transform = await card.evaluate(element => {
    const matrix = new DOMMatrixReadOnly(getComputedStyle(element).transform);
    return { angle: Math.atan2(matrix.b, matrix.a) * 180 / Math.PI, x: matrix.e };
  });
  expect(transform.angle).toBeCloseTo(0, 2);
  expect(transform.x).toBeLessThan(-100);
  await page.mouse.up();
  await expect(page.getByTestId("feed-card-title")).toContainText("영국");
  await page.getByRole("button", { name: "이전 카드", exact: true }).click();
  await expect(page.getByRole("button", { name: "다음 카드", exact: true })).toBeEnabled();
  await expect(page.getByTestId("feed-card-title")).toContainText("비트코인");
  await page.getByRole("button", { name: "다음 카드", exact: true }).click();
  await expect(page.getByTestId("feed-card-title")).toContainText("영국");
  await page.mouse.move(bounds.x + bounds.width * 0.2, y);
  await page.mouse.down();
  await page.mouse.move(bounds.x + bounds.width * 0.2 + 120, y, { steps: 8 });
  const returning = await page.evaluate(previousLayerSnapshot);
  expect(returning.currentX).toBeCloseTo(0, 2);
  expect(returning.currentScale).toBeCloseTo(1, 2);
  expect(returning.previousAngle).toBeCloseTo(0, 2);
  expect(returning.previousX).toBeLessThan(0);
  await page.mouse.up();
  await expect(page.getByTestId("feed-card-title")).toContainText("비트코인");
});

test("releasing a vertical drag outside the viewport does not leave a hover-driven card gesture", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference", colorScheme: "dark" });
  await page.goto("/feed");
  await expect(page.getByTestId("feed-card-title")).toContainText("비트코인");
  const viewport = await page.getByTestId("feed-card-viewport").boundingBox();
  if (!viewport) throw new Error("Feed viewport is missing");
  const x = viewport.x + 150;
  const insideY = viewport.y + viewport.height - 8;
  const outsideY = Math.min(790, viewport.y + viewport.height + 85);
  await page.mouse.move(x, insideY);
  await page.mouse.down();
  await page.mouse.move(x, outsideY, { steps: 8 });
  await page.mouse.up();
  await page.mouse.move(x + 30, insideY);
  await page.waitForTimeout(50);
  await expect.poll(() => page.getByTestId("feed-card").evaluate(element => new DOMMatrixReadOnly(getComputedStyle(element).transform).e)).toBeCloseTo(0, 2);
  await expect(page.getByTestId("feed-card-title")).toContainText("비트코인");
  await expect(page.getByRole("button", { name: "다음 카드", exact: true })).toBeEnabled();
});

for (const input of ["mouse", "touch"] as const) for (const direction of ["next", "previous"] as const) {
  test(`slow ${input} ${direction} responds from the first 8px and works from every card region`, async ({ page }) => {
    test.setTimeout(60_000);
    await page.emulateMedia({ reducedMotion: "no-preference", colorScheme: "dark" });
    const session = await page.context().newCDPSession(page);
    const cases = [
      ...[8, 16, 24, 40, 60, 120].map(distance => ({ origin: "title", distance })),
      ...["image", "body", "read"].map(origin => ({ origin, distance: 70 })),
    ];
    for (const item of cases) {
      await page.goto("/feed");
      const title = page.getByTestId("feed-card-title");
      await expect(title).toContainText("비트코인");
      if (direction === "previous") {
        await page.getByRole("button", { name: "다음 카드", exact: true }).click();
        await expect(title).toContainText("영국");
      }
      const card = page.getByTestId("feed-card");
      await expect(card).toBeVisible();
      const bounds = await card.boundingBox();
      const read = await page.getByRole("button", { name: "이 카드의 기사 읽기" }).boundingBox();
      if (!bounds || !read) throw new Error("Slow-drag controls are missing");
      const x = bounds.x + bounds.width / 2;
      const y = item.origin === "title" ? bounds.y + 45 : item.origin === "image" ? bounds.y + 145 : item.origin === "body" ? read.y - 24 : read.y + read.height / 2;
      if (input === "mouse") { await page.mouse.move(x, y); await page.mouse.down(); }
      else await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
      for (let step = 1; step <= 6; step++) {
        await page.waitForTimeout(200);
        const dx = (direction === "next" ? -1 : 1) * item.distance * step / 6;
        if (input === "mouse") await page.mouse.move(x + dx, y);
        else await session.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x + dx, y }] });
      }
      // CDP touch dispatch can precede Reanimated's paint by one frame.
      await page.waitForTimeout(50);
      const held = await page.evaluate(() => {
        const current = document.querySelector<HTMLElement>('[data-testid="feed-card"]');
        const previous = document.querySelector<HTMLElement>('[data-testid="feed-card-bitcoin"]');
        if (!current) throw new Error("Dragged card disappeared");
        const matrix = new DOMMatrixReadOnly(getComputedStyle(current).transform);
        return { currentX: matrix.e, currentScale: Math.hypot(matrix.a, matrix.b), previousRight: previous?.getBoundingClientRect().right ?? 0, previousOpacity: previous ? Number(getComputedStyle(previous).opacity) : 0 };
      });
      const label = `${input} ${direction} ${item.origin} ${item.distance}px`;
      if (direction === "next") expect(held.currentX, label).toBeCloseTo(-item.distance, 0);
      else {
        expect(held.currentX, label).toBeCloseTo(0, 2);
        expect(held.previousRight, label).toBeGreaterThan(0);
        expect(held.previousOpacity, label).toBe(1);
        expect(held.currentScale, label).toBeLessThan(1);
      }
      await expect(title).toContainText(direction === "next" ? "비트코인" : "영국");
      if (input === "mouse") await page.mouse.up();
      else await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      const committed = item.distance >= 60;
      await expect(title).toContainText(direction === "next" ? committed ? "영국" : "비트코인" : committed ? "비트코인" : "영국");
      await expect(page.getByRole("button", { name: "다음 카드", exact: true })).toBeEnabled();
      await expect(page).toHaveURL(/\/feed$/);
    }
    // Dragging from Read must not open an article, but an ordinary tap still must.
    const readButton = page.getByRole("button", { name: "이 카드의 기사 읽기" });
    if (input === "mouse") await readButton.click();
    else {
      const bounds = await readButton.boundingBox();
      if (!bounds) throw new Error("Read control is missing after a drag");
      const touch = { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };
      await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [touch] });
      await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    }
    await expect(page).toHaveURL(direction === "next" ? /\/stories\/england-medication$/ : /\/stories\/bitcoin$/);
  });
}

test("world and search open the matching source article without extra sample headings", async ({ page }) => {
  await page.goto("/?view=world");
  await expect(page.getByText("주요 뉴스", { exact: true })).toBeVisible();
  await expect(page.getByText("세계의 오늘", { exact: true })).toHaveCount(0);
  await page.getByRole("link", { name: "일론 머스크, ‘테슬라 로보택시 8월 8일 공개’ 발표 읽기" }).click();
  await expect(page).toHaveURL(/\/stories\/tesla-robotaxi$/);
  await expect(page.getByRole("heading")).toContainText("로보택시");
  await page.goto("/search");
  await expect(page.getByText("인기 검색어", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "충전소", exact: true })).toBeVisible();
  await page.getByRole("textbox", { name: "뉴스 검색" }).fill("테슬라");
  await expect(page.getByText("검색 결과 1개", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: /로보택시/ }).click();
  await expect(page).toHaveURL(/\/stories\/tesla-robotaxi$/);
  await page.goto("/search");
  await page.getByRole("button", { name: "응급", exact: true }).click();
  await expect(page.getByText("검색 결과가 없습니다.", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "검색어 지우기" }).click();
  await expect(page.getByText("인기 검색어", { exact: true })).toBeVisible();
});

test("mobile touch advances horizontally while vertical touch keeps the article", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 320, height: 812 }, isMobile: true, hasTouch: true, colorScheme: "dark", reducedMotion: "reduce" });
  const page = await context.newPage();
  await page.goto("http://127.0.0.1:8780/feed?tab=following");
  const title = page.getByTestId("feed-card-title");
  await expect(title).toContainText("크루앙빈");
  const card = await page.getByTestId("feed-card").boundingBox();
  if (!card) throw new Error("Feed card is missing");
  const session = await context.newCDPSession(page);
  const x = card.x + card.width * 0.75;
  const y = card.y + 70;
  await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
  for (let i = 1; i <= 10; i++) await session.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x - i * 10, y }] });
  await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await expect(title).toContainText("조슈아트리");
  await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y: y + 100 }] });
  for (let i = 1; i <= 8; i++) await session.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: y + 100 - i * 8 }] });
  await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await expect(title).toContainText("조슈아트리");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await context.close();
});
