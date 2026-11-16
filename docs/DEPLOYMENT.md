# Deployment and backups

**Last verified:** 2026-11-16 (H-03 drill, on a clean checkout of the H-03 commit; record in `TRACKER.md`).

Vayam has two production deployments. This runbook covers the first; the second is described at the end.

| Deployment | What runs where | Frontend build | Cookies |
|---|---|---|---|
| **Single origin (this runbook)** | One host: `docker-compose.prod.yml` runs nginx (SPA + `/api` and `/ws` proxy), the API, PostgreSQL and MinIO | `ng build --configuration production` (`/api`, `/ws/websocket`) | `Secure; HttpOnly; SameSite=Lax` |
| Vercel + Render | SPA on Vercel (`frontend/vercel.json`), API on Render | `ng build --configuration production,render` (Render URLs) | `Secure; HttpOnly; SameSite=None` (cross-site) |

## 1. Host requirements

- Linux with Docker Engine 24+ and the Compose plugin (`docker compose version` ≥ 2.17, for `--wait`).
- Ports: only `HTTP_PORT` (default 80) is published. PostgreSQL, MinIO and the API stay on the internal network.
- **TLS in front.** The stack speaks plain HTTP; put a TLS-terminating proxy (Caddy, a host nginx with Certbot, a cloud load balancer, Cloudflare) in front of `HTTP_PORT` and have it send `X-Forwarded-Proto: https`. nginx passes that header on; the API trusts it (`server.forward-headers-strategy: framework`). The cookies are `Secure`, so **without HTTPS nobody can stay signed in**, except on `http://localhost`, which browsers treat as secure.
- Enough disk for the database, uploads (MinIO) and `/opt/backups`.

## 2. First deployment

```bash
git clone https://github.com/vishank020/Vayam.git /opt/vayam && cd /opt/vayam
cp .env.prod.example .env      # fill in DOMAIN and every secret
chmod 600 .env
docker compose -f docker-compose.prod.yml up -d --build --wait
```

`--wait` returns once PostgreSQL is healthy, `minio-ready` has seen MinIO answer, the API answers a public read (Flyway has migrated), and nginx is up. The compose project is **`vayam-prod`**: not `vayam`, which is the development stack's project name (both declare `postgres-data`/`minio-data`).

`.env` variables (template: [`.env.prod.example`](../.env.prod.example)):

| Variable | Required | Notes |
|---|---|---|
| `DOMAIN` | Yes | Public origin, e.g. `https://vayam.example.org`. Used for CORS and the links in emails |
| `DB_PASSWORD`, `JWT_SECRET`, `ENCRYPTION_SECRET`, `MINIO_ROOT_PASSWORD` | Yes | Generate each separately (`openssl rand -hex 32`); the JWT and encryption secrets must be ≥32 bytes. `MINIO_ROOT_USER`/`MINIO_ROOT_PASSWORD` must be URL-safe (hex, or letters and digits): the `mc` client reads them from a URL |
| `BREVO_API_KEY`, `BREVO_FROM_EMAIL` | **For signups** | Mail goes through the Brevo HTTP API. Registration needs the verification mail to go out: without a key the API runs but **every signup is refused** (400, no account kept) and the message is written to the API log |
| `MINIO_ROOT_USER`, `MINIO_REGION`, `HTTP_PORT`, `GIPHY_API_KEY` | No | Defaults: `minioadmin`, `us-east-1`, `80`, GIF picker off |

Check it, from the host:

```bash
curl -sI http://localhost/ | grep -i content-security-policy   # script-src lists sha256 hashes
curl -s -o /dev/null -w '%{http_code}\n' 'http://localhost/api/posts?size=1'   # 200
```

## 3. Updating

```bash
cd /opt/vayam && git pull
scripts/db-backup.sh                                       # a backup before every update
docker compose -f docker-compose.prod.yml up -d --build --wait
```

Flyway applies new migrations on start (`ddl-auto: validate`). Migrations are forward-only: to undo a release, restore the backup taken before it (section 5) and redeploy the previous commit.

## 4. Backups

[`scripts/db-backup.sh`](../scripts/db-backup.sh) dumps the database (`pg_dump --clean --if-exists --no-owner`, gzipped), checks the archive, copies it into the MinIO bucket `community-backups`, and prunes both copies after `RETENTION_DAYS` (30).

```bash
# daily at 03:00 (crontab -e on the host)
0 3 * * * /opt/vayam/scripts/db-backup.sh >> /var/log/vayam-backup.log 2>&1
```

| Setting | Default |
|---|---|
| `BACKUP_DIR` | `/opt/backups/postgres` |
| `RETENTION_DAYS` | `30` |
| `BACKUP_BUCKET` | `community-backups` |

