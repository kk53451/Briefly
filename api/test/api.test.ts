import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readConfig } from '../src/config.js';
import { openDatabase, migrateApp } from '../src/db.js';
import { createAuth } from '../src/auth.js';
import { createApp } from '../src/app.js';
import { seedFixture } from '../src/seed.js';
import { backupAndVerify } from '../src/backup.js';

const dir = mkdtempSync(join(tmpdir(), 'briefly-api-'));
const config = readConfig({ BETTER_AUTH_URL: 'http://localhost:3000', BETTER_AUTH_SECRET: 'test-auth-secret-unique-12345678901234567890', RUNNER_TOKEN: 'test-runner-secret-unique-12345678901234567890', AUDIO_ORIGINS: 'https://audio.example.invalid' });
const db = openDatabase(join(dir, 'test.sqlite'));
const auth = await createAuth(db, config);
migrateApp(db);
const app = createApp(db, auth, config);
let fixture: Awaited<ReturnType<typeof seedFixture>>;
before(async () => { fixture = await seedFixture(db, auth, config, { users: 3, news: 60, bookmarks: 6 }); });
after(() => { db.close(); rmSync(dir, { recursive: true, force: true }); });

function request(path: string, options: { method?: string; body?: unknown; cookie?: string; internal?: boolean; origin?: string } = {}) {
  const headers = new Headers();
  if (options.cookie) headers.set('cookie', options.cookie);
  if (options.origin) headers.set('origin', options.origin);
  if (options.internal) headers.set('authorization', `Bearer ${config.RUNNER_TOKEN}`);
  if (options.body) headers.set('content-type', 'application/json');
  return app.request(`http://localhost:3000${path}`, { method: options.method ?? 'GET', headers, body: options.body ? JSON.stringify(options.body) : undefined });
}

test('public health, bounded filters, stable pagination and Korean escaped substring search', async () => {
  assert.equal((await request('/healthz')).status, 200);
  assert.equal((await request('/readyz')).status, 200);
  const first = await (await request('/v1/news?limit=7')).json();
  const second = await (await request(`/v1/news?limit=7&cursor=${first.next_cursor}`)).json();
  assert.equal(first.items.length, 7);
  assert.equal(new Set([...first.items, ...second.items].map(item => item.news_id)).size, 14);
  const filtered = await (await request('/v1/news?category=economy&date=2026-10-28&slot=AM')).json();
  assert.equal(filtered.items.length, 20);
  assert.ok(filtered.items.every((item: { category: string }) => item.category === 'economy'));
  const search = await (await request('/v1/search?q=%EA%B2%BD%EC%A0%9C')).json();
  assert.ok(search.items.length > 0);
  assert.ok(search.items.every((item: { title: string }) => item.title.includes('경제')));
  assert.deepEqual((await (await request('/v1/search?q=%25')).json()).items, []);
  for (const path of ['/v1/news?limit=1000', '/v1/news?cursor=bad', '/v1/news?date=2026-02-31', '/v1/search?q=', '/v1/podcasts?category=economy']) {
    assert.equal((await request(path)).status, 400, path);
  }
  assert.equal((await request('/v1/news/missing')).status, 404);
  const detail = await (await request(`/v1/news/${first.items[0].news_id}`)).json();
  assert.equal(typeof detail.content, 'string');
  assert.ok(Array.isArray(detail.keywords));
  const headlines = await (await request('/v1/headlines')).json();
  assert.ok(Array.isArray(headlines.items[0].items));
  const podcasts = await (await request('/v1/podcasts')).json();
  assert.ok(podcasts.items[0].audio_url.startsWith('https://'));
});

test('real Better Auth signed sessions, expiration, logout and bookmark ownership', async () => {
  assert.equal((await request('/v1/me')).status, 401);
  assert.equal((await request('/v1/me', { cookie: 'better-auth.session_token=forged' })).status, 401);
  const [a, b, logoutUser] = fixture.users;
  assert.ok(a && b && logoutUser);
  const identity = await (await request('/v1/me', { cookie: a.cookie })).json();
  assert.equal(identity.user.id, a.id);
  assert.ok(new Date(identity.session.expiresAt).getTime() > Date.now() + 6 * 3600000);
  const id = fixture.news[20]!.news_id;
  assert.equal((await request(`/v1/me/bookmarks/${id}`, { method: 'PUT', cookie: a.cookie, origin: 'https://evil.example' })).status, 403);
  for (let i = 0; i < 2; i++) assert.deepEqual(await (await request(`/v1/me/bookmarks/${id}`, { method: 'PUT', cookie: a.cookie })).json(), { saved: true });
  const mine = await (await request('/v1/me/bookmarks?limit=100', { cookie: a.cookie })).json();
  const other = await (await request('/v1/me/bookmarks?limit=100', { cookie: b.cookie })).json();
  assert.equal(mine.items.filter((item: { news_id: string }) => item.news_id === id).length, 1);
  assert.equal(other.items.filter((item: { news_id: string }) => item.news_id === id).length, 0);
  for (let i = 0; i < 2; i++) assert.deepEqual(await (await request(`/v1/me/bookmarks/${id}`, { method: 'DELETE', cookie: a.cookie })).json(), { saved: false });
  assert.equal((await request('/api/auth/sign-out', { method: 'POST', cookie: logoutUser.cookie, origin: 'http://localhost:3000', body: {} })).status, 200);
  assert.equal((await request('/v1/me', { cookie: logoutUser.cookie })).status, 401);
  db.prepare('UPDATE session SET expiresAt=? WHERE userId=?').run(Date.now() - 60000, b.id);
  assert.equal((await request('/v1/me', { cookie: b.cookie })).status, 401);
});

