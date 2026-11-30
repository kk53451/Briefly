# Briefly API capacity experiment

This harness sends one HTTP request per open arrival-rate iteration to an explicitly selected pilot API. It never calls Google, Kakao, news sites, AI providers or R2 audio URLs. An HTTP 200 alone is insufficient: article identity/filters, JSON contracts, session user identity and bookmark mutation responses are checked. A successful response with an invalid contract aborts immediately without logging its body or credentials. Bookmark persistence and cross-user isolation also require the API functional tests; load checks do not replace them.

## Prerequisites

1. Deploy the isolated pilot DB and API at verified public HTTPS. Use the actual Oracle shape; an E2 Micro result cannot establish A1 capacity. Keep production users and the existing Supabase deployment separate.
2. Run `npm run seed` in `api/` for 5,000 synthetic users, 20,000 articles and 50,000 bookmarks. The generated `.local/load-fixture.json` contains real signed session cookies. Keep it local and ignored. All sampled category/date/slot combinations must have headlines and playable podcast metadata. No audio bytes are requested by this test.
3. Ensure the fixture is from the deployed DB and the same Better Auth secret/base URL cookie configuration. Secure-cookie names change with HTTPS. Sessions must remain valid for at least six hours at each phase start. Never print the fixture.
4. Install official [Grafana k6](https://github.com/grafana/k6/releases) locally, verifying its published checksum. There are no npm dependencies for this harness. The validated version is k6 v2.3.0 (commit `e088784614`, Windows amd64). Set `--k6` to that executable.
5. Record the VM region/shape/OCPU/RAM/disk, free account allocation, deployment revision and dirty state, Node/SQLite/package/image versions, process count, logging/cache configuration, DB bytes/WAL settings and generator location. `--vm-manifest <path>` records a reference to this separately prepared, secret-free manifest.

The first experiment shares one persistent `--experiment` directory. Do not change directories to bypass its budget. On this machine D: is nearly full: put DBs, tools and results on C:. Keep only small sanitized review artifacts in the repository.

## Dry validation

```powershell
node --test load-tests/workload.test.js
python -m unittest discover -s load-tests -p test_run.py -v
python load-tests/run.py plan --candidate 400
```

The 400 RPS candidate protocol reserves **3,263,417 requests and 11,295 seconds (188.25 minutes)** including one boundary-arrival allowance per scenario and a 25-second startup/grace margin per phase. k6 can start an extra iteration at a duration boundary, so the actual count may exceed rate × duration by one per scenario. This leaves room for narrowing the search, within the hard 5,000,000-request and four-hour ceiling. Reservations are persisted before the generator starts and are never refunded after failure. The four-hour wall-clock window also prevents a paused experiment from silently continuing beyond its limit. An unfinished run blocks new runs until its actual process/result is reconciled. The lock is local concurrency protection; after a crash, inspect the recorded PID before removing a stale `budget.lock`.

## Run one phase

Only pass `--deployment-ready` after ownership, HTTPS and deployed fixture are confirmed. It is a deliberate execution flag; dry planning never sends traffic. Example, using an actual verified origin in place of the example:

```powershell
python load-tests/run.py run --stage smoke --rate 1 --target https://YOUR-VERIFIED-API --deployment-ready --fixture D:/Github/Briefly/api/.local/load-fixture.json --k6 C:/PATH/TO/k6.exe --experiment C:/Users/PC-CA/AppData/Local/Temp/briefly-load-20261028
```

For a local functional probe only, use `--stage probe --rate 10 --target http://127.0.0.1:PORT --allow-local --deployment-ready`. This schedules 100 nominal requests in ten seconds (101 reserved for a boundary arrival) and establishes no public/cloud capacity result. Public HTTP, URL credentials, query strings and paths are rejected before session cookies are loaded.

Run phases independently, preserving the same experiment directory:

| Stage | Rate | Duration |
| --- | --- | --- |
| `smoke` | 1 RPS | 2 minutes |
| `warmup` | 5 RPS | 3 minutes |
| `sweep` | 1, 5, 10, 25, 50, 100, 200, 400 RPS; one run each | 3 minutes each |
| `confirm` | Highest passing candidate; three independent runs | 30 minutes each |
| `spike` | Pass the confirmed base rate; harness applies 2× for 60s, then base for 120s | 3 minutes |
| `soak` | Floor of confirmed rate × 0.6, minimum1 | 60 minutes |

Stop increasing the search after a failed stage; narrow between the last passing and first failing rates if budget remains. Do not automatically run all higher rates. An operator must stop immediately on OOM, process/DB restart, data corruption or privacy failure. During soak, separately exercise synthetic publication and online backup/restore using the internal API and supported SQLite backup tooling; this harness does not possess the runner token or launch AI generation.

All eight endpoint latency thresholds are p95<500ms and p99<1,000ms; checks must be 100%, unexpected HTTP failure<1%, and dropped iterations zero. Dropped arrivals abort the stage when k6 evaluates thresholds. Each endpoint must receive traffic. Spike's endpoint latency thresholds apply to the **last recovery minute**, ending two minutes after the spike; the first recovery minute is retained separately. After 30 seconds, cumulative HTTP failure≥5% or cumulative p99≥5s aborts a stage. These are cumulative stage thresholds, not rolling windows. Do not weaken thresholds during measurement.

Default VUs are preallocated at max(20,1.5×base rate), with max(50,3×base rate). `--preallocated-vus` and `--max-vus` can be set explicitly and must be recorded consistently. Dropped arrivals or sustained generator CPU>80% require generator investigation before blaming the server. CPU100% on the API by itself does not prove a failed stage.

## Traffic and evidence

Every100 arrivals distribute 40 news lists,20 article details,5 headline lists,10 podcast metadata lists,5 substring searches,10 session reads,5 bookmark lists and5 bookmark writes. Writes alternate save/delete by block. Account selection spreads across fixture users, and reads mix25% hot articles with75% broader dates/categories. Parallel VUs clear their cookie jar before each request; authenticated operations send only the selected session. Public reads carry no cookie. Redirects and retries are disabled. TLS certificate verification stays on. The launcher overrides personal k6 configuration and removes inherited k6 environment/exporter/debug settings to prevent accidental credential logging.

Each run writes a sanitized manifest, `summary.json`, `k6.log`, and a budget receipt. Summary includes actual `http_reqs` count/rate, failures, checks, dropped iterations, endpoint p50/p95/p99 and DNS/TCP/TLS timing metrics. The requested arrival rate remains distinct from observed HTTP throughput. Metrics use fixed endpoint names instead of unique user/article URLs; cookies, response bodies and request headers are excluded.

On Windows, `monitor-generator.ps1` automatically samples generator CPU/RAM plus host CPU/available RAM/network every five seconds to `generator.csv`. Generator CPU is normalized by logical CPU count; network sums all interfaces and may double-count virtual adapters. Check the monitor exit code and actual CSV presence; missing monitoring is a validation gap. Other operating systems require an external generator monitor. Server CPU/RAM/event-loop lag/disk IO/SQLite busy/WAL/free-disk/network monitoring and restart detection must run independently on the VM; a passing k6 exit code alone does not establish those conditions.

`collect_results.py` can retrieve only the named pilot host log, API telemetry/error records and selected Docker state fields over strict-host-key SSH. It keeps raw evidence in the experiment directory, records its SHA256, and optionally adds sanitized per-phase metrics to `--manifest`. API/host sampling windows include generator startup and monitor drain; HTTP percentiles come directly from k6. Logged SQLite errors do not measure internal busy-wait duration. The collector does not restart containers, inspect environment variables or alter the DB.

After an intentional deployment/configuration change, retain the previous raw evidence and start a separately named epoch manifest. Use collector `--from-run N --epoch epoch2 --host-log /home/ubuntu/briefly-host-monitor-epoch2.jsonl` for the new group while retaining the same experiment budget. Changed fixture/publication state, image/container identity and generator VU limits must be explicit; do not merge groups into one sustained-capacity claim.

Maximum sustained RPS requires all three30-minute confirmations passing under the same deployed conditions, plus correctness/resource/recovery evidence. Report the highest passing **actual** throughput as a verified lower bound when constrained by test ceiling or generator capacity. One smoke run is only a functional check. Initial operating budget is60% of confirmed sustained throughput. Any MAU conversion is a separate assumption model, not measured users.

References: [constant arrival rate](https://grafana.com/docs/k6/latest/using-k6/scenarios/executors/constant-arrival-rate/), [thresholds](https://grafana.com/docs/k6/latest/using-k6/thresholds/), [built-in metrics](https://grafana.com/docs/k6/latest/using-k6/metrics/reference/), [execution control](https://grafana.com/docs/k6/latest/javascript-api/k6-execution/), [custom summaries](https://grafana.com/docs/k6/latest/results-output/end-of-test/custom-summary/).
