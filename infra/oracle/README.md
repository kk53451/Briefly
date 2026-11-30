# Oracle pilot deployment

Use only a dedicated free-eligible VM in the account's home region. A1 capacity and E2 Micro capacity are separate; results from a 1 GB Micro must not be represented as A1 results. Do not upgrade the account or use a paid fallback automatically.

## Deploy

1. Create Ubuntu 24.04 (aarch64 for A1, x86_64 for E2). Use a dedicated SSH public key; keep the private key outside this checkout. Allow TCP 22 only from the operator's current public IPv4 /32; allow public TCP 80/443. Do not expose 3000 or database files. Keep OCI's metadata/console protections enabled.
2. Upload `api/` and `infra/oracle/` excluding node_modules, .env, data, fixtures and backups to `/opt/briefly`. Run `sudo bash /opt/briefly/infra/oracle/bootstrap.sh` on the VM. The script installs Docker from its official Ubuntu apt repository, preserves existing firewall rules and opens web ports only. OCI security lists still need matching ingress rules.
3. Set `API_DOMAIN` to the public IP in hyphenated `sslip.io` format. Create `.env` with independent random auth and runner secrets, `BETTER_AUTH_URL=https://<domain>` and the verified audio origin. Keep `.env` mode 0600 owned by ubuntu. Docker's API listens only inside its network.
4. `cd /opt/briefly/infra/oracle && sudo docker compose build && sudo docker compose up -d`. Check HTTPS `/healthz` and `/readyz` from the operator PC; verify the public certificate, redirects and container health. Shared DNS certificate quotas may block TLS; do not send credentials over public HTTP or suppress certificate verification.
5. Preserve the data directory and Caddy volumes when replacing containers. The image uses Node 22 and supports both architectures, but each architecture requires an actual deployment check. Record actual image IDs and Node/SQLite/dependency versions for every measurement. Tags alone do not establish repeatability.

The local Dockerfile currently builds at most one API image. On a 1 GB Micro, compilation can exceed available memory; a temporary build-only swap file may be needed. Record its use and remove or disable it before interpreting memory pressure during capacity tests. Never describe a swap-assisted result as a different memory configuration.

## Fixture and backup

Seed a new isolated database with `api/npm run seed` on the operator PC, then transfer the consistent, closed database to `data/briefly.sqlite`. Do not seed or overwrite a live database. Synthetic session signatures depend on the deployment's auth secret and HTTPS cookie name, so seed with the same private environment and target URL. Keep the generated fixture on the operator PC. It contains authentication cookies and must never be served or committed.

Online backup on the VM: `sudo docker compose exec -T api node dist/backup.js /app/backups/<new-name>.sqlite`. This creates and validates a separate restored database. Download backups privately; a backup on the same boot disk is not disaster recovery. Never copy a live WAL database file directly or automatically replace the active database with a backup. Restart persistence and restore tests must be recorded separately.

## Timers and PC execution

Copy `briefly-enqueue@.service`, `briefly-am.timer`, `briefly-pm.timer` into `/etc/systemd/system/`, then run `sudo systemctl daemon-reload` and `sudo systemctl enable --now briefly-am.timer briefly-pm.timer`. Verify `systemctl list-timers briefly-*`. They enqueue at 05:00/16:00 Korea time and do not run AI on the VM. These files are not enabled by deployment alone; enable only after PC publication works. Missed boot-time runs do not create stale jobs (`Persistent=false`).

The operator PC runs `python -m app.tasks.cloud_runner` from `backend/`; see `backend/ORACLE_RUNNER.md`. Keep R2 and model credentials on the PC. Interrupted jobs require receipt reconciliation, not automatic regeneration. Existing Supabase and clients remain intact until this pilot is validated.

## References

- [Docker Ubuntu installation](https://docs.docker.com/engine/install/ubuntu/)
- [Caddy public HTTPS requirements](https://caddyserver.com/docs/automatic-https)
- [Oracle Always Free resources](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm)
- [R2 developer public address limitations](https://developers.cloudflare.com/r2/buckets/public-buckets/)
