// Capture the 30 reference states from the running Expo web preview.
// Usage: node tools/capture-screen-qa.cjs [repository-relative output directory]
const { chromium } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');
const repo = path.resolve(__dirname, '../..');
const out = path.resolve(repo, process.argv[2] || 'docs/qa/qa-compare/2026-10-27-implementation');
const library = path.join(repo, 'docs/design/assets/news-podcast-ui-kit');
const references = JSON.parse(fs.readFileSync(path.join(library, 'screens-named/screen-names.json'), 'utf8')).filter(r => r.mode === 'dark');
const routes = {
  'onboarding-welcome': '/welcome', 'onboarding-interests': '/onboarding?step=interests',
  'onboarding-publishers': '/onboarding?step=publishers', 'onboarding-building-feed': '/onboarding?step=building', 'sign-in': '/sign-in',
  'home-hot-featured': '/', 'home-hot-grid': '/?view=grid', 'home-recent-timeline': '/?view=recent', 'home-world': '/?view=world', 'home-sports': '/?view=sports', 'search-trending': '/search',
  'feed-for-you': '/feed?tab=for-you', 'feed-following': '/feed?tab=following',
  'article-detail': '/issues/seat', 'article-related-stories': '/issues/seat', 'article-audio-player': '/player',
  'comments-thread': '/comments?issue=seat', 'comments-reply-keyboard': '/comments?issue=seat&reply=sample-1',
  'podcast-home': '/podcasts', 'podcast-home-mini-player-bottom': '/player', 'podcast-discover': '/shows', 'podcast-show-detail': '/show?id=everyday',
  'podcast-episodes': '/episodes?show=everyday', 'podcast-player': '/player', 'playlist-player': '/playlist',
  'profile-settings': '/settings', 'topics-edit': '/topics', 'reading-preferences-sheet': '/reading-settings',
  'notifications-empty': '/notifications', 'notification-preferences': '/notification-settings',
};
async function main() {
  fs.mkdirSync(path.join(out, 'captures'), { recursive: true });
  fs.mkdirSync(path.join(out, 'references'), { recursive: true });
  const browser = await chromium.launch();
  const results = [];
  try {
    for (const ref of references) {
      const route = routes[ref.screen];
      if (!route) throw new Error(`Missing route: ${ref.screen}`);
      const context = await browser.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 1, colorScheme: 'dark', reducedMotion: 'reduce' });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      const response = await page.goto('http://127.0.0.1:8780' + route, { waitUntil: 'networkidle' });
      if (!response.ok()) throw new Error(`${route}: HTTP ${response.status()}`);
      if (ref.screen === 'article-related-stories') await page.getByTestId('reader-scroll').evaluate(el => el.scrollTop = el.scrollHeight);
      if (ref.screen === 'podcast-home-mini-player-bottom') {
        await page.getByRole('button', { name: '플레이어 접기', exact: true }).click();
        await page.getByRole('link', { name: '듣기', exact: true }).click();
        await page.getByRole('link', { name: '팟캐스트 둘러보기', exact: true }).click();
        await page.getByText('취향을 넓혀줄 프로그램', { exact: true }).waitFor({ state: 'visible' });
        await page.getByTestId('mini-player').waitFor({ state: 'visible' });
        await page.waitForLoadState('networkidle');
      }
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all([...document.images].map(i => i.decode().catch(() => {})));
      });
      // Wait two painted frames after fonts/images and route state have settled.
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const actual = `captures/${ref.screen}.png`;
      await page.screenshot({ path: path.join(out, actual) });
      const reference = `references/${ref.node_id.replace(':', '-')}.png`;
      fs.copyFileSync(path.join(library, ref.source), path.join(out, reference));
      results.push({ ...ref, route: page.url().replace('http://127.0.0.1:8780', ''), actual, reference,
        capturedAt: new Date().toISOString(), text: await page.locator('body').innerText(), errors,
        horizontalOverflow: await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
        note: ref.screen === 'comments-reply-keyboard' ? '웹의 답글 입력 포커스 상태. 실제 Android/iOS 가상 키보드는 미검증.' : ref.screen === 'onboarding-building-feed' ? '로컬 준비 애니메이션은 1.2초 후 완료 상태로 바뀝니다.' : '' });
      await context.close();
      console.log(ref.screen);
    }
  } finally { await browser.close(); }
  fs.writeFileSync(path.join(out, 'captures.json'), JSON.stringify({ viewport: { width: 375, height: 812, dpr: 1 }, platform: 'Expo web / Chromium', results }, null, 2));
  if (results.some(r => r.errors.length || r.horizontalOverflow)) process.exitCode = 1;
}
main().catch(error => { console.error(error); process.exitCode = 1; });
