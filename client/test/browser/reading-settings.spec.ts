import { test, expect, type Page } from "@playwright/test";

test.use({ colorScheme: "dark", reducedMotion: "reduce" });

async function moveSlider(page: Page, name: string, direction: "ArrowRight" | "ArrowLeft", steps: number, value: number) {
  const slider = page.getByRole("slider", { name, exact: true });
  await slider.focus();
  for (let step = 0; step < steps; step++) await slider.press(direction);
  await expect(slider).toHaveAttribute("aria-valuenow", String(value));
}

test("reading sliders, serif and bold persist on the article and default controls restore typography", async ({ page }) => {
  await page.goto("/article");
  const reader = page.getByTestId("design-article-scroll");
  const paragraph = reader.getByText(/^오픈AI는 화요일 자사의 대규모 언어 모델 최신 버전인 GPT-4를 공개했습니다/);
  const title = reader.getByRole("heading", { name: /오픈AI, GPT-4 공개/ });
  await expect(paragraph).toHaveCSS("font-size", "16px");
  await expect(paragraph).toHaveCSS("line-height", "24px");
  await expect(title).toHaveCSS("font-size", "24px");
  await expect(title).toHaveCSS("line-height", "32px");

  await page.getByRole("button", { name: "읽기 설정 열기", exact: true }).click();
  await moveSlider(page, "본문 크기", "ArrowRight", 6, 22);
  await moveSlider(page, "줄 간격", "ArrowRight", 5, 2);
  await moveSlider(page, "제목 크기", "ArrowRight", 2, 22);
  await moveSlider(page, "제목 간격", "ArrowRight", 2, 2);
  await expect(page.getByRole("switch", { name: "기본 글자 크기 사용", exact: true })).not.toBeChecked();
  await expect(page.getByRole("switch", { name: "기본 제목 크기 사용", exact: true })).not.toBeChecked();
  await page.getByRole("button", { name: "본문 글꼴 선택", exact: true }).click();
  await page.getByRole("button", { name: "명조", exact: true }).click();
  await page.getByRole("button", { name: "굵게", exact: true }).click();
  await expect(page.getByRole("button", { name: "굵게", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "읽기 설정 닫기", exact: true }).click({ position: { x: 20, y: 20 } });
  await expect(paragraph).toHaveCSS("font-size", "22px");
  await expect(paragraph).toHaveCSS("line-height", "44px");
  await expect(paragraph).toHaveCSS("font-family", /Editorial500/);
  await expect(paragraph).toHaveCSS("font-weight", "700");
  await expect(title).toHaveCSS("font-size", "22px");
  await expect(title).toHaveCSS("line-height", "44px");
  await page.reload();
  await expect(paragraph).toHaveCSS("font-size", "22px");
  await expect(paragraph).toHaveCSS("line-height", "44px");
  await expect(paragraph).toHaveCSS("font-family", /Editorial500/);
  await expect(paragraph).toHaveCSS("font-weight", "700");
  await expect(title).toHaveCSS("font-size", "22px");
  await expect(title).toHaveCSS("line-height", "44px");

  await page.goto("/reading-settings");
  await expect(page.getByRole("slider", { name: "본문 크기", exact: true })).toHaveAttribute("aria-valuenow", "22");
  await expect(page.getByRole("slider", { name: "줄 간격", exact: true })).toHaveAttribute("aria-valuenow", "2");
  await expect(page.getByRole("slider", { name: "제목 크기", exact: true })).toHaveAttribute("aria-valuenow", "22");
  await expect(page.getByRole("slider", { name: "제목 간격", exact: true })).toHaveAttribute("aria-valuenow", "2");
  await expect(page.getByRole("button", { name: "본문 글꼴 선택", exact: true })).toContainText("Noto Serif KR");
  await expect(page.getByRole("button", { name: "굵게", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("switch", { name: "기본 글자 크기 사용", exact: true }).click();
  await page.getByRole("switch", { name: "기본 제목 크기 사용", exact: true }).click();
  await expect(page.getByRole("switch", { name: "기본 글자 크기 사용", exact: true })).toBeChecked();
  await expect(page.getByRole("switch", { name: "기본 제목 크기 사용", exact: true })).toBeChecked();
  await expect(page.getByRole("slider", { name: "본문 크기", exact: true })).toHaveAttribute("aria-valuenow", "16");
  await moveSlider(page, "줄 간격", "ArrowLeft", 5, 1.5);
  await page.getByRole("button", { name: "본문 글꼴 선택", exact: true }).click();
  await page.getByRole("button", { name: "고딕", exact: true }).click();
  await page.getByRole("button", { name: "굵게", exact: true }).click();
  await expect(page.getByRole("button", { name: "굵게", exact: true })).toHaveAttribute("aria-pressed", "false");
  await page.getByRole("button", { name: "읽기 설정 닫기", exact: true }).click({ position: { x: 20, y: 20 } });
  await page.goto("/article");
  await expect(paragraph).toHaveCSS("font-size", "16px");
  await expect(paragraph).toHaveCSS("line-height", "24px");
  await expect(paragraph).toHaveCSS("font-family", /Pretendard400/);
  await expect(paragraph).toHaveCSS("font-weight", "400");
  await expect(title).toHaveCSS("font-size", "24px");
  await expect(title).toHaveCSS("line-height", "32px");
  await page.reload();
  await expect(paragraph).toHaveCSS("font-size", "16px");
  await expect(paragraph).toHaveCSS("line-height", "24px");
  await expect(paragraph).toHaveCSS("font-family", /Pretendard400/);
  await expect(paragraph).toHaveCSS("font-weight", "400");
  await expect(title).toHaveCSS("font-size", "24px");
  await expect(title).toHaveCSS("line-height", "32px");
});
