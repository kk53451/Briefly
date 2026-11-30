import { expect, test, type Page } from "@playwright/test";

test.use({ reducedMotion: "no-preference", colorScheme: "dark" });

async function holdNewImages(page: Page) {
  await page.goto("/");
  await expect.poll(() => page.evaluate(() => {
    const images = [...document.querySelectorAll("img")];
    return images.length > 0 && images.every(image => image.complete && image.naturalWidth > 0);
  })).toBe(true);
  let release!: (fail: boolean) => void;
  const decision = new Promise<boolean>(resolve => { release = resolve; });
  const requested: string[] = [];
  await page.route("**/*", async route => {
    if (route.request().resourceType() !== "image") return route.continue();
    requested.push(route.request().url());
    if (await decision) await route.abort("failed");
    else await route.continue();
  });
  return { release, requested };
}

test("navigation keeps the painted home until incoming images display", async ({ page }) => {
  const gate = await holdNewImages(page);
  try {
    const original = await page.getByTestId("screen-shown").elementHandle();
    await page.getByRole("navigation", { name: "주요 메뉴" }).getByRole("link", { name: "팟캐스트", exact: true }).click();
    await expect.poll(() => gate.requested.length).toBeGreaterThan(0);
    const shown = page.getByTestId("screen-shown");
    await expect(shown.getByTestId("home-category-viewport")).toBeVisible();
    await expect(shown).toHaveCSS("opacity", "1");
    await expect(shown).toHaveCSS("pointer-events", "none");
    await expect(shown).toHaveAttribute("inert", "");
    await expect(page.getByTestId("screen-staged")).toHaveCSS("opacity", "0");
    const frames = await shown.evaluate(async element => {
      const samples: { connected: boolean; opacity: string; loadedImages: number }[] = [];
      for (let i = 0; i < 8; i++) {
        await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
        samples.push({ connected: element.isConnected, opacity: getComputedStyle(element).opacity,
          loadedImages: [...element.querySelectorAll("img")].filter(image => image.complete && image.naturalWidth > 0).length });
      }
      return samples;
    });
    expect(frames.every(frame => frame.connected && frame.opacity === "1" && frame.loadedImages > 0)).toBe(true);
    await test.info().attach("old-screen-held-frames", { body: JSON.stringify(frames), contentType: "application/json" });
    gate.release(false);
    await expect(page.getByTestId("screen-staged")).toHaveCount(0);
    await expect(shown.getByTestId("podcast-home")).toBeVisible();
    await expect(shown).not.toHaveAttribute("inert", "");
    expect(await original!.evaluate(element => element.isConnected)).toBe(false);
    await expect.poll(() => shown.evaluate(element => {
      const images = [...element.querySelectorAll("img")];
      return images.length > 0 && images.every(image => image.complete && image.naturalWidth > 0);
    })).toBe(true);
  } finally {
    gate.release(false);
    await page.unrouteAll({ behavior: "wait" });
  }
});

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test(`screen motion waits for image readiness (${reducedMotion})`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    const gate = await holdNewImages(page);
    // Record before the tap: inspecting only after the request is blocked can
    // miss an animation that already ran on the outgoing screen.
    const recording = await page.evaluateHandle(() => {
      const capture = {
        running: true,
        frames: [] as { staged: boolean; revealed: boolean; x: number; y: number }[],
      };
      const sample = () => {
        if (!capture.running) return;
        const transition = document.querySelector('[data-testid="screen-transition"]');
        if (transition) {
          const transform = new DOMMatrixReadOnly(getComputedStyle(transition).transform);
          capture.frames.push({
            staged: !!document.querySelector('[data-testid="screen-staged"]'),
            revealed: !!document.querySelector('[data-testid="screen-shown"] [data-testid="podcast-home"]'),
            x: transform.m41, y: transform.m42,
          });
        }
        requestAnimationFrame(sample);
      };
      requestAnimationFrame(sample);
      return capture;
    });
    try {
      await page.getByRole("navigation", { name: "주요 메뉴" }).getByRole("link", { name: "팟캐스트", exact: true }).click();
      await expect.poll(() => gate.requested.length).toBeGreaterThan(0);
      await expect(page.getByTestId("screen-staged")).toHaveCount(1);
      await recording.evaluate(async () => {
        for (let frame = 0; frame < 12; frame++) await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
      });
      gate.release(false);
      await expect(page.getByTestId("screen-shown").getByTestId("podcast-home")).toBeVisible();
      await expect(page.getByTestId("screen-staged")).toHaveCount(0);
      const frames = await recording.evaluate(async capture => {
        for (let frame = 0; frame < 24; frame++) await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
        capture.running = false;
        return capture.frames;
      });
      await test.info().attach("screen-transition-frames", { body: JSON.stringify(frames), contentType: "application/json" });
      const held = frames.filter(frame => frame.staged);
      const revealed = frames.filter(frame => frame.revealed);
      expect(held.length).toBeGreaterThan(0);
      expect(held.every(frame => Math.abs(frame.x) < 0.01 && Math.abs(frame.y) < 0.01)).toBe(true);
      expect(revealed.length).toBeGreaterThan(0);
      expect(revealed.some(frame => Math.abs(frame.x) > 0.1)).toBe(reducedMotion === "no-preference");
      expect(revealed.every(frame => Math.abs(frame.y) < 0.01)).toBe(true);
      expect(revealed.at(-1)!.x).toBeCloseTo(0, 2);
    } finally {
      await recording.evaluate(capture => { capture.running = false; });
      await recording.dispose();
      gate.release(false);
      await page.unrouteAll({ behavior: "wait" });
    }
  });
}

