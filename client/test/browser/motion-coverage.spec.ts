import { expect, test, type Locator } from "@playwright/test";

// Sample the actual painted frames, including the interval before React commits.
// Keeping the original node also detects an accidental remount of the subtree.
async function framesAfterClick(button: Locator, selector: string) {
  return button.evaluate(async (element, targetSelector) => {
    const target = document.querySelector(targetSelector)!;
    const frames: { opacity: number; x: number; y: number; top: number; connected: boolean }[] = [];
    const start = performance.now();
    (element as HTMLElement).click();
    await new Promise<void>(resolve => {
      const sample = () => {
        const style = getComputedStyle(target);
        const matrix = new DOMMatrixReadOnly(style.transform);
        frames.push({ opacity: Number(style.opacity), x: matrix.m41, y: matrix.m42, top: target.getBoundingClientRect().top, connected: target.isConnected });
        if (performance.now() - start < 500) requestAnimationFrame(sample);
        else resolve();
      };
      requestAnimationFrame(sample);
    });
    return frames;
  }, selector);
}

test.use({ reducedMotion: "no-preference" });

test("same-route home content animates without moving or remounting the route", async ({ page }) => {
  await page.goto("/");
  const content = page.getByTestId("home-content-motion");
  await expect(content).toHaveCSS("opacity", "1");
  const screen = await page.getByTestId("screen-transition").elementHandle();
  const frames = await framesAfterClick(page.getByRole("button", { name: "그리드로 보기" }), '[data-testid="home-content-motion"]');
  expect(frames.some(frame => frame.opacity > 0.65 && frame.opacity < 0.99)).toBe(true);
  expect(frames.every(frame => frame.connected)).toBe(true);
  expect(frames.at(-1)).toMatchObject({ opacity: 1, y: 0 });
  expect(await screen!.evaluate(el => el === document.querySelector('[data-testid="screen-transition"]'))).toBe(true);
  await expect(page).toHaveURL(/view=grid/);
  await page.getByRole("tab", { name: "세계 뉴스" }).click();
  await expect(page.getByTestId("home-category-page-world")).toHaveCSS("opacity", "1");
  await expect.poll(() => page.getByTestId("screen-transition").evaluate(el => new DOMMatrixReadOnly(getComputedStyle(el).transform).m41)).toBe(0);
  await expect(page).toHaveURL(/view=world/);
  await expect(page.getByRole("tab", { name: "세계 뉴스" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByTestId("home-category-page-world").getByRole("link", { name: /테슬라/ }).first()).toBeVisible();
});

test("search keeps its input and focus across result modes and query edits", async ({ page }) => {
  await page.goto("/search");
  const input = page.getByRole("textbox", { name: "뉴스 검색" });
  const original = await input.elementHandle();
  await input.focus();
  for (const query of ["비", "비트", "비트코인", "없는검색어xyz", ""]) {
    await input.fill(query);
    await expect(input).toBeFocused();
    await expect(input).toHaveValue(query);
    expect(await original!.evaluate(el => el === document.activeElement)).toBe(true);
    await expect(page.getByTestId("search-content-motion")).toHaveCSS("opacity", "1");
  }
  await expect(page.getByText("인기 검색어", { exact: true })).toBeVisible();
  await input.fill("비트");
  await expect(page.getByTestId("search-content-motion")).toHaveCSS("opacity", "1");
  await input.pressSequentially("코인", { delay: 30 });
  await expect(page.getByTestId("search-content-motion")).toHaveCSS("opacity", "1");
  await expect(input).toBeFocused();
});

test("switch thumb has intermediate frames, settles after rapid toggles and obeys live reduced motion", async ({ page }) => {
  await page.goto("/notification-settings");
  const toggle = page.getByRole("switch").first();
  await expect(toggle).toBeEnabled();
  const initial = await toggle.getAttribute("aria-checked") === "true";
  const selector = '[role="switch"] > div > div';
  const frames = await framesAfterClick(toggle, selector);
  expect(frames.some(frame => frame.x > 0.2 && frame.x < 19.8)).toBe(true);
  expect(frames.at(-1)!.x).toBe(initial ? 0 : 20);
  await toggle.evaluate(async el => {
    for (let index = 0; index < 3; index++) {
      (el as HTMLElement).click();
      await new Promise(resolve => setTimeout(resolve, 30));
    }
  });
  await expect(toggle).toHaveAttribute("aria-checked", String(initial));
  const thumb = page.locator(selector).first();
  await expect.poll(() => thumb.evaluate(el => new DOMMatrixReadOnly(getComputedStyle(el).transform).m41)).toBe(initial ? 20 : 0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const reduced = await framesAfterClick(toggle, selector);
  expect(reduced.every(frame => frame.x === 0 || frame.x === 20)).toBe(true);
  expect(reduced.at(-1)!.x).toBe(initial ? 0 : 20);
});

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test(`reading sheet reopens and closed font choices cannot receive focus (${reducedMotion})`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    await page.goto("/playlist");
    for (let repeat = 0; repeat < 2; repeat++) {
      await page.getByRole("button", { name: "읽기 설정", exact: true }).click();
      const fonts = page.getByRole("button", { name: "본문 글꼴 선택" });
      await expect(fonts).toBeVisible();
      await fonts.click();
      await page.getByRole("button", { name: "명조", exact: true }).click();
      await expect(fonts).toBeFocused();
      await expect(page.getByRole("button", { name: "명조", exact: true })).toHaveCount(0);
      await page.keyboard.press("Tab");
      await expect(page.getByRole("switch", { name: "기본 글자 크기 사용" })).toBeFocused();
      await page.getByRole("button", { name: "읽기 설정 닫기" }).click({ position: { x: 10, y: 10 } });
      await expect(fonts).toHaveCount(0);
    }
  });
}

test("playlist reorder paints intermediate positions and deletion persists", async ({ page }) => {
  await page.goto("/playlist");
  const row = page.getByTestId("playlist-row-katherine");
  const originalTop = (await row.boundingBox())!.y;
  await page.getByRole("button", { name: "자폐와 함께 걷는 캐서린 메이 순서 변경" }).click();
  const frames = await framesAfterClick(page.getByRole("button", { name: "위로 이동", exact: true }), '[data-testid="playlist-row-katherine"]');
  const finalTop = (await row.boundingBox())!.y;
  expect(originalTop - finalTop).toBeCloseTo(68, 0);
  expect(frames.some(frame => frame.top > finalTop + 1 && frame.top < originalTop - 1)).toBe(true);
  expect(frames.every(frame => frame.connected)).toBe(true);
  await page.getByRole("button", { name: "자폐와 함께 걷는 캐서린 메이 선택" }).click();
  await expect(page.getByTestId("playlist-current-title")).toHaveCSS("opacity", "1");
  await expect(page.getByTestId("playlist-current-title")).toHaveText("자폐와 함께 걷는 캐서린 메이");
  await page.getByRole("button", { name: "구토가 무서운 레이디호크 목록에서 삭제" }).click();
  await expect(page.getByTestId("playlist-row-ladyhawke")).toHaveCount(0);
  const expected = ["katherine", "mccartney", "chelsea", "susan", "sweetheart"];
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("briefly-podcast-playlist-v2") ?? "null"))).toEqual(expected);
  await page.reload();
  await expect.poll(() => page.locator('[data-testid^="playlist-row-"]').evaluateAll(nodes => nodes.map(node => node.getAttribute("data-testid")!.replace("playlist-row-", "")))).toEqual(expected);
});

test("live reduced motion settles same-route content and keeps subsequent changes immediate", async ({ page }) => {
  await page.goto("/feed");
  await page.getByRole("tab", { name: "팔로잉", exact: true }).click();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.getByTestId("feed-content-motion")).toHaveCSS("opacity", "1");
  const frames = await framesAfterClick(page.getByRole("tab", { name: "추천", exact: true }), '[data-testid="feed-content-motion"]');
  expect(frames.every(frame => frame.opacity === 1 && frame.y === 0)).toBe(true);
  await expect(page.getByTestId("feed-card-title")).toContainText("비트코인");
  await expect(page.getByRole("tab", { name: "추천", exact: true })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("tab", { name: "팔로잉", exact: true })).toHaveAttribute("aria-selected", "false");
});
