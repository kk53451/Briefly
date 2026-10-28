import { createHmac } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { getCookies } from 'better-auth/cookies';
import { readConfig, type Config } from './config.js';
import { openDatabase, migrateApp, type Db } from './db.js';
import { createAuth, type Auth } from './auth.js';

export async function seedFixture(db: Db, auth: Auth, config: Config, counts = { users: 5000, news: 20000, bookmarks: 50000 }) {
  for (const table of ['user', 'news_cards', 'bookmarks', 'podcasts', 'jobs', 'publications']) {
    if ((db.prepare(`SELECT count(*) AS n FROM ${table}`).get() as { n: number }).n !== 0) throw new Error('Seed requires an empty isolated database');
  }
  if (counts.users < 2 || counts.news < 20 || counts.bookmarks > counts.users * counts.news) throw new Error('Invalid fixture counts');
  const created = new Date();
  const expires = new Date(created.getTime() + 24 * 3600000);
  const context = await auth.$context;
  const cookieName = getCookies(auth.options).sessionToken.name;
  const users: { id: string; cookie: string }[] = [];
  // Session creation uses Better Auth's adapter; only offline seed tooling has this capability.
  for (let i = 0; i < counts.users; i++) {
    const user = await context.internalAdapter.createUser({ name: `Synthetic ${i}`, email: `fixture-${i}@example.invalid`, emailVerified: true }, { method: 'admin' });
    const session = await context.internalAdapter.createSession(user.id, false);
    if (!session || session.expiresAt.getTime() < expires.getTime() - 60000) throw new Error('Unexpected fixture session lifetime');
    const signed = `${session.token}.${createHmac('sha256', config.BETTER_AUTH_SECRET).update(session.token).digest('base64')}`;
    users.push({ id: user.id, cookie: `${cookieName}=${encodeURIComponent(signed)}` });
  }
  const categories = ['politics', 'economy', 'world', 'society', 'technology'];
  const news: { news_id: string; category: string; date: string; slot: string }[] = [];
  const insert = db.prepare(`INSERT INTO news_cards(news_id,category,date,slot,rank,cluster_size,title,provider,content,keywords,collected_at)
    VALUES(?,?,?,?,?,?,?,?,?,?,?)`);
  const bookmark = db.prepare('INSERT INTO bookmarks(user_id,news_id,snapshot,created_at) VALUES(?,?,?,?)');
  db.transaction(() => {
    for (let i = 0; i < counts.news; i++) {
      const category = categories[Math.floor(i / 20) % categories.length]!;
      const dayIndex = Math.floor(i / 200);
      const date = new Date(Date.UTC(2026, 9, 28 - dayIndex)).toISOString().slice(0, 10);
      const item = { news_id: `fixture-news-${String(i).padStart(6, '0')}`, category, date, slot: Math.floor(i / 100) % 2 === 0 ? 'AM' : 'PM' };
      const keyword = ['경제', '정책', '기술'][i % 3]!;
      insert.run(item.news_id, category, date, item.slot, i % 20 + 1, i % 30 + 1, `${keyword} 합성 뉴스 ${i}`, 'Fixture Press', `${keyword} 검증용 기사입니다. `.repeat(40), JSON.stringify([keyword, '검증']), created.toISOString());
      news.push(item);
    }
    for (let i = 0; i < counts.bookmarks; i++) {
      const userIndex = i % counts.users;
      const articleIndex = (Math.floor(i / counts.users) * 37 + userIndex) % counts.news;
      const row = db.prepare('SELECT * FROM news_cards WHERE news_id=?').get(news[articleIndex]!.news_id) as Record<string, unknown>;
      row.keywords = JSON.parse(String(row.keywords));
      bookmark.run(users[userIndex]!.id, news[articleIndex]!.news_id, JSON.stringify(row), created.toISOString());
    }
    for (let i = 0; i < Math.ceil(counts.news / 20); i++) {
      const item = news[i * 20]!;
      db.prepare('INSERT INTO headlines(id,category,date,slot,items,headline_count,version,created_at) VALUES(?,?,?,?,?,?,1,?)')
        .run(`${item.category}:${item.date}:${item.slot}`, item.category, item.date, item.slot, JSON.stringify([{ headline: `${item.category} 합성 헤드라인`, summary: '검증용 요약', keywords: ['경제'] }]), 1, created.toISOString());
    }
  })();
  const podcastIds: string[] = [];
  const audioOrigin = config.audioOrigins[0] ?? 'https://example.invalid';
  const uniqueSlots = new Map(news.map(item => [`${item.date}:${item.slot}`, item]));
  db.transaction(() => {
    for (const [id, item] of uniqueSlots) {
      db.prepare('INSERT INTO podcasts(id,date,slot,script,audio_url,title,covered_keywords,duration_sec,version,created_at) VALUES(?,?,?,?,?,?,?,?,1,?)')
        .run(id, item.date, item.slot, '합성 브리핑 대본입니다.', `${audioOrigin}/fixture/${id.replaceAll(':', '-')}.mp3`, '합성 통합 브리핑', JSON.stringify([['경제', '정책']]), 600, created.toISOString());
      podcastIds.push(id);
    }
  })();
  const first = users[0]!;
  const session = await auth.api.getSession({ headers: new Headers({ cookie: first.cookie }) });
  if (session?.user.id !== first.id) throw new Error('Signed fixture session failed Better Auth validation');
  db.pragma('wal_checkpoint(TRUNCATE)');
  return { schema_version: 1, seed: 'briefly-pilot-v1', created_at: created.toISOString(), expires_at: expires.toISOString(), counts,
    users, news, podcast_ids: podcastIds, search_queries: ['경제', '정책', '기술'] };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const config = readConfig();
  const db = openDatabase(config.DATABASE_PATH);
  try {
    const auth = await createAuth(db, config);
    migrateApp(db);
    const fixture = await seedFixture(db, auth, config);
    const output = resolve('.local/load-fixture.json');
    mkdirSync(dirname(output), { recursive: true });
    writeFileSync(output, JSON.stringify(fixture), { mode: 0o600 });
    console.info(JSON.stringify({ ...fixture.counts, database_bytes: db.prepare('PRAGMA page_count').pluck().get() as number * (db.prepare('PRAGMA page_size').pluck().get() as number), fixture_path: output, expires_at: fixture.expires_at }));
  } finally { db.close(); }
}
