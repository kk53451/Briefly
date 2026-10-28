import { expect, test } from "@playwright/test";

const sheetY = (page: import("@playwright/test").Page) => page.getByTestId("preview-sheet").evaluate((el) => new DOMMatrixReadOnly(getComputedStyle(el).transform).m42);

test("player prototype expands continuously, keeps audio and preserves exact seeking", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/motion-preview");
  await expect(page.getByRole("button", { name: "시안 재생", exact: true })).toBeEnabled();
  await expect(page.getByRole("slider", { name: "재생 위치" })).toHaveCount(0);
  await page.getByRole("button", { name: "미니 플레이어 펼치기" }).click();
  await expect.poll(() => sheetY(page)).toBeCloseTo(0, 1);
  await page.getByRole("button", { name: "시안 재생", exact: true }).click();
  const slider = page.getByRole("slider", { name: "재생 위치" });
  await expect.poll(async () => Number(await slider.inputValue())).toBeGreaterThan(0.4);
  await slider.focus(); await page.keyboard.press("End");
  await expect(page.getByTestId("preview-issue-title")).toHaveText("도시의 빈 공간을 다시 읽기");
  await slider.focus(); await page.keyboard.press("Home");
  await expect.poll(async () => Number(await slider.inputValue())).toBeLessThan(5);
  const resume = page.getByRole("button", { name: "시안 재생", exact: true });
  if (await resume.count()) await resume.click();
  await page.getByRole("button", { name: "플레이어 접기", exact: true }).click();
  await expect.poll(() => sheetY(page)).toBeGreaterThan(300);
  await expect(page.getByRole("button", { name: "시안 일시정지", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "시안 일시정지", exact: true }).click();
  await page.getByRole("button", { name: "이전 화면으로 돌아가기", exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
  // The prototype no longer adds its legacy mini controls to kit screens.
  await expect(page.getByTestId("player-sheet")).toHaveCSS("opacity", "0");
  await expect(page.getByRole("link", { name: "홈", exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test("handle drag has bounded resistance, can be regrabbed and settles after resizing", async ({ page }) => {
  await page.goto("/motion-preview");
  await expect(page.getByRole("button", { name: "시안 재생", exact: true })).toBeEnabled();
  const collapsed = await sheetY(page);
  let box = (await page.getByTestId("preview-handle").boundingBox())!;
  const x = box.x + box.width / 2;
  await page.mouse.move(x, box.y + 16); await page.mouse.down();
  await page.mouse.move(x, box.y + 56, { steps: 8 });
  const resisted = await sheetY(page);
  expect(resisted).toBeGreaterThan(collapsed);
  expect(resisted - collapsed).toBeLessThan(40);
  await page.mouse.move(x, 70, { steps: 20 }); await page.mouse.up();
  await expect.poll(() => sheetY(page)).toBeCloseTo(0, 1);
  // Release toward closed, then catch the spring where it currently is.
  box = (await page.getByTestId("preview-handle").boundingBox())!;
  await page.mouse.move(x, box.y + 16); await page.mouse.down();
  await page.mouse.move(x, 350, { steps: 5 }); await page.mouse.up();
  // Catch the slow tail of the moving spring; targeting a fast 36px handle
  // through several automation round trips can miss the hit area entirely.
  await expect.poll(() => sheetY(page), { intervals: [16] }).toBeGreaterThan(collapsed - 30);
  box = (await page.getByTestId("preview-handle").boundingBox())!;
  await page.mouse.move(x, box.y + 16); await page.mouse.down();
  const caught = await sheetY(page);
  await page.mouse.move(x, box.y - 34, { steps: 8 });
  const moved = await sheetY(page);
  expect(Math.abs(moved - caught)).toBeLessThan(85);
  // An in-flight gesture must not restore an obsolete screen dimension on release.
  await page.setViewportSize({ width: 430, height: 740 });
  await page.mouse.up();
  const resizedHeight = (await page.getByTestId("motion-preview").boundingBox())!.height;
  await expect.poll(() => sheetY(page)).toBeCloseTo(resizedHeight - 104, 1);
  await page.getByRole("button", { name: /^플레이어 (접기|펼치기)$/ }).click();
  await expect.poll(() => sheetY(page)).toBeCloseTo(0, 1);
  await page.keyboard.press("Escape");
  await expect.poll(() => sheetY(page)).toBeCloseTo(resizedHeight - 104, 1);
  await page.getByRole("button", { name: "이전 화면으로 돌아가기", exact: true }).click();
  await page.getByRole("link", { name: "프로필", exact: true }).click();
  await expect(page).toHaveURL(/settings$/);
});

test("reduced motion and compact viewport retain buttons, Escape and transcript scrolling", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 667, height: 375 });
  await page.goto("/motion-preview");
  await expect(page.getByRole("button", { name: "시안 재생", exact: true })).toBeEnabled();
  await page.getByRole("button", { name: "플레이어 펼치기", exact: true }).click();
  await expect.poll(() => sheetY(page)).toBe(0);
  await page.getByRole("button", { name: "시안에서 읽기로 돌아가기" }).scrollIntoViewIfNeeded();
  await page.getByRole("button", { name: "시안에서 읽기로 돌아가기" }).click();
  await expect.poll(() => sheetY(page)).toBeGreaterThan(100);
  await page.getByRole("button", { name: "플레이어 펼치기", exact: true }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "플레이어 펼치기", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "플레이어 펼치기", exact: true })).toBeFocused();
});
