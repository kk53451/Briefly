import { test, expect } from "@playwright/test";
import { mkdirSync } from "node:fs";
import audio from "../../src/data/audio-manifest.json";

test("direct issue HTML contains article text before JavaScript", async ({
  request,
}) => {
  const response = await request.get("/issues/music");
  expect(response.status()).toBe(200);
  const html = await response.text();
  expect(html).toContain("음악이 공간의 분위기가 되는 순간");
  expect(html).toContain("음악을 듣는 방식은 한 가지가 아닙니다.");
  expect(html).toContain(
    "<title>음악이 공간의 분위기가 될 때 · Briefly</title>",
  );
  const archive = await request.get("/issues");
  expect(archive.status()).toBe(200);
  expect(await archive.text()).toContain("회차·이슈 검색 · Briefly");
  expect((await request.get("/missing-issue")).status()).toBe(404);
});

test("legacy read/audio retains its mini player; kit profile keeps saved state and hides legacy controls", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/edition");
  await page.getByRole("link", { name: /^음악이 공간의 분위기가 될 때/ }).click();
  const listen = page.getByRole("button", {
    name: "이 구간 듣기",
    exact: true,
  });
  await expect(listen).toBeEnabled();
  await listen.click();
  await expect(page).toHaveURL(/\/player$/);
  await expect(page.getByTestId("player-issue-title")).toHaveText(
    "음악이 공간의 분위기가 될 때",
  );
  await expect(
    page.getByRole("button", { name: "일시정지", exact: true }),
  ).toBeVisible();
  const slider = page.getByRole("slider", { name: "재생 위치" });
  await expect
    .poll(async () => Number(await slider.inputValue()))
    .toBeGreaterThan(audio.segments[1].start + 0.5);
  await page.getByRole("link", { name: "같은 이슈 읽기" }).click();
  await expect(page.getByTestId("mini-player")).toBeVisible();
  await page.getByRole("button", { name: "미니 플레이어 일시정지" }).click();
  await page.getByRole("button", { name: "이슈 저장", exact: true }).click();
  await page.getByRole("button", { name: "글자 크기 변경" }).click();
  await page.getByRole("button", { name: "출처 보기" }).click();
  await expect(page.getByText("시안용 편집 자료").first()).toBeVisible();
  await page.getByRole("button", { name: "이전 화면으로 돌아가기", exact: true }).click();
  await expect(page).toHaveURL(/\/edition$/);
  await expect(page.getByRole("button", { name: "미니 플레이어 재생" })).toBeVisible();
  await page.getByRole("link", { name: "프로필", exact: true }).click();
  await expect(page.getByTestId("player-sheet")).toHaveCSS("opacity", "0");
  await page.getByRole("button", { name: "저장한 세션", exact: true }).click();
  await expect(page).toHaveURL(/\/issues\/music$/);
  await expect(page.getByRole("button", { name: "이슈 저장 취소", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "미니 플레이어 재생" })).toBeVisible();
  await page.getByRole("button", { name: "이전 화면으로 돌아가기", exact: true }).click();
  await expect(page).toHaveURL(/\/settings$/);
  await page.getByRole("button", { name: "다크", exact: true }).click();
  await page.reload();
  await expect(
    page.getByRole("button", { name: "다크", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("player-sheet")).toHaveCSS("opacity", "0");
  await page.getByRole("button", { name: "저장한 세션", exact: true }).click();
  await expect(page).toHaveURL(/\/issues\/music$/);
  await expect(page.getByRole("button", { name: "이슈 저장 취소", exact: true })).toBeVisible();
  // The legacy issue archive remains directly reachable; it is no longer a kit tab.
  await page.goto("/issues");
  await page.getByRole("textbox", { name: "회차·이슈 검색" }).fill("빈 공간");
  await expect(
    page.getByRole("link", { name: "도시의 빈 공간을 다시 읽기" }),
  ).toBeVisible();
  await page
    .getByRole("textbox", { name: "회차·이슈 검색" })
    .fill("존재하지않는검색어");
  await expect(
    page.getByText("검색 결과가 없어요. 다른 단어로 찾아보세요."),
  ).toBeVisible();
  expect(errors).toEqual([]);
});

test("seek changes the active issue and replay works after the end", async ({
  page,
}) => {
  await page.goto("/player");
  await expect(
    page.getByRole("button", { name: "재생", exact: true }),
  ).toBeEnabled();
  const slider = page.getByRole("slider", { name: "재생 위치" });
  await slider.focus();
  await page.keyboard.press("End");
  await expect(page.getByTestId("player-issue-title")).toHaveText(
    "도시의 빈 공간을 다시 읽기",
  );
  await slider.focus();
  await page.keyboard.press("Home");
  await expect(page.getByTestId("player-issue-title")).toHaveText(
    "자리 하나를 바꾸는 일",
  );
  await slider.focus();
  await page.keyboard.press("End");
  await page.getByRole("button", { name: "재생", exact: true }).click();
  await expect
    .poll(async () => Number(await slider.inputValue()))
    .toBeLessThan(5);
});

for (const theme of ["light", "dark"] as const) {
  for (const width of [320, 375, 430, 1280]) {
    test(`${theme} ${width}px: fonts, theme and five responsive screens`, async ({
      page,
    }) => {
      mkdirSync("verification", { recursive: true });
      await page.emulateMedia({ colorScheme: theme });
      await page.setViewportSize({ width, height: 812 });
      await page.goto("/settings");
      await expect(page.getByRole("button", { name: "다크", exact: true })).toHaveAttribute("aria-pressed", "true");
      await page.getByRole("button", { name: "시스템", exact: true }).click();
      for (const route of [
        "/",
        "/issues/music",
        "/edition",
        "/player",
        "/settings",
      ]) {
        await page.goto(route);
        await page.evaluate(() => document.fonts.ready);
        await expect(page.getByTestId("app-shell")).toHaveCSS(
          "background-color",
          theme === "light" ? "rgb(245, 245, 245)" : "rgb(23, 23, 23)",
        );
        expect(
          await page.evaluate(() => document.fonts.check("16px Pretendard400")),
        ).toBe(true);
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= window.innerWidth,
          ),
        ).toBe(true);
        if (["/", "/edition", "/settings"].includes(route)) {
          const navigation = page.getByRole("navigation", { name: "주요 메뉴" });
          await expect(navigation.getByRole("link")).toHaveCount(4);
          for (const name of ["홈", "피드", "팟캐스트", "프로필"]) {
            await expect(navigation.getByRole("link", { name, exact: true })).toBeVisible();
          }
        } else {
          await expect(page.getByRole("navigation", { name: "주요 메뉴" })).toHaveCount(0);
        }
        await page.screenshot({
          path: `verification/${theme}-${width}-${route.replaceAll("/", "") || "home"}.png`,
        });
      }
    });
  }
}
