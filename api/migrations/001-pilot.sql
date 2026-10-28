CREATE TABLE IF NOT EXISTS news_cards (
 news_id TEXT PRIMARY KEY, category TEXT NOT NULL, date TEXT NOT NULL,
 slot TEXT NOT NULL CHECK(slot IN ('AM','PM')), rank INTEGER NOT NULL,
 cluster_size INTEGER NOT NULL, title TEXT NOT NULL, images TEXT, hero_image TEXT,
 provider_link_page TEXT, provider TEXT, byline TEXT, published_at TEXT, hilight TEXT,
 content TEXT, keywords TEXT NOT NULL DEFAULT '[]', collected_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS news_feed ON news_cards(date DESC,slot DESC,rank,news_id);
CREATE INDEX IF NOT EXISTS news_category_feed ON news_cards(category,date DESC,slot DESC,rank,news_id);
CREATE TABLE IF NOT EXISTS headlines (
 id TEXT PRIMARY KEY, category TEXT NOT NULL, date TEXT NOT NULL,
 slot TEXT NOT NULL CHECK(slot IN ('AM','PM')), items TEXT NOT NULL,
 headline_count INTEGER NOT NULL, version INTEGER NOT NULL, created_at TEXT NOT NULL,
 UNIQUE(category,date,slot)
);
CREATE INDEX IF NOT EXISTS headlines_feed ON headlines(date DESC,slot DESC,category);
CREATE TABLE IF NOT EXISTS podcasts (
 id TEXT PRIMARY KEY, date TEXT NOT NULL, slot TEXT NOT NULL CHECK(slot IN ('AM','PM')),
 script TEXT NOT NULL, audio_url TEXT NOT NULL, title TEXT, covered_keywords TEXT NOT NULL,
 duration_sec INTEGER, version INTEGER NOT NULL, created_at TEXT NOT NULL,
 UNIQUE(date,slot)
);
CREATE INDEX IF NOT EXISTS podcasts_feed ON podcasts(date DESC,slot DESC);
CREATE TABLE IF NOT EXISTS bookmarks (
 user_id TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
 news_id TEXT NOT NULL, snapshot TEXT NOT NULL, created_at TEXT NOT NULL,
 PRIMARY KEY(user_id,news_id)
);
CREATE INDEX IF NOT EXISTS bookmarks_feed ON bookmarks(user_id,created_at DESC,news_id);
CREATE TABLE IF NOT EXISTS jobs (
 id TEXT PRIMARY KEY, kind TEXT NOT NULL CHECK(kind='scheduled_batch'), date TEXT NOT NULL,
 slot TEXT NOT NULL CHECK(slot IN ('AM','PM')), status TEXT NOT NULL CHECK(status IN ('queued','running','succeeded','failed')),
 runner_id TEXT, created_at TEXT NOT NULL, started_at TEXT, finished_at TEXT, result TEXT,
 UNIQUE(kind,date,slot)
);
CREATE INDEX IF NOT EXISTS jobs_claim ON jobs(status,created_at,id);
CREATE TABLE IF NOT EXISTS publications (
 publication_id TEXT PRIMARY KEY, kind TEXT NOT NULL, payload_hash TEXT NOT NULL,
 target TEXT NOT NULL, version INTEGER NOT NULL, created_at TEXT NOT NULL,
 UNIQUE(kind,target,version)
);
PRAGMA user_version = 1;
