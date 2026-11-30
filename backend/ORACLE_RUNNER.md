# Oracle pilot PC runner

The runner polls the separate Briefly pilot API. News collection, local models,
NotebookLM authentication and generated files remain on this PC. It opens no
inbound PC port and accepts only a fixed `scheduled_batch` job. Its modules use
the Python standard library; the CLI loads the backend's existing `python-dotenv`.

## Configuration and launch

Set these values in the ignored `backend/.env`:

```dotenv
BRIEFLY_API_URL=https://your-pilot-host.sslip.io
BRIEFLY_RUNNER_TOKEN=replace-with-the-api-RUNNER_TOKEN
BRIEFLY_RUNNER_ID=pc-main
BRIEFLY_STORAGE_BACKEND=oracle
R2_ENDPOINT=https://YOUR_32_CHARACTER_ACCOUNT_ID.r2.cloudflarestorage.com
R2_BUCKET=briefly-pilot-audio
R2_ACCESS_KEY_ID=replace-locally
R2_SECRET_ACCESS_KEY=replace-locally
R2_PUBLIC_BASE_URL=https://pub-YOUR_BUCKET.r2.dev
```

`BRIEFLY_RUNNER_TOKEN` must match the server's `RUNNER_TOKEN` and contain at least
32 non-whitespace characters. Give the R2 credential access only to this pilot
bucket. Never commit credentials, journals, generated audio, or signed sessions.
R2's public URL must also be in the API's `AUDIO_ORIGINS` allowlist.

From `backend/`:

```powershell
python -m app.tasks.cloud_runner --once
python -m app.tasks.cloud_runner
```

The default poll interval is 60 seconds. The default state directory is
`backend/outputs/cloud-runner/`, already covered by `backend/.gitignore`.
Use one stable runner ID and one state directory. The operating system holds a
process lock, released on exit/crash, to prevent two local workers using this
directory at once. A separate state directory is not a recovery mechanism.

HTTPS is required. For an explicit local API test only, use
`BRIEFLY_API_URL=http://127.0.0.1:3000` and `BRIEFLY_ALLOW_LOCAL_HTTP=1`.
That flag never permits HTTP authentication to a public hostname/IP. Redirects
are rejected rather than forwarding runner tokens or signed uploads.

## Execution and recovery contract

1. `POST /internal/jobs/claim` sends only `runner_id`. The API returns
   `{job, resumed}` and serializes claims. No command text comes from the API.
2. Before launch, the PC atomically records the job ID, date/slot, a fresh run ID
   and phase `running`. It rejects a job outside today's KST date, older than
   12 hours, or created more than five minutes in the future. This prevents the
   current date-based pipeline from relabelling an old backlog as today's news.
3. The fixed command is the current Python executable followed by
   `-m app.tasks.scheduler --time-slot AM|PM`, with `shell=False` and backend cwd.
   Logs and receipts are retained under the ignored state directory.
4. Before any pipeline invocation, the child receives these integration values:
   `BRIEFLY_STORAGE_BACKEND=oracle`, `BRIEFLY_RUN_ID`, `BRIEFLY_JOB_DATE`,
   `BRIEFLY_JOB_SLOT`, and `BRIEFLY_RUN_RECEIPT_PATH`.
5. The scheduler must atomically write this receipt only after its publication
   checks finish. An exit code of zero alone never establishes success:

   ```json
   {
     "date": "2026-10-28",
     "slot": "PM",
     "status": "succeeded",
     "result": {"feed_publications": 6, "podcast_publication": "stable-id"}
   }
   ```

   `status` is `succeeded` or `failed`; `result` is an object. The receipt is at
   most 64 KiB and must match the claimed date/slot. Missing/mismatched receipts
   fail the job. The scheduler must inspect actual feed/audio publication results
   and must not infer success merely from catching errors and reaching its end.
6. A completed local outcome is saved before reporting completion. A lost HTTP
   response retries the same completion, never the generation. If the parent
   runner died but the child left a valid completion receipt, restart reconciles
   that receipt without rerunning the pipeline.
7. An interrupted `running` journal without a child receipt, or a server-side
   resumed job without a local completion journal, stops with exit code 2.
   Inspect the run's log, generated artifacts, R2 object and publication receipts
   first. Do not delete journals, requeue, or mark success just to clear the stop.
   There is deliberately no automatic reset or reassignment command.

