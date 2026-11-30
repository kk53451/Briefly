import { test, expect } from "@playwright/test";

test.use({ colorScheme: "dark", reducedMotion: "reduce" });
const state = (page: import("@playwright/test").Page) => page.evaluate(() => JSON.parse(localStorage.getItem("briefly-community-v1") || "{}"));
const prefs = (page: import("@playwright/test").Page) => page.evaluate(() => JSON.parse(localStorage.getItem("briefly-client-preferences-v1") || "{}"));

test("original login form validates and never pretends authentication succeeded", async ({ page }) => {
  await page.goto("/sign-in");
  await expect(page.getByLabel("이메일", { exact: true })).toHaveValue("");
  await expect(page.getByLabel("비밀번호", { exact: true })).toHaveValue("");
  await expect(page.getByLabel("프로필 이름", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "로그인", exact: true }).click();
  await expect(page.getByRole("alert")).toHaveText("이메일 주소를 확인해 주세요.");
  await page.getByRole("button", { name: "확인", exact: true }).click();
  await page.getByLabel("이메일", { exact: true }).fill("reader@example.com");
  await page.getByLabel("비밀번호", { exact: true }).fill("local-test-only");
  await page.getByRole("button", { name: "로그인", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("인증 서비스가 연결되어 있지 않아");
  await expect(page).toHaveURL(/sign-in$/);
  await expect.poll(async () => (await state(page)).profile).toBe(null);
  expect(JSON.stringify(await state(page))).not.toContain("reader@example.com");
  expect(JSON.stringify(await state(page))).not.toContain("local-test-only");
  await page.getByRole("button", { name: "확인", exact: true }).click();
  await page.getByRole("button", { name: "Google로 계속", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("인증 서비스가 연결되어 있지 않아");
});

test("onboarding selection persists and the bounded preparation state returns home", async ({ page }) => {
  await page.goto("/welcome");
  await page.getByRole("button", { name: "시작하기", exact: true }).click();
  await page.getByRole("checkbox", { name: "과학", exact: true }).click();
  await expect(page.getByRole("checkbox", { name: "과학", exact: true })).toHaveAttribute("aria-checked", "true");
  await page.getByRole("button", { name: "계속", exact: true }).click();
  await page.getByRole("checkbox", { name: "CBS 뉴스", exact: true }).click();
  await page.getByRole("button", { name: "계속", exact: true }).click();
  await expect(page.getByText("피드를 만들고 있어요...")).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
  await expect.poll(async () => (await state(page)).onboarded).toBe(true);
  await page.goto("/onboarding?step=interests");
  await expect(page.getByRole("checkbox", { name: "과학", exact: true })).toHaveAttribute("aria-checked", "true");
  expect((await state(page)).followedPublishers).not.toContain("cbs");
});

test("drag handle supports keyboard reorder and eye / notification controls persist", async ({ page }) => {
  await page.goto("/topics");
  const handle = page.getByLabel("엔터테인먼트 순서", { exact: true });
  await handle.focus();
  await handle.press("ArrowUp");
  await expect.poll(async () => (await state(page)).topicOrder?.[0]).toBe("culture");
  await page.getByRole("switch", { name: "비즈니스 표시" }).click();
  await page.reload();
  await expect(page.getByRole("switch", { name: "비즈니스 표시" })).toHaveAttribute("aria-checked", "false");
  expect((await state(page)).topicOrder[0]).toBe("culture");
  await page.goto("/notification-settings");
  await page.getByRole("switch", { name: "BBC 뉴스 알림" }).click();
  await expect.poll(async () => (await state(page)).notifications).toContain("bbc");
  await page.reload();
  await expect(page.getByRole("switch", { name: "BBC 뉴스 알림" })).toBeChecked();
});

test("comments and replies preserve source structure and explicitly save only locally", async ({ page }) => {
  await page.goto("/comments?issue=seat");
  await page.getByLabel("댓글 내용").fill("내 기기에 남기는 첫 의견입니다.");
  await page.getByRole("button", { name: "댓글 저장" }).click();
  await expect(page.getByText("이 기기에만 저장했습니다. 서버에 게시되지 않았습니다.")).toBeVisible();
  await expect.poll(async () => (await state(page)).comments?.some((c: { body: string }) => c.body === "내 기기에 남기는 첫 의견입니다.")).toBe(true);
  await page.getByRole("button", { name: "나 댓글 공감", exact: true }).click();
  await expect.poll(async () => (await state(page)).comments?.find((c: { body: string }) => c.body === "내 기기에 남기는 첫 의견입니다.")?.liked).toBe(true);
  await page.getByRole("button", { name: "Jorge에게 답글", exact: true }).first().click();
  await expect(page.getByText("Jorge님에게 답글", { exact: true })).toBeVisible();
  await page.getByLabel("댓글 내용").fill("도시에 관한 생각을 나눠요.");
  await page.getByRole("button", { name: "댓글 저장" }).click();
  await expect.poll(async () => (await state(page)).comments?.some((c: { body: string; parentId?: string }) => c.body === "도시에 관한 생각을 나눠요." && c.parentId === "sample-1")).toBe(true);
  await page.reload();
  await page.getByRole("button", { name: "Jorge 댓글 공감", exact: true }).first().click();
  await expect.poll(async () => (await state(page)).comments?.find((c: { id: string }) => c.id === "sample-1")?.liked).toBe(false);
  await page.goto("/comments?issue=seat&reply=sample-1");
  await expect(page.getByLabel("댓글 내용")).toBeFocused();
  await page.getByRole("button", { name: "답글 취소" }).click();
  await expect(page.getByText("Jorge님에게 답글", { exact: true })).toHaveCount(0);
});

test("reading controls use sliders and preserve custom sizes on reload", async ({ page }) => {
  await page.goto("/reading-settings");
  const slider = page.getByRole("slider", { name: "본문 크기", exact: true });
  await slider.focus();
  await slider.press("ArrowRight");
  await expect.poll(async () => (await prefs(page)).fontSize).toBe(17);
  await page.getByRole("switch", { name: "기본 제목 크기 사용" }).click();
  await page.reload();
  await expect(slider).toHaveAttribute("aria-valuenow", "17");
  await expect(page.getByRole("switch", { name: "기본 제목 크기 사용" })).toHaveAttribute("aria-checked", "false");
  await page.getByRole("button", { name: "읽기 설정 닫기" }).click({ position: { x: 20, y: 20 } });
  await expect(page).not.toHaveURL(/reading-settings$/);
});