test('internal token, one-runner atomic claim, resume detection and guarded completion', async () => {
  const body = { kind: 'scheduled_batch', date: '2026-10-28', slot: 'AM' };
  assert.equal((await request('/internal/jobs', { method: 'POST', body })).status, 401);
  assert.equal((await request('/internal/jobs', { method: 'POST', internal: true, body: { ...body, kind: 'arbitrary_shell' } })).status, 400);
  const one = await (await request('/internal/jobs', { method: 'POST', internal: true, body })).json();
  const duplicate = await (await request('/internal/jobs', { method: 'POST', internal: true, body })).json();
  assert.equal(one.job.id, duplicate.job.id);
  const claim = await (await request('/internal/jobs/claim', { method: 'POST', internal: true, body: { runner_id: 'pc-main' } })).json();
  assert.equal(claim.job.id, one.job.id);
  assert.equal(claim.resumed, false);
  const resume = await (await request('/internal/jobs/claim', { method: 'POST', internal: true, body: { runner_id: 'pc-main' } })).json();
  assert.equal(resume.resumed, true);
  assert.equal((await request('/internal/jobs/claim', { method: 'POST', internal: true, body: { runner_id: 'pc-other' } })).status, 409);
  const finish = { runner_id: 'pc-main', status: 'succeeded', result: { publication_id: 'feed-test' } };
  assert.equal((await request(`/internal/jobs/${encodeURIComponent(one.job.id)}/complete`, { method: 'POST', internal: true, body: { ...finish, runner_id: 'pc-other' } })).status, 409);
  for (let i = 0; i < 2; i++) assert.equal((await request(`/internal/jobs/${encodeURIComponent(one.job.id)}/complete`, { method: 'POST', internal: true, body: finish })).status, 200);
  assert.equal((await request(`/internal/jobs/${encodeURIComponent(one.job.id)}/complete`, { method: 'POST', internal: true, body: { ...finish, result: { changed: true } } })).status, 409);
  assert.equal((await request(`/internal/jobs/${encodeURIComponent(one.job.id)}/complete`, { method: 'POST', internal: true, body: { ...finish, status: 'failed' } })).status, 409);
  assert.deepEqual(await (await request('/internal/jobs/claim', { method: 'POST', internal: true, body: { runner_id: 'pc-main' } })).json(), { job: null, resumed: false });
});

test('feed atomically publishes independently of audio, retries/conflicts and failed transaction rollback', async () => {
  const body = { publication_id: 'feed-test', category: 'economy', date: '2026-10-29', slot: 'AM', version: 1,
    news: [{ news_id: 'new-article', rank: 1, cluster_size: 4, title: '새 경제 뉴스', content: '본문' }],
    headlines: [{ headline: '새 경제 헤드라인', keywords: ['경제'] }] };
  const post = (payload: unknown) => request('/internal/publications/feed', { method: 'POST', internal: true, body: payload });
  const first = await post(body);
  assert.equal(first.status, 200);
  assert.deepEqual(await (await post(body)).json(), await first.json());
  assert.equal((await post({ ...body, news: [{ ...body.news[0], title: 'changed' }] })).status, 409);
  const headlines = await (await request('/v1/headlines?date=2026-10-29')).json();
  assert.equal(headlines.items[0].items[0].headline, '새 경제 헤드라인');
  assert.equal((await (await request('/v1/podcasts?date=2026-10-29')).json()).items.length, 0);
  const invalid = { ...body, publication_id: 'feed-rollback', version: 2, news: [
    { news_id: 'should-roll-back', rank: 1, cluster_size: 1, title: 'first insert' },
    { news_id: 'force-failure', rank: 2, cluster_size: 1, title: 'injected transaction failure' },
  ] };
  db.exec("CREATE TRIGGER reject_test_article BEFORE INSERT ON news_cards WHEN NEW.news_id='force-failure' BEGIN SELECT RAISE(ABORT,'test rollback'); END");
  assert.equal((await post(invalid)).status, 409);
  db.exec('DROP TRIGGER reject_test_article');
  assert.equal((await request('/v1/news/new-article')).status, 200);
  assert.equal((await request('/v1/news/should-roll-back')).status, 404);
  assert.equal((await request('/internal/publications/feed-rollback', { internal: true })).status, 404);
  const upgraded = { ...body, publication_id: 'feed-v2', version: 2, news: [{ ...body.news[0], title: 'v2' },
    { news_id: fixture.news[0]!.news_id, rank: 2, cluster_size: 1, title: 'same provider article across slots' }] };
  assert.equal((await post(upgraded)).status, 200);
  const moved = await (await request(`/v1/news/${fixture.news[0]!.news_id}`)).json();
  assert.equal(moved.date, '2026-10-29');
  assert.equal((await post({ ...body, publication_id: 'feed-stale' })).status, 409);
});

