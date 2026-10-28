import { expect, test } from "@playwright/test";

test("press feedback releases cleanly and route motion settles after rapid navigation", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/settings");
  const light = page.getByRole("button", { name: "라이트", exact: true });
  await expect(light).toBeEnabled();
  const box = (await light.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await expect.poll(() => light.evaluate((el) => new DOMMatrixReadOnly(getComputedStyle(el).transform).a)).toBeLessThan(0.99);
  // Releasing outside must not leave a stuck pressed transform or select the button.
  await page.mouse.move(1, 1);
  await page.mouse.up();
  await expect.poll(() => light.evaluate((el) => new DOMMatrixReadOnly(getComputedStyle(el).transform).a)).toBeCloseTo(1, 3);
  for (const name of ["피드", "팟캐스트", "홈", "프로필"]) {
    await page.getByRole("link", { name, exact: true }).click();
  }
  await expect(page).toHaveURL(/\/settings$/);
  const screen = page.getByTestId("screen-transition");
  await expect(screen).toHaveCSS("opacity", "1");
  await expect.poll(() => screen.evaluate((el) => new DOMMatrixReadOnly(getComputedStyle(el).transform).m41)).toBe(0);
  await light.focus();
  await expect(light).toHaveCSS("outline-width", "2px");
  await page.keyboard.press("Enter");
  await expect(light).toHaveAttribute("aria-pressed", "true");
  expect(errors).toEqual([]);
});

test("reduced motion changes live and disclosure remains operable", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/settings");
  const light = page.getByRole("button", { name: "라이트", exact: true });
  await expect(light).toBeEnabled();
  const box = (await light.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await expect.poll(() => light.evaluate((el) => new DOMMatrixReadOnly(getComputedStyle(el).transform).a)).toBeLessThan(0.99);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(() => light.evaluate((el) => new DOMMatrixReadOnly(getComputedStyle(el).transform).a)).toBe(1);
  await page.mouse.up();
  // The archived issue list is a direct route, not a main navigation tab.
  await page.goto("/issues");
  await page.getByRole("link", { name: "자리 하나를 바꾸는 일", exact: true }).click();
  const source = page.getByRole("button", { name: "출처 보기" });
  await source.click();
  await expect(source).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByText("이슈의 출처", { exact: true })).toBeVisible();
  await source.click();
  await expect(source).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByText("이슈의 출처", { exact: true })).not.toBeInViewport();
  await expect(page.getByTestId("screen-transition")).toHaveCSS("opacity", "1");
});

test("motion never hides the article in JavaScript-free HTML", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  try {
    const page = await context.newPage();
    await page.goto("http://127.0.0.1:8780/issues/music");
    await expect(page.getByText("음악이 공간의 분위기가 되는 순간", { exact: true })).toBeVisible();
    await expect(page.getByTestId("screen-transition")).toHaveCSS("opacity", "1");
    await expect(page.getByTestId("player-sheet")).toHaveCSS("opacity", "0");
  } finally {
    await context.close();
  }
});
