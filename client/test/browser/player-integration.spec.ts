import { expect, test } from "@playwright/test";

const sheetY = (page: import("@playwright/test").Page) => page.getByTestId("player-sheet").evaluate((el) => new DOMMatrixReadOnly(getComputedStyle(el).transform).m42);

test("one player retains reader state, cover identity, audio and browser history", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/issues/music");
  await expect(page.getByRole("button", { name: "이 구간 듣기", exact: true })).toBeEnabled();
  const reader = await page.getByTestId("reader-scroll").elementHandle();
  const cover = await page.getByTestId("player-cover").elementHandle();
  await page.getByRole("button", { name: "출처 보기" }).click();
  await page.getByRole("button", { name: "이 구간 듣기", exact: true }).click();
  await expect(page).toHaveURL(/\/player$/);
  await expect(page).toHaveTitle("듣기 · 오늘을 다시 읽다 · Briefly");
  await expect.poll(() => sheetY(page)).toBeCloseTo(0, 1);
  expect(await cover!.evaluate((el) => el === document.querySelector('[data-testid="player-cover"]'))).toBe(true);
  expect(await reader!.evaluate((el) => el.isConnected)).toBe(true);
  const scroll = await reader!.evaluate((el) => el.scrollTop);
  const slider = page.getByRole("slider", { name: "재생 위치" });
  await expect.poll(async () => Number(await slider.inputValue())).toBeGreaterThan(51.5);
  await page.getByRole("button", { name: "플레이어 접기", exact: true }).click();
  await expect(page).toHaveURL(/\/issues\/music$/);
  await expect(page.getByRole("button", { name: "출처 보기" })).toHaveAttribute("aria-expanded", "true");
  expect(await reader!.evaluate((el) => el.scrollTop)).toBeCloseTo(scroll, 0);
  await expect(page.getByRole("button", { name: "미니 플레이어 일시정지" })).toBeVisible();
  await page.getByRole("link", { name: "전체 플레이어 열기" }).click();
  await expect(page).toHaveURL(/\/player$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/issues\/music$/);
  await page.goForward();
  await expect(page).toHaveURL(/\/player$/);
  await expect.poll(() => sheetY(page)).toBeCloseTo(0, 1);
  await page.getByRole("button", { name: "일시정지", exact: true }).click();
  await page.getByRole("link", { name: "같은 이슈 읽기" }).click();
  await expect(page).toHaveURL(/\/issues\/music$/);
  expect(errors).toEqual([]);
});

test("direct player entry, reload, Escape fallback and chapter return keep routes consistent", async ({ page }) => {
  await page.goto("/player");
  await expect(page.getByRole("button", { name: "재생", exact: true })).toBeEnabled();
  await expect.poll(() => sheetY(page)).toBe(0);
  await page.reload();
  await expect(page.getByRole("button", { name: "재생", exact: true })).toBeEnabled();
  const slider = page.getByRole("slider", { name: "재생 위치" });
  await slider.focus(); await page.keyboard.press("End");
  await expect(page.getByTestId("player-issue-title")).toHaveText("도시의 빈 공간을 다시 읽기");
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/\/issues\/city$/);
  await expect(page.getByRole("button", { name: "플레이어 펼치기", exact: true })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/player$/);
  await expect(page.getByRole("navigation", { name: "주요 메뉴" })).toHaveCount(0);
  await page.getByRole("link", { name: "같은 이슈 읽기", exact: true }).click();
  await expect(page).toHaveURL(/\/issues\/city$/);
  const height = (await page.getByTestId("player-frame").boundingBox())!.height;
  await expect.poll(() => sheetY(page)).toBeCloseTo(height - 104, 1);
});

test("global handle changes URL once, regrabs current position and cancels on route change", async ({ page }) => {
  await page.goto("/player");
  await expect(page.getByRole("button", { name: "재생", exact: true })).toBeEnabled();
  await page.getByRole("button", { name: "플레이어 접기", exact: true }).click();
  await expect(page).toHaveURL(/\/issues\/seat$/);
  const collapsed = (await page.getByTestId("player-frame").boundingBox())!.height - 104;
  await expect.poll(() => sheetY(page)).toBeCloseTo(collapsed, 1);
  let box = (await page.getByTestId("player-handle").boundingBox())!;
  const x = box.x + box.width / 2;
  await page.mouse.move(x, box.y + 16); await page.mouse.down();
  await page.mouse.move(x, box.y + 56, { steps: 8 });
  expect(await sheetY(page)).toBeGreaterThan(collapsed);
  expect((await sheetY(page)) - collapsed).toBeLessThan(40);
  await page.mouse.move(x, box.y + 16 - collapsed / 2, { steps: 12 });
  // At the crossing, the title and mini timeline must not paint over the cover.
  await expect(page.getByTestId("player-title")).toHaveCSS("opacity", "0");
  await expect(page.getByTestId("player-mini-progress")).toHaveCSS("opacity", "0");
  await page.mouse.move(x, 70, { steps: 20 }); await page.mouse.up();
  await expect(page).toHaveURL(/\/player$/);
  await expect.poll(() => sheetY(page)).toBeCloseTo(0, 1);
  await expect(page.getByTestId("player-title")).toHaveCSS("opacity", "1");
  box = (await page.getByTestId("player-handle").boundingBox())!;
  await page.mouse.move(x, box.y + 16); await page.mouse.down();
  await page.mouse.move(x, 350, { steps: 5 }); await page.mouse.up();
  await expect(page).toHaveURL(/\/issues\/seat$/);
  await expect.poll(() => sheetY(page), { intervals: [16] }).toBeGreaterThan(collapsed - 30);
  box = (await page.getByTestId("player-handle").boundingBox())!;
  await page.mouse.move(x, box.y + 16); await page.mouse.down();
  const caught = await sheetY(page);
  await page.mouse.move(x, box.y - 34, { steps: 8 });
  expect(Math.abs((await sheetY(page)) - caught)).toBeLessThan(85);
  // A route change while the pointer is down invalidates that gesture's release.
  await page.getByRole("button", { name: "이전 화면으로 돌아가기", exact: true }).focus();
  await page.keyboard.press("Enter");
  await page.mouse.up();
  await expect(page).toHaveURL(/\/$/);
  // Kit routes keep the audio provider but deliberately suppress its legacy sheet.
  await expect(page.getByTestId("player-sheet")).toHaveCSS("opacity", "0");
  await expect(page.getByRole("link", { name: "홈", exact: true })).toBeVisible();
});

test("compact reduced-motion player keeps controls and scrolling reachable", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 667, height: 375 });
  await page.goto("/player");
  await expect(page.getByRole("button", { name: "재생", exact: true })).toBeEnabled();
  await expect.poll(() => sheetY(page)).toBe(0);
  await page.getByRole("link", { name: "같은 이슈 읽기" }).click();
  await expect(page).toHaveURL(/\/issues\/seat$/);
  await page.getByRole("link", { name: "전체 플레이어 열기" }).click();
  await expect.poll(() => sheetY(page)).toBe(0);
  await page.setViewportSize({ width: 375, height: 812 });
  await expect.poll(() => sheetY(page)).toBe(0);
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/\/issues\/seat$/);
});
