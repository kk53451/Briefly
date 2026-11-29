# Briefly pilot API

Node.js 22 LTS, Hono, Better Auth and SQLite. This is a separate pilot; it does not migrate or modify Supabase data. The radio catalog uses the Android client's camelCase fields. Other Briefly API responses use snake_case.

## Run

`npm ci`, copy `.env.example` to `.env` and set independent random secrets, then `npm run build` and `npm start`. Development: `npm run dev`. Node loads `.env` through `--env-file-if-exists`. Database migrations run at startup. `npm test` and `npm run typecheck` verify the local contract.

## HTTP contract

Public reads return `{items: [...], next_cursor: string|null}`. Details return one object; unknown IDs return 404. Errors return `{error: string}`. Query parameters: `category`, ISO `date`, `slot=AM|PM`, `limit=1..100` (default 20), opaque `cursor`. Reads default to newest date, PM before AM, rank then ID. Search additionally requires `q` (1–100 characters), performs escaped substring matching in Korean title/content, and returns at most 100 results. This baseline is SQLite substring search, not semantic search.

| Method | Path | Result |
| --- | --- | --- |
| GET | `/healthz`, `/readyz` | Process and database checks |
| GET/POST | `/api/auth/*` | Better Auth standard handlers; Google/Kakao when configured |
| GET | `/v1/me` | Session's user; 401 without a valid session |
| GET | `/v1/news`, `/v1/news/:id` | Article list/detail (`news_id`, `category`, `date`, `slot`, `rank`, `cluster_size`, `title`, `images`, `hero_image`, `provider_link_page`, `provider`, `byline`, `published_at`, `hilight`, `content`, `keywords`, `collected_at`) |
| GET | `/v1/headlines` | Headline groups with decoded `items` JSON and `version` |
| GET | `/v1/podcasts`, `/v1/podcasts/:id` | Published script/audio metadata, `audio_url`, `version` |
| GET | `/v1/search?q=...` | Article search |
| GET | `/v1/me/bookmarks` | Own bookmarks only |
| PUT/DELETE | `/v1/me/bookmarks/:newsId` | Idempotent save/delete; PUT snapshots the server article |

Browser mutations require the configured trusted Origin (or a same-origin request). Session identity never comes from request bodies. Native clients can omit Origin. Better Auth uses its signed session cookie; no test authentication endpoint exists.

## Channel radio

`GET /v1/radio/youtube/search?q=...&license=any` searches public YouTube videos by relevance. Enable YouTube Data API v3 and configure `YOUTUBE_DATA_API_KEY` on the API server. Restrict the key to that API. The optional `license=creativeCommon` selects videos tagged Creative Commons by the uploader. Briefly verifies separate recording rights before queuing radio audio. The response is `{items:[{videoId,title,channelTitle,thumbnailUrl}]}` in YouTube result order. Queries accept 1–160 characters. Identical concurrent searches share an upstream call and successful responses stay in memory for five minutes. Missing credentials return 503, an exhausted quota or saturated search pool returns 429, and upstream failures return 502 or 504. An empty successful result returns 200 with an empty list.

`GET /v1/radio` returns the catalog with `channels` and `tracks`. Each channel defines its ordered spoken programs and default music IDs. The Android player calculates the same 24-hour schedule from these durations. The default catalog is `native-android/app/src/main/assets/radio/catalog.json` in this checkout. For an API-only deployment, set `RADIO_CATALOG_PATH` to the installed catalog JSON. An `asset:///` entry must refer to an asset bundled with the client. Use HTTPS URLs for new recordings. Catalog editors maintain the recording version, authorized request use, attribution and exact YouTube video IDs for music.

From `backend/`, a completed `app.tasks.news_summary` run can generate and publish a channel corner:

```powershell
python -X utf8 -m app.tasks.radio --run-dir outputs/news_run --channel culture --format news --slot AM --publish
```

Use the actual news-run directory. For a commentary segment choose `--format opinion`. The channel must match a category in the run and a channel ID in the deployed catalog. The command uses only that category's source articles. It uses the existing NotebookLM login, FFmpeg/ffprobe, `requirements-eval.txt` Whisper environment and the configured OpenAI evaluation model. Publishing uses the existing runner credentials, R2 settings and API `AUDIO_ORIGINS` described in [the runner guide](../backend/ORACLE_RUNNER.md). Without `--publish`, the recording and QC report stay in the run directory.

The gate decodes the entire MP3, transcribes its speech with Whisper and evaluates the transcript against the source articles. Passing requires a broadcast-ready verdict and a source-fidelity score of at least 4/5. Inspect `radio/<channel>/<format>/<slot>/<version>/qc.json` for a flagged recording or failed check. After resolving a transient QC failure, `--recheck` evaluates the saved recording again. Generate a replacement recording with a higher `--version`. Re-running a successful publication reuses the immutable audio and receipt. Failed checks leave the last approved programming available. The feed retains the newest approved edition of each AM/PM news and opinion corner for each channel.

`POST /internal/publications/radio` accepts the runner token, edition identity, version, title, measured duration, immutable audio URL and the QC verdict. The endpoint checks the audio origin and digest, publishes the program and its receipt in one transaction, and rejects a conflicting retry.