test('integrated podcast metadata/audio/version atomicity, allowlisted URL and recent keywords', async () => {
  const body = { publication_id: 'podcast-test', date: '2026-10-29', slot: 'AM', version: 1,
    script: '통합 브리핑', audio_url: 'https://audio.example.invalid/2026-10-29/v1.mp3', title: '오늘의 브리핑', covered_keywords: [['정책', '금리']], duration_sec: 600 };
  const post = (payload: unknown) => request('/internal/publications/podcast', { method: 'POST', internal: true, body: payload });
  assert.equal((await post({ ...body, audio_url: 'http://audio.example.invalid/v1.mp3' })).status, 400);
  assert.equal((await post({ ...body, audio_url: 'https://unapproved.example/v1.mp3' })).status, 400);
  assert.equal((await post(body)).status, 200);
  assert.equal((await post(body)).status, 200);
  assert.equal((await post({ ...body, script: 'mismatch' })).status, 409);
  const podcast = await (await request('/v1/podcasts/2026-10-29%3AAM')).json();
  assert.equal(podcast.script, body.script);
  assert.equal(podcast.audio_url, body.audio_url);
  assert.equal(podcast.title, body.title);
  assert.deepEqual(podcast.covered_keywords, body.covered_keywords);
  assert.equal(podcast.duration_sec, 600);
  const recent = await (await request('/internal/recent-keywords?lookback_hours=24', { internal: true })).json();
  assert.ok(recent.items.some((items: string[]) => items.includes('금리')));
});

test('consistent online backup restored separately, duplicate backup rejected and seed nonempty guard', async () => {
  const path = join(dir, 'restored.sqlite');
  const report = await backupAndVerify(db, path);
  assert.equal(report.integrity, 'ok');
  assert.equal(report.restored_query_match, true);
  assert.equal(report.counts.news_cards, 61);
  await assert.rejects(backupAndVerify(db, path), /new path/);
  await assert.rejects(seedFixture(db, auth, config), /empty/);
});

test('production config rejects unsafe URLs, placeholders and shared secrets', () => {
  assert.throws(() => readConfig({ BETTER_AUTH_URL: 'http://public.example', BETTER_AUTH_SECRET: config.BETTER_AUTH_SECRET, RUNNER_TOKEN: config.RUNNER_TOKEN }), /HTTPS/);
  assert.throws(() => readConfig({ BETTER_AUTH_URL: config.BETTER_AUTH_URL, BETTER_AUTH_SECRET: config.BETTER_AUTH_SECRET, RUNNER_TOKEN: config.BETTER_AUTH_SECRET }), /independent/);
});

test('database failures log safe structured codes and route patterns without request data', async t => {
  const log = t.mock.method(console, 'error', () => {});
  for (const [code, status] of [['SQLITE_BUSY', 500], ['SQLITE_FULL', 500], ['SQLITE_IOERR_WRITE', 500], ['SQLITE_CONSTRAINT_TRIGGER', 409]] as const) {
    const prepare = t.mock.method(db, 'prepare', () => {
      throw Object.assign(new Error('private database path / secret payload'), { code });
    });
    const response = await request('/readyz?private=query-token', { cookie: 'private-cookie' });
    assert.equal(response.status, status);
    const entry = log.mock.calls.at(-1)!.arguments[0];
    assert.equal(typeof entry, 'string');
    assert.deepEqual(JSON.parse(String(entry)), {
      event: 'api_error', error_class: 'Error', sqlite_code: code,
      status, method: 'GET', route: '/readyz',
    });
    assert.ok(!String(entry).includes('private'));
    assert.deepEqual(await response.json(), { error: status === 409 ? 'conflict' : 'internal_error' });
    prepare.mock.restore();
  }
});
