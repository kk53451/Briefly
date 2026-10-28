import { test, expect } from "@playwright/test";

test.use({ colorScheme: "dark" });

test("feed highlights travel right while bars keep their layout and opacity", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/onboarding?step=building&preview=true");
  const bars = page.getByTestId("feed-building-bars-cnn");
  const shine = page.getByTestId("feed-shimmer-cnn-long");
  const x = () => shine.evaluate(el => new DOMMatrixReadOnly(getComputedStyle(el).transform).m41);
  await page.waitForTimeout(250); // Let the existing screen entrance settle before measuring layout.
  await expect.poll(x).toBeLessThan(0);
  const start = await x();
  const before = await bars.boundingBox();
  await expect.poll(x).toBeGreaterThan(start + 40);
  expect(await bars.boundingBox()).toEqual(before);
  await expect(bars).toHaveCSS("opacity", "1");
  expect(await shine.evaluate(el => getComputedStyle(el).transform)).not.toEqual(await page.getByTestId("feed-shimmer-cnbc-long").evaluate(el => getComputedStyle(el).transform));
});

test("feed highlights disappear when reduced motion changes", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/onboarding?step=building&preview=true");
  const shine = page.getByTestId("feed-shimmer-cnn-long");
  await expect(shine).toHaveCSS("opacity", "1");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(shine).toHaveCSS("opacity", "0");
  const stopped = await shine.evaluate(el => getComputedStyle(el).transform);
  await page.waitForTimeout(1100);
  await expect(shine).toHaveCSS("transform", stopped);
  await expect(page.getByTestId("feed-building-bars-cnn")).toHaveCSS("opacity", "1");
});


test("feed preparation finishes and opens home automatically without an action button", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/onboarding?step=building");
  await expect(page.getByText("피드를 만들고 있어요...")).toBeVisible();
  await expect(page.getByText("피드가 준비됐어요")).toBeVisible();
  await expect(page.getByTestId("feed-ready-mark")).toBeVisible();
  await expect(page.getByRole("button", { name: "내 피드 보기", exact: true })).toHaveCount(0);
  await expect.poll(() => new URL(page.url()).pathname).toBe("/");
  await expect(page.getByText("좋은 아침이에요", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("briefly-community-v1") || "{}").onboarded)).toBe(true);
});

test("completion preview holds the ready state and respects reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/onboarding?step=building&preview=complete");
  await expect(page.getByText("피드가 준비됐어요")).toBeVisible();
  await expect(page.getByTestId("feed-ready-mark")).toHaveCSS("opacity", "1");
  await expect(page.getByTestId("feed-shimmer-cnn-long")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "내 피드 보기", exact: true })).toHaveCount(0);
  await page.waitForTimeout(2500);
  await expect(page).toHaveURL(/preview=complete/);
});


test("loading fades out before the ready title and check settle", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/onboarding?step=building&preview=complete");
  const outgoing = page.getByTestId("feed-loading-outgoing");
  await page.getByTestId("feed-ready-incoming").waitFor({ state: "attached" });
  await expect.poll(() => outgoing.evaluate(el => { const o = Number(getComputedStyle(el).opacity); return o > 0 && o < 1; })).toBe(true);
  await expect(page.getByTestId("feed-ready-incoming")).toHaveCSS("opacity", "1");
  await expect(page.getByTestId("feed-ready-mark")).toHaveCSS("opacity", "1");
  await expect(outgoing).toHaveCount(0);
  await expect(page.getByRole("button", { name: "내 피드 보기", exact: true })).toHaveCount(0);
});

test("the ready screen crossfades into home before the outgoing screen is removed", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/onboarding?step=building");
  const outgoing = page.getByTestId("onboarding-home-outgoing");
  await outgoing.waitFor({ state: "attached" });
  const frames = await page.evaluate(async () => {
    const samples: { x: number; leaving: number; arriving: number }[] = [];
    while (document.querySelector('[data-testid="onboarding-home-outgoing"]')) {
      const outgoing = document.querySelector('[data-testid="onboarding-home-outgoing"]')!;
      const incoming = document.querySelector('[data-testid="onboarding-home-incoming"]')!;
      const transition = document.querySelector('[data-testid="screen-transition"]')!;
      samples.push({ x: new DOMMatrixReadOnly(getComputedStyle(transition).transform).m41,
        leaving: Number(getComputedStyle(outgoing).opacity), arriving: Number(getComputedStyle(incoming).opacity) });
      await new Promise(requestAnimationFrame);
    }
    return samples;
  });
  expect(frames.some(f => f.leaving > 0 && f.leaving < 1)).toBe(true);
  // The prepared home stays opaque underneath the outgoing opaque surface.
  // Fading both layers would dim the composite halfway through the dissolve.
  expect(frames.every(f => f.arriving === 1)).toBe(true);
  expect(frames.every(f => Math.abs(f.x) < 0.01)).toBe(true);
  await expect(outgoing).toHaveCount(0);
  await expect(page.getByText("좋은 아침이에요", { exact: true })).toBeVisible();
});

test("reduced motion still completes onboarding and opens home automatically", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/onboarding?step=building");
  await expect(page.getByText("피드가 준비됐어요")).toBeVisible();
  await expect(page.getByTestId("feed-ready-mark")).toHaveCSS("opacity", "1");
  await expect.poll(() => new URL(page.url()).pathname).toBe("/");
  await expect(page.getByText("좋은 아침이에요", { exact: true })).toBeVisible();
  await expect(page.getByTestId("onboarding-home-outgoing")).toHaveCount(0);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("briefly-community-v1") || "{}").onboarded)).toBe(true);
});