## Runner contract

All `/internal/*` calls require `Authorization: Bearer <RUNNER_TOKEN>` (at least 32 characters). One runner per deployment. No arbitrary command is accepted.

- `POST /internal/jobs` body `{date:"2026-10-28",slot:"AM",kind:"scheduled_batch"}` → `{job}`. Identity is `scheduled_batch:date:slot`; repeated enqueue returns the same job.
- `POST /internal/jobs/claim` body `{runner_id:"pc-main"}` → `{job: object|null,resumed:boolean}`. A running job is returned to the same runner with `resumed:true` for local resume/reconciliation. A fresh claim or empty queue returns `resumed:false`. Another runner gets 409. No expiration or automatic reassignment. A resumed job with no local journal must not be regenerated automatically.
- `GET /internal/jobs/:id` → `{job}`.
- `POST /internal/jobs/:id/complete` body `{runner_id:"pc-main",status:"succeeded"|"failed",result:{...}}` → `{job}`. The claiming runner must match. Repeating the same completion is harmless; changing a terminal state returns 409.
- `POST /internal/publications/feed` body `{publication_id,category,date,slot,version,news:[article...],headlines:[{headline,summary,topic_id,cluster_size,representative_news_id,representative_title,representative_image,representative_hero_image,representative_press,keywords}]}`. Article IDs/ranks/title/cluster_size are required; category/date/slot come from the envelope. Replaces only that category/date/slot's feed in a transaction, independently of audio. `publication_id` retries with identical normalized payload return the recorded result; changed payload under the same ID returns 409. Versions must increase for that target. Headline fields except `headline` have empty defaults.
- `POST /internal/publications/podcast` body `{publication_id,date,slot,version,script,audio_url,title,covered_keywords,duration_sec}`. These are integrated briefings, unique by date/slot, without a category. `title` and `duration_sec` may be null; `covered_keywords` is `string[][]` (default empty). Audio URL must be HTTPS and on an explicitly configured `AUDIO_ORIGINS` origin. Publish only after immutable R2 object upload succeeds. Atomic script/audio/version replacement with the same retry rules.
- `GET /internal/publications/:publicationId` → publication receipt, or 404 for recovery checks.
- `GET /internal/recent-keywords?lookback_hours=24` (1–168 hours) → `{items:string[][]}` containing recent podcasts' flattened `covered_keywords` for pipeline deduplication.

Receipts contain `publication_id,kind,payload_hash,target,version,created_at`. Hashing uses the normalized validated payload, including defaults; retry POST for authoritative conflict checks instead of interpreting a GET receipt as proof that a changed payload was saved.

Article identity follows the existing pipeline's `news_id` upsert behavior: if a provider article reappears in another slot/category, its single current article record moves to the newly published feed. Bookmarks retain their saved snapshot. Offset cursors are intended for a stable feed during browsing; a publication between pages can change page membership.

Jobs have `id,kind,date,slot,status,runner_id,created_at,started_at,finished_at,result`. Dates use Korea schedule dates; the scheduler must pass the intended date/slot explicitly. No AI generation happens in this API.

## Synthetic data and backup

`npm run seed` creates an empty pilot database with 5,000 synthetic users, 20,000 articles and 50,000 bookmarks. It refuses a non-empty database. It writes `.local/load-fixture.json` containing real signed Better Auth session cookies, fixed dataset IDs and manifest counts; never commit or print this file. Sessions expire 24 hours after seeding; regenerate an isolated test DB before a long run. Seeding is offline tooling and is not an API login bypass.

The fixture shape is `{schema_version:1,seed,created_at,expires_at,counts:{users,news,bookmarks},users:[{id,cookie}],news:[{news_id,category,date,slot}],podcast_ids:[...],search_queries:[...]}`. `cookie` is a full signed Cookie header value. User/session identities are intentionally random on every run; the article dataset is deterministic. Windows does not implement POSIX mode bits; keep the ignored fixture in the local account directory/workspace and do not share it.

`npm run backup -- <new-backup-path>` creates a consistent SQLite online backup and verifies its integrity and table counts against a separate restored connection. Do not copy a live WAL database file. Keep backup paths outside public directories.

Google/Kakao credentials and externally registered callbacks, ARM64 execution, HTTPS, R2 Range/CORS and cloud load capacity require deployment validation. Local tests do not establish those claims.

Unexpected API failures and SQLite constraint conflicts emit one structured JSON error line with `event`, error class, SQLite error code when present, HTTP status, method and matched route pattern. Messages, stack traces, raw URLs/query strings, headers, cookies and request bodies are excluded. Use these lines to distinguish `SQLITE_BUSY`, `SQLITE_FULL` and I/O failures during load tests; no diagnostic HTTP endpoint exposes them.

References: [Hono Node](https://hono.dev/docs/getting-started/nodejs), [Better Auth Hono](https://better-auth.com/docs/integrations/hono), [Better Auth SQLite](https://better-auth.com/docs/adapters/sqlite), [SQLite backup](https://www.sqlite.org/backup.html).
