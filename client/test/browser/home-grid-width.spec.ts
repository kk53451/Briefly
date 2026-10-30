import { expect, test } from "@playwright/test";

for (const width of [375, 412]) {
  test(`popular grid fills ${width}dp with two equal cards and keeps article navigation`, async ({ page }) => {
    await page.setViewportSize({ width, height: 846 });
    await page.goto("/?view=grid");
    const pane = page.getByTestId("home-category-page-hot");
    const cards = pane.getByRole("link");
    await expect(cards).toHaveCount(8);
    const upper = (await cards.nth(0).boundingBox())!;
    const left = (await cards.nth(1).boundingBox())!;
    const right = (await cards.nth(2).boundingBox())!;
    const lower = (await cards.nth(3).boundingBox())!;
    expect(left.y).toBeCloseTo(right.y, 1);
    expect(left.width).toBeCloseTo(right.width, 1);
    expect(left.x).toBeCloseTo(upper.x, 1);
    expect(right.x + right.width).toBeCloseTo(upper.x + upper.width, 1);
    expect(right.x - left.x - left.width).toBeCloseTo(12, 1);
    expect(left.height).toBeCloseTo(270, 1);
    expect(right.height).toBeCloseTo(270, 1);
    expect(lower.y - left.y - left.height).toBeCloseTo(12, 1);
    expect(upper.x).toBeCloseTo(16, 1);
    expect(width - upper.x - upper.width).toBeCloseTo(16, 1);
    await cards.nth(2).click();
    await expect(page).toHaveURL(/\/stories\/electric-car-factory/);
    await expect(page.getByRole("heading", { name: "독일 자동차 공장이 전기차 생산으로 전환한 뒤 일어난 변화", exact: true })).toBeVisible();
  });
}
