import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { bodyLimit } from 'hono/body-limit';
import { HTTPException } from 'hono/http-exception';
import { createHash, timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { z, ZodError } from 'zod';
import type { Config } from './config.js';
import type { Auth } from './auth.js';
import type { Db } from './db.js';
import * as schema from './validation.js';
import { youtubeSearch } from './youtube-search.js';

type Row = Record<string, unknown>;
type Job = { id: string; status: string; runner_id: string | null; result: string | null };
type Receipt = { publication_id: string; payload_hash: string };

function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value !== null && typeof value === 'object') {
    return `{${Object.entries(value).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0).map(([key, v]) => `${JSON.stringify(key)}:${canonical(v)}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

function decodeRow(row: Row) {
  const result = { ...row };
  for (const key of ['items', 'keywords', 'covered_keywords', 'result']) {
    if (typeof result[key] === 'string') result[key] = JSON.parse(result[key]);
  }
  return result;
}

export function createApp(db: Db, auth: Auth, config: Config, fetchYoutube: typeof fetch = fetch) {
  const app = new Hono();
  app.use('*', bodyLimit({ maxSize: 2 * 1024 * 1024 }));
  app.use('*', cors({
    origin: origin => config.trustedOrigins.includes(origin) ? origin : undefined,
    credentials: true, allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'Authorization'],
  }));
  app.onError((error, c) => {
    if (error instanceof ZodError || error instanceof SyntaxError) return c.json({ error: 'invalid_request' }, 400);
    if (error instanceof HTTPException) return c.json({ error: error.message }, error.status);
    const sqliteCode = 'code' in error && typeof error.code === 'string' && /^SQLITE_[A-Z0-9_]{1,64}$/.test(error.code)
      ? error.code : undefined;
    const status = sqliteCode?.startsWith('SQLITE_CONSTRAINT') ? 409 : 500;
    console.error(JSON.stringify({
      event: 'api_error', error_class: error.constructor.name,
      sqlite_code: sqliteCode, status, method: c.req.method, route: c.req.routePath,
    }));
    return c.json({ error: status === 409 ? 'conflict' : 'internal_error' }, status);
  });
  app.notFound(c => c.json({ error: 'not_found' }, 404));
  app.get('/healthz', c => c.json({ status: 'ok' }));
  app.get('/readyz', c => {
    db.prepare('SELECT count(*) FROM news_cards').get();
    return c.json({ status: 'ready' });
  });
  app.all('/api/auth/*', c => auth.handler(c.req.raw));

  function readList(table: 'news_cards' | 'headlines' | 'podcasts', raw: Record<string, string>, query?: string) {
    const values = schema.listQuery.parse(raw);
    if (table === 'podcasts' && values.category) throw new HTTPException(400, { message: 'podcasts_have_no_category' });
    const clauses: string[] = [];
    const params: (string | number)[] = [];
    for (const key of ['category', 'date', 'slot'] as const) {
      if (values[key]) { clauses.push(`${key} = ?`); params.push(values[key]); }
    }
    if (query) {
      clauses.push("(title LIKE ? ESCAPE '\\' OR content LIKE ? ESCAPE '\\')");
      const escaped = `%${query.replace(/[\\%_]/g, '\\$&')}%`;
      params.push(escaped, escaped);
    }
    let offset = 0;
    if (values.cursor) {
      const decoded = Buffer.from(values.cursor, 'base64url').toString();
      if (!/^\d{1,7}$/.test(decoded)) throw new HTTPException(400, { message: 'invalid_cursor' });
      offset = Number(decoded);
      if (offset > 1000000) throw new HTTPException(400, { message: 'invalid_cursor' });
    }
    const order = table === 'news_cards' ? 'date DESC, slot DESC, rank, news_id' : 'date DESC, slot DESC, id';
    const rows = db.prepare(`SELECT * FROM ${table} ${clauses.length ? `WHERE ${clauses.join(' AND ')}` : ''} ORDER BY ${order} LIMIT ? OFFSET ?`)
      .all(...params, values.limit + 1, offset) as Row[];
    const more = rows.length > values.limit;
    return {
      items: rows.slice(0, values.limit).map(decodeRow),
      next_cursor: more ? Buffer.from(String(offset + values.limit)).toString('base64url') : null,
    };
  }
  app.get('/v1/news', c => c.json(readList('news_cards', c.req.query())));
  app.get('/v1/headlines', c => c.json(readList('headlines', c.req.query())));
  app.get('/v1/podcasts', c => c.json(readList('podcasts', c.req.query())));
  app.get('/v1/radio/youtube/search', youtubeSearch(config.YOUTUBE_DATA_API_KEY, fetchYoutube));
  const catalogPath = config.RADIO_CATALOG_PATH ??
    new URL('../../native-android/app/src/main/assets/radio/catalog.json', import.meta.url);
  async function readRadioCatalog() {
    try {
      return schema.radioCatalog.parse(JSON.parse(await readFile(catalogPath, 'utf8')));
    } catch {
      throw new HTTPException(503, { message: 'radio_catalog_unavailable' });
    }
  }
  app.get('/v1/radio', async c => {
    const catalog = await readRadioCatalog();
    // Retain the latest approved AM/PM edition of each format independently.
    const programs = db.prepare(`SELECT channel,date,slot,format,title,audio_url,duration_ms FROM (
      SELECT *, row_number() OVER (PARTITION BY channel,slot,format ORDER BY date DESC) AS newest
      FROM radio_programs WHERE duration_ms BETWEEN 1000 AND 86400000) WHERE newest=1 ORDER BY slot,format`).all() as {
        channel: string; date: string; slot: string; format: string; title: string; audio_url: string; duration_ms: number;
      }[];
    for (const channel of catalog.channels) {
      const approved = programs.filter(p => p.channel === channel.id);
      if (approved.length) channel.programs = approved.map(p => ({
        id: [p.channel, p.date, p.slot, p.format].join('-'), title: p.title,
        uri: p.audio_url, startMs: 0, durationMs: p.duration_ms,
      }));
    }
    return c.json(catalog);
  });
  app.get('/v1/search', c => {
    const q = z.string().trim().min(1).max(100).parse(c.req.query('q'));
    return c.json(readList('news_cards', c.req.query(), q));
  });
  app.get('/v1/news/:id', c => {
    const row = db.prepare('SELECT * FROM news_cards WHERE news_id=?').get(c.req.param('id')) as Row | undefined;
    if (!row) throw new HTTPException(404, { message: 'not_found' });
    return c.json(decodeRow(row));
  });
  app.get('/v1/podcasts/:id', c => {
    const row = db.prepare('SELECT * FROM podcasts WHERE id=?').get(c.req.param('id')) as Row | undefined;
    if (!row) throw new HTTPException(404, { message: 'not_found' });
    return c.json(decodeRow(row));
  });

  const me = new Hono<{ Variables: { identity: NonNullable<Awaited<ReturnType<Auth['api']['getSession']>>> } }>();
  me.use('*', async (c, next) => {
    const identity = await auth.api.getSession({ headers: c.req.raw.headers });
    if (!identity) throw new HTTPException(401, { message: 'unauthorized' });
    c.set('identity', identity);
    if (!['GET', 'HEAD', 'OPTIONS'].includes(c.req.method)) {
      const origin = c.req.header('origin');
      if ((origin && !config.trustedOrigins.includes(origin)) || c.req.header('sec-fetch-site') === 'cross-site') {
        throw new HTTPException(403, { message: 'untrusted_origin' });
      }
    }
    await next();
  });
  me.get('/', c => c.json(c.get('identity')));
  me.get('/bookmarks', c => {
    const { limit, cursor } = schema.listQuery.extend({ cursor: z.string().max(160).optional() }).parse(c.req.query());
    const rows = db.prepare('SELECT news_id,snapshot,created_at FROM bookmarks WHERE user_id=? AND news_id>? ORDER BY news_id LIMIT ?')
      .all(c.get('identity').user.id, cursor ?? '', limit + 1) as { news_id: string; snapshot: string; created_at: string }[];
    return c.json({
      items: rows.slice(0, limit).map(row => ({ ...JSON.parse(row.snapshot) as Row, created_at: row.created_at })),
      next_cursor: rows.length > limit ? rows[limit - 1]!.news_id : null,
    });
  });
  me.put('/bookmarks/:newsId', c => {
    const row = db.prepare('SELECT * FROM news_cards WHERE news_id=?').get(c.req.param('newsId')) as Row | undefined;
    if (!row) throw new HTTPException(404, { message: 'not_found' });
    db.prepare('INSERT INTO bookmarks(user_id,news_id,snapshot,created_at) VALUES(?,?,?,?) ON CONFLICT(user_id,news_id) DO NOTHING')
      .run(c.get('identity').user.id, row.news_id, JSON.stringify(decodeRow(row)), new Date().toISOString());
    return c.json({ saved: true });
  });
  me.delete('/bookmarks/:newsId', c => {
    db.prepare('DELETE FROM bookmarks WHERE user_id=? AND news_id=?').run(c.get('identity').user.id, c.req.param('newsId'));
    return c.json({ saved: false });
  });
  app.route('/v1/me', me);

  const internal = new Hono();
  internal.use('*', async (c, next) => {
    const actual = Buffer.from(c.req.header('authorization') ?? '');
    const expected = Buffer.from(`Bearer ${config.RUNNER_TOKEN}`);
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
      throw new HTTPException(401, { message: 'unauthorized' });
    }
    await next();
  });
  internal.post('/jobs', async c => {
    const value = schema.enqueue.parse(await c.req.json());
    const id = `${value.kind}:${value.date}:${value.slot}`;
    db.prepare("INSERT INTO jobs(id,kind,date,slot,status,created_at) VALUES(?,?,?,?,'queued',?) ON CONFLICT(id) DO NOTHING")
      .run(id, value.kind, value.date, value.slot, new Date().toISOString());
    return c.json({ job: decodeRow(db.prepare('SELECT * FROM jobs WHERE id=?').get(id) as Row) });
  });
  internal.post('/jobs/claim', async c => {
    const value = schema.claim.parse(await c.req.json());
    const claimed = db.transaction(() => {
      const running = db.prepare("SELECT * FROM jobs WHERE status='running' LIMIT 1").get() as Job | undefined;
      if (running) {
        if (running.runner_id !== value.runner_id) throw new HTTPException(409, { message: 'runner_busy' });
        return { job: running, resumed: true };
      }
      const queued = db.prepare("SELECT * FROM jobs WHERE status='queued' ORDER BY created_at,id LIMIT 1").get() as Job | undefined;
      if (!queued) return { job: null, resumed: false };
      db.prepare("UPDATE jobs SET status='running',runner_id=?,started_at=? WHERE id=? AND status='queued'")
        .run(value.runner_id, new Date().toISOString(), queued.id);
      return { job: db.prepare('SELECT * FROM jobs WHERE id=?').get(queued.id) as Job, resumed: false };
    }).immediate();
    return c.json({ job: claimed.job ? decodeRow(claimed.job) : null, resumed: claimed.resumed });
  });
  internal.get('/jobs/:id', c => {
    const job = db.prepare('SELECT * FROM jobs WHERE id=?').get(c.req.param('id')) as Row | undefined;
    if (!job) throw new HTTPException(404, { message: 'not_found' });
    return c.json({ job: decodeRow(job) });
  });
  internal.post('/jobs/:id/complete', async c => {
    const value = schema.complete.parse(await c.req.json());
    const job = db.transaction(() => {
      const current = db.prepare('SELECT * FROM jobs WHERE id=?').get(c.req.param('id')) as Job | undefined;
      if (!current) throw new HTTPException(404, { message: 'not_found' });
      if (current.runner_id !== value.runner_id || !['running', value.status].includes(current.status)) {
        throw new HTTPException(409, { message: 'invalid_job_transition' });
      }
      if (current.status !== 'running' && canonical(JSON.parse(current.result ?? '{}')) !== canonical(value.result)) {
        throw new HTTPException(409, { message: 'job_result_conflict' });
      }
      if (current.status === 'running') {
        db.prepare('UPDATE jobs SET status=?,finished_at=?,result=? WHERE id=?')
          .run(value.status, new Date().toISOString(), JSON.stringify(value.result), current.id);
      }
      return db.prepare('SELECT * FROM jobs WHERE id=?').get(current.id) as Row;
    }).immediate();
    return c.json({ job: decodeRow(job) });
  });

  function publish(kind: 'feed' | 'podcast' | 'radio', target: string, value: { publication_id: string; version: number }, write: () => void) {
    const hash = createHash('sha256').update(canonical(value)).digest('hex');
    return db.transaction(() => {
      const receipt = db.prepare('SELECT * FROM publications WHERE publication_id=?').get(value.publication_id) as Receipt | undefined;
      if (receipt) {
        if (receipt.payload_hash !== hash) throw new HTTPException(409, { message: 'publication_payload_conflict' });
        return receipt;
      }
      const newest = db.prepare('SELECT max(version) AS version FROM publications WHERE kind=? AND target=?').get(kind, target) as { version: number | null };
      if (newest.version !== null && newest.version >= value.version) throw new HTTPException(409, { message: 'stale_publication_version' });
      write();
      db.prepare('INSERT INTO publications(publication_id,kind,payload_hash,target,version,created_at) VALUES(?,?,?,?,?,?)')
        .run(value.publication_id, kind, hash, target, value.version, new Date().toISOString());
      return db.prepare('SELECT * FROM publications WHERE publication_id=?').get(value.publication_id) as Receipt;
    }).immediate();
  }
  internal.post('/publications/feed', async c => {
    const value = schema.feedPublication.parse(await c.req.json());
    const target = `${value.category}:${value.date}:${value.slot}`;
    const receipt = publish('feed', target, value, () => {
      db.prepare('DELETE FROM news_cards WHERE category=? AND date=? AND slot=?').run(value.category, value.date, value.slot);
      const insert = db.prepare(`INSERT INTO news_cards(news_id,category,date,slot,rank,cluster_size,title,images,hero_image,provider_link_page,provider,byline,published_at,hilight,content,keywords,collected_at)
        VALUES(@news_id,@category,@date,@slot,@rank,@cluster_size,@title,@images,@hero_image,@provider_link_page,@provider,@byline,@published_at,@hilight,@content,@keywords,@collected_at)
        ON CONFLICT(news_id) DO UPDATE SET category=excluded.category,date=excluded.date,slot=excluded.slot,rank=excluded.rank,
          cluster_size=excluded.cluster_size,title=excluded.title,images=excluded.images,hero_image=excluded.hero_image,
          provider_link_page=excluded.provider_link_page,provider=excluded.provider,byline=excluded.byline,
          published_at=excluded.published_at,hilight=excluded.hilight,content=excluded.content,keywords=excluded.keywords,collected_at=excluded.collected_at`);
      for (const news of value.news) insert.run({ ...news, category: value.category, date: value.date, slot: value.slot,
        keywords: JSON.stringify(news.keywords), collected_at: news.collected_at ?? new Date().toISOString() });
      db.prepare(`INSERT INTO headlines(id,category,date,slot,items,headline_count,version,created_at) VALUES(?,?,?,?,?,?,?,?)
        ON CONFLICT(category,date,slot) DO UPDATE SET items=excluded.items,headline_count=excluded.headline_count,version=excluded.version,created_at=excluded.created_at`)
        .run(target, value.category, value.date, value.slot, JSON.stringify(value.headlines), value.headlines.length, value.version, new Date().toISOString());
    });
    return c.json(receipt);
  });
  internal.post('/publications/podcast', async c => {
    const value = schema.podcastPublication.parse(await c.req.json());
    const url = new URL(value.audio_url);
    if (url.protocol !== 'https:' || !config.audioOrigins.includes(url.origin) || url.username || url.password) {
      throw new HTTPException(400, { message: 'invalid_audio_origin' });
    }
    const target = `${value.date}:${value.slot}`;
    const receipt = publish('podcast', target, value, () => {
      db.prepare(`INSERT INTO podcasts(id,date,slot,script,audio_url,title,covered_keywords,duration_sec,version,created_at) VALUES(?,?,?,?,?,?,?,?,?,?)
        ON CONFLICT(date,slot) DO UPDATE SET script=excluded.script,audio_url=excluded.audio_url,title=excluded.title,covered_keywords=excluded.covered_keywords,duration_sec=excluded.duration_sec,version=excluded.version,created_at=excluded.created_at`)
        .run(target, value.date, value.slot, value.script, value.audio_url, value.title, JSON.stringify(value.covered_keywords), value.duration_sec, value.version, new Date().toISOString());
    });
    return c.json(receipt);
  });
  internal.post('/publications/radio', async c => {
    const value = schema.radioPublication.parse(await c.req.json());
    const url = new URL(value.audio_url);
    if (url.protocol !== 'https:' || !config.audioOrigins.includes(url.origin) || url.username || url.password ||
      !url.pathname.endsWith('/' + value.qc.sha256 + '.mp3')) {
      throw new HTTPException(400, { message: 'invalid_radio_audio' });
    }
    const catalog = await readRadioCatalog();
    if (!catalog.channels.some(channel => channel.id === value.channel)) {
      throw new HTTPException(400, { message: 'unknown_radio_channel' });
    }
    const target = [value.channel, value.date, value.slot, value.format].join(':');
    const receipt = publish('radio', target, value, () => {
      db.prepare(`INSERT INTO radio_programs(channel,date,slot,format,title,audio_url,duration_ms)
        VALUES(?,?,?,?,?,?,?) ON CONFLICT(channel,date,slot,format) DO UPDATE SET
        title=excluded.title,audio_url=excluded.audio_url,duration_ms=excluded.duration_ms`)
        .run(value.channel, value.date, value.slot, value.format, value.title, value.audio_url, value.duration_ms);
    });
    return c.json(receipt);
  });
  internal.get('/publications/:id', c => {
    const receipt = db.prepare('SELECT * FROM publications WHERE publication_id=?').get(c.req.param('id'));
    if (!receipt) throw new HTTPException(404, { message: 'not_found' });
    return c.json(receipt);
  });
  internal.get('/recent-keywords', c => {
    const hours = z.coerce.number().int().min(1).max(168).default(24).parse(c.req.query('lookback_hours'));
    const rows = db.prepare('SELECT covered_keywords FROM podcasts WHERE created_at>=? ORDER BY created_at DESC')
      .all(new Date(Date.now() - hours * 3600000).toISOString()) as { covered_keywords: string }[];
    return c.json({ items: rows.flatMap(row => JSON.parse(row.covered_keywords) as string[][]) });
  });
  app.route('/internal', internal);
  return app;
}
