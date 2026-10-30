import { expect, test } from "@playwright/test";

test("기사 저장은 새로고침 후 유지되고 같은 기사 댓글로 이동한다", async ({ page }) => {
  await page.goto("/article");
  await page.getByRole("button", { name: "기사 저장", exact: true }).click();
  await expect(page.getByRole("button", { name: "기사 저장 해제", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(page.getByRole("button", { name: "기사 저장 해제", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "댓글 125개", exact: true }).click();
  await expect(page).toHaveURL(/\/comments\?issue=chatgpt/);
  await expect(page.getByRole("navigation", { name: "주요 메뉴" })).toHaveCount(0);
});

test("기사 오디오는 해당 기사 문맥을 유지하고 없는 음원을 재생하지 않는다", async ({ page }) => {
  const failures: string[] = [];
  page.on("pageerror", error => failures.push(error.message));
  await page.goto("/article");
  await page.getByRole("button", { name: "기사 듣기", exact: true }).click();
  await expect(page).toHaveURL(/\/article-player$/);
  const shownPlayer = page.getByTestId("screen-shown");
  await expect(shownPlayer.getByTestId("design-player-transcript")).toBeVisible();
  await expect(shownPlayer.getByText("CNN", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "재생", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("오디오가 아직 연결되어 있지 않습니다");
  await expect(page.getByRole("button", { name: "일시정지", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "이전 화면", exact: true }).click();
  await expect(page).toHaveURL(/\/article$/);
  expect(failures).toEqual([]);
});

test("선택한 팟캐스트의 제목·시간·저장·댓글이 같은 에피소드를 가리킨다", async ({ page }) => {
  await page.goto("/podcast-player?id=chelsea");
  await expect(page.getByText("더 데일리", { exact: true })).toBeVisible();
  await expect(page.getByText("첼시 울프, 일상의 트랜스젠더·자폐인 BMX 올림피언", { exact: true })).toBeVisible();
  await expect(page.getByText("21:00", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "기사 저장", exact: true }).click();
  await expect.poll(async () => JSON.parse(await page.evaluate(() => localStorage.getItem("briefly-client-preferences-v1")) || "{}").saved).toContain("podcast-chelsea");
  await page.getByRole("button", { name: "댓글 125개", exact: true }).click();
  await expect(page).toHaveURL(/\/comments\?issue=podcast-chelsea$/);
  await expect(page.getByText("첫 댓글을 남겨보세요.", { exact: true })).toBeVisible();
});
