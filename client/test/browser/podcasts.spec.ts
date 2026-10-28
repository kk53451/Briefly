import { test, expect } from "@playwright/test";

test.use({ colorScheme: "dark", reducedMotion: "reduce" });

test("podcast discovery preserves program identity and reports unavailable audio", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto("/podcasts");
  await page.getByRole("textbox", { name: "프로그램·에피소드 검색" }).fill("없는프로그램");
  await expect(page.getByText("일치하는 프로그램이 없어요.")).toBeVisible();
  await page.getByRole("textbox", { name: "프로그램·에피소드 검색" }).fill("");
  await page.getByRole("button", { name: "프로그램 전체 보기" }).click();
  await expect(page).toHaveURL(/\/shows$/);
  await page.getByRole("link", { name: "세상에서 가장 시끄러운 소녀", exact: true }).click();
  await expect(page).toHaveURL(/\/show\?id=loudest$/);
  await expect(page.getByText("푸시킨 인더스트리스")).toBeVisible();
  await page.getByRole("button", { name: "최신 에피소드 재생" }).click();
  await expect(page.getByText("이 에피소드에 연결된 음원이 없습니다. 재생할 수 없어요.")).toBeVisible();
  await page.getByRole("button", { name: "확인", exact: true }).click();
  await page.getByRole("button", { name: "에피소드 전체 보기" }).click();
  await expect(page).toHaveURL(/\/episodes\?show=loudest$/);
  await page.getByRole("link", { name: "윌이 있는 곳에서: 셰익스피어를 찾아서", exact: true }).click();
  await expect(page).toHaveURL(/\/podcast-player\?id=shakespeare$/);
  expect(errors).toEqual([]);
});

test("playlist handle reorders and removal persists without playing unrelated audio", async ({ page }) => {
  await page.goto("/playlist");
  const ids = () => page.locator('[data-testid^="playlist-row-"]').evaluateAll(nodes => nodes.map(node => node.getAttribute("data-testid")));
  await page.getByRole("button", { name: "자폐와 함께 걷는 캐서린 메이 순서 변경" }).click();
  await page.getByRole("button", { name: "위로 이동", exact: true }).click();
  const expected = ["katherine", "mccartney", "ladyhawke", "chelsea", "susan", "sweetheart"];
  await expect.poll(ids).toEqual(expected.map(id => `playlist-row-${id}`));
  await page.getByRole("button", { name: "구토가 무서운 레이디호크 목록에서 삭제" }).click();
  await expect.poll(async () => page.evaluate(() => JSON.parse(localStorage.getItem("briefly-podcast-playlist-v2") ?? "null"))).toEqual(expected.filter(id => id !== "ladyhawke"));
  await page.reload();
  await expect.poll(ids).toEqual(expected.filter(id => id !== "ladyhawke").map(id => `playlist-row-${id}`));
  await page.getByRole("button", { name: "목록 재생", exact: true }).click();
  await expect(page.getByText("이 에피소드에 연결된 음원이 없습니다. 재생할 수 없어요.")).toBeVisible();
  await page.getByRole("button", { name: "확인", exact: true }).click();
  while (await page.getByRole("button", { name: /목록에서 삭제$/ }).count()) await page.getByRole("button", { name: /목록에서 삭제$/ }).first().click();
  await expect(page.getByText("재생목록이 비어 있어요.")).toBeVisible();
  await expect.poll(async () => page.evaluate(() => localStorage.getItem("briefly-podcast-playlist-v2"))).toBe("[]");
  await page.reload();
  await expect(page.getByText("재생목록이 비어 있어요.")).toBeVisible();
  await page.getByRole("button", { name: "재생목록 관리" }).click();
  await page.getByRole("button", { name: "에피소드 모두 담기" }).click();
  await expect.poll(ids).toEqual(["mccartney", "katherine", "ladyhawke", "chelsea", "susan", "sweetheart"].map(id => `playlist-row-${id}`));
});