Connectivity failures retain journals and retry on the next interval. `--once`
returns 1 on a connection failure. Scheduler nonzero exit, missing/invalid receipt,
or expired job becomes a terminal failed outcome; it is not retried automatically.

## Publication boundary

`OraclePublishClient.from_env()` exposes:

- `publish_feed(publication_id=..., category=..., date=..., slot=...,
  version=1, news=[...], headlines=[...])`: one atomic category/date/slot feed.
  Pass already normalized rows with the same field names as `api/README.md`.
- `publish_podcast(publication_id=..., date=..., slot=..., version=1,
  script=..., audio_path=..., r2=R2AudioStore.from_env(), title=...,
  covered_keywords=[[...]], duration_sec=...)`: integrated date/slot episode.
- `recent_covered_keywords(lookback_hours=24)`: topic keyword sets from recently
  published integrated podcasts, retaining the previous-topic dedup boundary.
- `publication_receipt(publication_id)`: receipt or `None` for 404.

For the current scheduler's topic structures, call
`client.publish_topic_feed(topics, category_en, date_str, slot, headlines,
max_cards=20)` after headline generation. It maps the existing article/headline
fields and publishes both together. It omits `collected_at` from the retry payload;
the API records the first commit time. Module-level `save_podcast(...)` and
`fetch_recent_covered_keywords(...)` preserve the previous storage service's call
signatures without importing Supabase. The podcast wrapper raises if no completed
local audio exists; script-only work is not exposed as a playable episode.

These adapters require a retained `BRIEFLY_RUN_ID` containing 1–80 letters, digits,
underscores or hyphens. The runner supplies a UUID. A manually resumed store stage
must reuse its original ID. Adapter publication IDs include run/target identity.
`BRIEFLY_PUBLICATION_VERSION` defaults to `1`; set an explicitly larger positive
integer for an intentional replacement of an already published date/slot. Reusing
an existing target/version with a different run is rejected by the API.

Versions are positive integers and increase per feed/episode target. Preserve
the exact publication ID, version, normalized payload and local audio across
retries. The API rejects a changed payload reusing an ID and stale versions.
An existing receipt does not bypass the API's conflict checks: podcast retry
skips an unnecessary audio PUT but still POSTs metadata for payload verification.

R2 keys are `briefings/YYYY-MM-DD/AM|PM/<full-audio-SHA256>.mp3`. The client
streams one signed PUT, using S3 SigV4 region `auto`, content type `audio/mpeg`
and immutable cache metadata. A changed file cannot overwrite its previous
content-addressed key. The pilot limits one audio file to 100 MiB and publishes
metadata only after a successful upload. It does not create a bucket, change
public permissions, regenerate audio, or configure CORS. Keep the plan's total
pilot storage/request budget separately; this per-file guard is not an account
quota monitor. `r2.dev` is for limited development playback validation.

## Integration and verification boundary

The scheduler selects this client on `BRIEFLY_STORAGE_BACKEND=oracle`, validates
the intended date/slot before collection, publishes feeds atomically after
headline generation, and writes the receipt above. Its default Supabase path
remains selected when this setting is absent or `supabase`. On Oracle runs,
existing Discord and Loki destination variables are blanked unless
`BRIEFLY_ENABLE_PILOT_NOTIFICATIONS=1` is explicitly set. This prevents a pilot
from inheriting the existing deployment's message destinations.

The separate `podcast_from_summary.py --stage store` path also selects Oracle.
It retains `storage.json` and compares the API's published script, title, keyword
sets, duration and audio URL to local artifacts. It records `verified_metadata`
and explicitly records `audio_download_hash_verified=false`: this path does not
download R2 audio for a full post-upload hash comparison. Supabase imports remain
inside the default branch.

Targeted tests, without models, external uploads, or cloud credentials:

```powershell
python -m unittest test.test_cloud_runner test.test_oracle_publish_service test.test_oracle_pipeline -v
python -m py_compile app/tasks/cloud_runner.py app/services/oracle_publish_service.py app/tasks/scheduler.py app/tasks/podcast_from_summary.py
```

The tests establish local state/retry, request construction, signature headers,
immutable key handling and credential transport restrictions. Actual R2 signature
acceptance, cloud-to-PC scheduling, public HTTPS, CORS, Range playback and
integrated publication require deployment smoke tests.

Reference: [Cloudflare R2 S3 compatibility](https://developers.cloudflare.com/r2/api/s3/api/)
documents the account endpoint and `auto` signing region.
