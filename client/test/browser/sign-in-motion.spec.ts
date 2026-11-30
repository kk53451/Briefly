import { expect, test } from "@playwright/test";

test.use({ colorScheme: "dark", reducedMotion: "no-preference" });

test("loading circle slides out and the completion circle presses uniformly then returns to its original size", async ({ page }) => {
  await page.goto("/sign-in?preview=motion");
  const button = page.getByTestId("sign-in-button");
  const before = await button.boundingBox();
  await page.getByRole("button", { name: "로그인", exact: true }).click();
  const samples = await page.evaluate(async () => {
    const slide: number[] = [], press: { x: number; y: number; offsetY: number; opacity: number }[] = [];
    const until = performance.now() + 2300;
    await new Promise<void>(resolve => {
      function frame() {
        const spinner = document.querySelector('[data-testid="sign-in-spinner-slide"]');
        if (spinner) slide.push(new DOMMatrixReadOnly(getComputedStyle(spinner).transform).m41);
        const mark = document.querySelector('[data-testid="sign-in-completion-press"]');
        if (mark) {
          const matrix = new DOMMatrixReadOnly(getComputedStyle(mark).transform);
          press.push({ x: matrix.m11, y: matrix.m22, offsetY: matrix.m42, opacity: Number(getComputedStyle(mark).opacity) });
        }
        if (performance.now() < until) requestAnimationFrame(frame);
        else resolve();
      }
      requestAnimationFrame(frame);
    });
    return { slide, press };
  });
  expect(Math.max(...samples.slide)).toBeGreaterThan(12);
  expect(samples.slide.at(-1)).toBeCloseTo(0, 1);
  expect(Math.min(...samples.press.map(frame => frame.x))).toBeLessThan(0.94);
  expect(Math.max(...samples.press.map(frame => Math.abs(frame.x - frame.y)))).toBeLessThan(0.001);
  expect(samples.press.every(frame => frame.offsetY === 0 && frame.x <= 1)).toBe(true);
  expect(Math.min(...samples.press.map(frame => frame.opacity))).toBeLessThan(0.95);
  expect(samples.press.at(-1)?.x).toBeCloseTo(1, 2);
  await expect.poll(() => new URL(page.url()).pathname).toBe("/");
  expect(before?.height).toBe(48);
});

test("keyboard submission shares the button request and busy guard", async ({ page }) => {
  await page.goto("/sign-in?preview=motion");
  const password = page.getByLabel("비밀번호", { exact: true });
  await password.press("Enter");
  await expect(page.getByRole("button", { name: "로그인 중", exact: true })).toBeDisabled();
  await password.press("Enter");
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(page.getByTestId("sign-in-ready-mark")).toHaveCSS("opacity", "1");
  await expect.poll(() => new URL(page.url()).pathname).toBe("/");
});

test("loading display is prepared before the tap and reused without moving the form", async ({ page }) => {
  await page.goto("/sign-in?preview=motion");
  const spinner = page.getByTestId("sign-in-spinner");
  await expect(spinner).toHaveCount(1);
  const prepared = await spinner.elementHandle();
  const email = await page.getByLabel("이메일", { exact: true }).boundingBox();
  const loading = page.getByTestId("sign-in-loading");
  await expect(loading).toHaveCSS("opacity", "0");
  await page.getByRole("button", { name: "로그인", exact: true }).click();
  await expect(page.getByRole("button", { name: "로그인 중", exact: true })).toBeDisabled();
  await expect(loading).toHaveCSS("opacity", "1");
  expect(await prepared!.evaluate(node => node.isConnected)).toBe(true);
  expect(await page.getByLabel("이메일", { exact: true }).boundingBox()).toEqual(email);
  await expect(page.getByTestId("sign-in-ready-mark")).toHaveCSS("opacity", "1");
  await expect.poll(() => new URL(page.url()).pathname).toBe("/");
});

test("explicit login preview rotates, draws the shared check and opens home without authenticating", async ({ page }) => {
  await page.goto("/sign-in?preview=motion");
  const button = page.getByTestId("sign-in-button");
  const initial = (await button.boundingBox())!;
  const email = await page.getByLabel("이메일", { exact: true }).boundingBox();
  await page.getByRole("button", { name: "로그인", exact: true }).click();
  await expect(page.getByRole("button", { name: "로그인 중", exact: true })).toBeDisabled();
  const spinner = page.getByTestId("sign-in-spinner");
  const first = await spinner.evaluate(el => getComputedStyle(el).transform);
  await expect.poll(() => spinner.evaluate(el => getComputedStyle(el).transform)).not.toBe(first);
  await expect(page.getByRole("button", { name: "로그인 완료", exact: true })).toBeDisabled();
  const mark = page.getByTestId("sign-in-ready-mark");
  await expect(mark).toHaveCSS("opacity", "1");
  await expect.poll(async () => (await page.getByTestId("sign-in-button-surface").boundingBox())?.width).toBeCloseTo(48, 0);
  expect(await button.boundingBox()).toEqual(initial);
  expect(await page.getByLabel("이메일", { exact: true }).boundingBox()).toEqual(email);
  await expect.poll(() => new URL(page.url()).pathname).toBe("/");
  await expect(page.getByText("좋은 아침이에요", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("briefly-community-v1") || "{}").profile == null)).toBe(true);
});

test("completion preview holds the same neutral circle and never creates a profile", async ({ page }) => {
  await page.goto("/sign-in?preview=complete");
  await expect(page.getByTestId("sign-in-ready-mark")).toHaveCSS("opacity", "1");
  const surface = page.getByTestId("sign-in-button-surface");
  await expect.poll(async () => (await surface.boundingBox())?.width).toBeCloseTo(48, 0);
  await page.waitForTimeout(1500);
  await expect(page).toHaveURL(/sign-in\?preview=complete$/);
  await expect(page.getByTestId("sign-in-spinner")).toHaveCount(0);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("briefly-community-v1") || "{}").profile == null)).toBe(true);
});

test("reduced motion keeps the loading indicator still and still completes preview", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/sign-in?preview=motion");
  await page.getByRole("button", { name: "로그인", exact: true }).click();
  const spinner = page.getByTestId("sign-in-spinner");
  const still = await spinner.evaluate(el => getComputedStyle(el).transform);
  expect(await page.getByTestId("sign-in-spinner-slide").evaluate(el => new DOMMatrixReadOnly(getComputedStyle(el).transform).m41)).toBe(0);
  await page.waitForTimeout(250);
  await expect(spinner).toHaveCSS("transform", still);
  await expect(page.getByTestId("sign-in-ready-mark")).toHaveCSS("opacity", "1");
  expect(await page.getByTestId("sign-in-completion-press").evaluate(el => new DOMMatrixReadOnly(getComputedStyle(el).transform).m22)).toBe(1);
  await expect.poll(() => new URL(page.url()).pathname).toBe("/");
  await expect(page.getByText("좋은 아침이에요", { exact: true })).toBeVisible();
});

test("leaving a loading preview does not complete the next normal login screen", async ({ page }) => {
  await page.goto("/sign-in?preview=motion");
  await page.getByRole("button", { name: "로그인", exact: true }).click();
  await expect(page.getByRole("button", { name: "로그인 중", exact: true })).toBeDisabled();
  await page.goto("/sign-in");
  await page.waitForTimeout(2700);
  await expect(page).toHaveURL(/sign-in$/);
  await expect(page.getByRole("button", { name: "로그인", exact: true })).toBeEnabled();
  await expect(page.getByTestId("sign-in-ready-mark")).toHaveCount(0);
});