test("failed image requests settle navigation rather than blocking controls", async ({ page }) => {
  const gate = await holdNewImages(page);
  const failedImages: string[] = [];
  page.on("requestfailed", request => {
    if (request.resourceType() === "image") failedImages.push(request.url());
  });
  try {
    await page.getByRole("navigation", { name: "주요 메뉴" }).getByRole("link", { name: "팟캐스트", exact: true }).click();
    await expect.poll(() => gate.requested.length).toBeGreaterThan(0);
    await expect(page.getByTestId("screen-staged")).toHaveCount(1);
    gate.release(true);
    await expect(page.getByTestId("screen-staged")).toHaveCount(0);
    const shown = page.getByTestId("screen-shown");
    await expect(shown.getByTestId("podcast-home")).toBeVisible();
    await expect(shown).not.toHaveAttribute("inert", "");
    await expect.poll(() => failedImages.filter(url => gate.requested.includes(url)).length).toBeGreaterThan(0);
    await shown.getByRole("textbox", { name: "프로그램·에피소드 검색" }).fill("없는프로그램");
    await expect(shown.getByText("일치하는 프로그램이 없어요.")).toBeVisible();
  } finally {
    gate.release(true);
    await page.unrouteAll({ behavior: "wait" });
  }
});

test("a later tab wins while the earlier tab still waits for images", async ({ page }) => {
  const gate = await holdNewImages(page);
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  try {
    const navigation = page.getByRole("navigation", { name: "주요 메뉴" });
    await navigation.getByRole("link", { name: "팟캐스트", exact: true }).click();
    await expect.poll(() => gate.requested.length).toBeGreaterThan(0);
    await expect(page.getByTestId("screen-staged").getByTestId("podcast-home")).toHaveCount(1);
    await navigation.getByRole("link", { name: "프로필", exact: true }).click();
    await expect(page).toHaveURL(/\/settings$/);
    gate.release(false);
    await page.unrouteAll({ behavior: "wait" });
    await expect(page.getByTestId("screen-staged")).toHaveCount(0);
    await expect(page.getByTestId("screen-shown").getByRole("button", { name: "시안 프로필 Trung" })).toBeVisible();
    await expect(page.getByTestId("podcast-home")).toHaveCount(0);
    await page.getByRole("button", { name: "문의하기", exact: true }).click();
    await expect(page.getByText("문의 서비스가 아직 연결되지 않았습니다.")).toBeVisible();
    expect(errors).toEqual([]);
  } finally {
    gate.release(false);
    await page.unrouteAll({ behavior: "wait" });
  }
});

test("a long article with large text settles without scrolling its offscreen images into view", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("briefly-client-preferences-v1", JSON.stringify({
    mode: "dark", saved: ["chatgpt"], fontSize: 32, lineSpacing: 3,
    titleSize: 40, titleLineSpacing: 2.5, defaultBodySize: false, defaultTitleSize: false,
  })));
  await page.goto("/settings");
  await expect(page.getByRole("button", { name: "다크", exact: true })).toBeEnabled();
  await page.getByRole("button", { name: "저장한 세션", exact: true }).click();
  await expect(page).toHaveURL(/\/article$/);
  await expect(page.getByTestId("screen-staged")).toHaveCount(0);
  const shown = page.getByTestId("screen-shown");
  await expect(shown.getByRole("button", { name: "읽기 설정 열기", exact: true })).toBeVisible();
  await expect(shown).not.toHaveAttribute("inert", "");
  await expect(shown.getByRole("heading")).toHaveCSS("font-size", "40px");
  const imageState = await shown.evaluate(element => [...element.querySelectorAll("img")].map(image => ({
    loaded: image.complete && image.naturalWidth > 0,
    belowFold: image.getBoundingClientRect().top >= innerHeight,
  })));
  expect(imageState.some(image => image.belowFold)).toBe(true);
  expect(imageState.every(image => image.loaded)).toBe(true);
  expect(await shown.getByTestId("design-article-scroll").evaluate(element => element.scrollTop)).toBe(0);
});