**What is not covered.**

- **The MinIO copy is on the same host.** It survives a dropped database volume, not a lost machine. Copy `BACKUP_DIR` off the host (rsync, object storage, the provider's snapshots).
- **Uploads are not backed up by this script.** Avatars, covers and post media live in the MinIO bucket `community`. Mirror it separately (for example to another S3 target with `mc mirror`, run through the `mc` service) and keep it off the host. This step was not part of the H-03 drill.

## 5. Restore

[`scripts/db-restore.sh`](../scripts/db-restore.sh) **replaces the current database**. It stops the API, replays the dump in one transaction (`ON_ERROR_STOP`), and starts the API again; Flyway then validates the schema.

```bash
scripts/db-restore.sh /opt/backups/postgres/community_db-20261116T030000Z.sql.gz
# A dump that only exists in MinIO:
docker compose -f docker-compose.prod.yml run --rm --no-deps -T mc cat local/community-backups/<name> > <name>
```

It works on a fresh stack too: after losing the host, deploy (section 2) on a new one, then restore. The stack must be running (the restore talks to the `postgres` service).

## 6. Object storage image

MinIO's own images (`quay.io/minio/minio`, `minio/minio`, `minio/mc`) answer 401 since 2026, so a host without a cached copy could not start the stack. Both compose files use Chainguard's rebuild of the same server, `cgr.dev/chainguard/minio`, and its client `cgr.dev/chainguard/minio-client`, **pinned by digest** (Chainguard's free tier publishes only `:latest`).

- The images have no shell, `curl` or `mc` in the server. Readiness is the one-shot `minio-ready` service (`mc ready local`, which retries until MinIO answers); backups and restores use the on-demand `mc` service (`docker compose -f docker-compose.prod.yml run --rm --no-deps -T mc <command>`).
- **Updating:** `docker pull cgr.dev/chainguard/minio:latest` and `cgr.dev/chainguard/minio-client:latest`, copy the new `sha256:` digests (`docker image inspect --format '{{index .RepoDigests 0}}'`) into `docker-compose.prod.yml` and `docker-compose.yml`, then run `scripts/deploy-smoke.sh`.
- **A volume written by the old image:** that image ran as root; this one runs as uid 65532 and cannot write root-owned files (`file access denied`). Before the first start on an existing volume: `docker run --rm -v vayam-prod_minio-data:/data postgres:16-alpine chown -R 65532:65532 /data`. The development compose runs MinIO as root instead, to keep existing dev volumes readable.

## 7. Smoke test

[`scripts/deploy-smoke.sh`](../scripts/deploy-smoke.sh) builds and starts the stack under its own project name (`vayam-smoke`, port 8088) with throwaway secrets, checks it through nginx, and removes it. CI runs it after the test suites (`Deployment smoke` job).

It checks: the page and the SPA fallback; a CSP that allows the inline script **as the browser hashes it**; a bundle that calls `/api`, not the Render host; a public read through the proxy (database and migrations); 401 without a session; a refused signup leaving no account when mail is off; and `HttpOnly; Secure; SameSite=Lax` cookies.

## 8. What the H-03 drill did

On a clean checkout of the H-03 commit (Windows host, Docker Desktop):

1. `deploy-smoke.sh`: all checks passed; stack removed.
2. Section 2 with `HTTP_PORT=8089`: all four services healthy.
3. One verified user seeded in SQL (signup needs mail); in Chrome: no CSP violations, styles applied, sign-in through the UI, cookie `Secure; HttpOnly; SameSite=Lax`, a post created, the STOMP WebSocket connected.
4. `db-backup.sh`: 10 KiB dump on disk and in MinIO, identical checksums.
5. `down -v` (all volumes, the MinIO copy included), `up --wait` on empty volumes, `db-restore.sh` from the file on disk: 3 s, Flyway validated 53 migrations, sign-in and both posts back, WebSocket connected.

## 9. The Vercel + Render deployment

- **Frontend:** Vercel builds `frontend/` with `npx ng build --configuration production,render` (`vercel.json`) and serves `dist/frontend/browser`. The `render` build calls `https://vayam-backend.onrender.com` directly for the API and the WebSocket. `vercel.json` also rewrites `/api/*` to Render; the SPA does not use that rewrite.
- **Backend:** the API on Render. How Render builds and configures it lives in the Render dashboard, not in this repository. If it runs the `prod` profile, leave `COOKIE_SAME_SITE` unset there: the cookies must be `SameSite=None` to travel from the Vercel origin to Render (that is the default when it is blank).
- **Not covered by this runbook or the drill:** Render's environment, its database and its backups are managed in the Render and Vercel dashboards, outside this repository.
