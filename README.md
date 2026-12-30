# Trellis

[![Frontend](https://img.shields.io/badge/frontend-React%2019%20%2B%20TypeScript-61dafb?style=flat-square)](apps/web)
[![Backend](https://img.shields.io/badge/backend-NestJS%2011%20%2B%20PostgreSQL-e0234e?style=flat-square)](apps/api)
[![Build](https://img.shields.io/badge/build-Vite%208-646cff?style=flat-square)](apps/web)

A student money app built around one question: what can I actually spend? Trellis brings transactions in from a bank message, a CSV statement, or an env-gated open-banking link, detects recurring bills and subscriptions, reserves them, and calculates safe-to-spend plus forecasts, affordability checks and goal/semester plans. Finance records stay in the browser; the account is only for sign-in.

## What it does

- **Safe to spend** = recorded balance − bills due in the next 30 days − unpaid big costs due in the next 30 days. Expected income is never counted.
- **Ingestion**: paste or share (PWA share target) a bank SMS/notification, upload or paste a CSV statement with column mapping and duplicate skipping, or connect a bank via the GoCardless adapter when provider credentials are configured.
- **Automatic helpers**: categorization rules (EN/HU keywords), recurring-bill detection with price-rise alerts, duplicate-charge alerts, a "can I afford it?" check, month-end forecast and monthly baseline.
- **Plan**: bills (auto-detected and scheduled, mark paid), income sources, semesters with big costs and monthly set-aside.
- **Goals**: reverse calculator (required monthly/weekly), four scenarios, milestones at 25/50/75/100% with real amounts.
- **Transactions**: live filters, totals, edit category/merchant/date/note, delete, manual add fallback.
- **Settings**: English-only UI, fixed currency, starting balance, JSON export, delete-all with confirmation, sign out.
- **Design**: approved garden-editorial Trellis identity — user-supplied pixel trellis X mark, warm forest/sage/gold dark-only app tokens, fixed paper/forest/garden art bands on landing, pixel-garden canvas plates, translucent island navbar, balance-first app with dark sidebar on desktop and equal-width floating tabs on mobile.
- Installs as a PWA (Workbox app shell + share target).

## Running it locally

You'll need Node 22.12+ (Node 24 recommended for the test runner and smoke script), Docker, and Chrome (for the browser smoke check).

```bash
npm install
sh scripts/setup-local-env.sh      # writes gitignored .env with generated auth and backup secrets
docker compose up -d db
npm run db:migrate
npm run dev
```

`setup-local-env.sh` picks free local ports to avoid clashing with other projects: Postgres host port `55432`, API `3210`, web `5240` (override with `POSTGRES_PORT`, `PORT`, `WEB_PORT` or pass `--reset`). It writes the same root `.env` keys consumed by `compose.yaml`, including `BETTER_AUTH_SECRET`, `BACKUP_MASTER_KEY`, `WEB_ORIGINS`, and the legacy `WEB_ORIGIN` for local tools. The frontend runs at `http://localhost:5240`, liveness is at `http://localhost:3210/api/health/live`, and readiness is at `http://localhost:3210/api/health/ready`.

Sign-up/sign-in use Better Auth against the local Postgres. Passwords must be at least 8 characters. Re-run `sh scripts/setup-local-env.sh --reset` to regenerate the local env file.

If you already use the default ports (5432/3000/5173) and prefer them, edit `.env` accordingly and set `WEB_ORIGINS`/`BETTER_AUTH_URL` (and `WEB_ORIGIN` for local smoke/auth scripts) to the web origin.

## Connecting a bank (optional)

The open-banking adapter (GoCardless Bank Account Data) is disabled unless the API has credentials:

```bash
GOCARDLESS_SECRET_ID=...
GOCARDLESS_SECRET_KEY=...
# optional override for tests / sandbox
GOCARDLESS_API_BASE=https://bankaccountdata.gocardless.com/api/v2
```

Without credentials the Import screen says bank linking is not configured; CSV and bank-message import still work. Live bank linking requires a real provider account and a bank consent session (not covered by the automated ACCEPT).

## Checks

```bash
npm run doctor             # Node, Docker, Chrome, .env, DB and ports
npm run verify             # full gate: types, lint, format, build, tests, auth, smoke
npm run typecheck          # every workspace
npm run lint && npm run format:check
npm run build              # shared, API and web (includes i18n check)
npm test                   # calc/parser + bank-adapter contract tests
npm run test:web           # English-only locale check
npm run test:auth          # Better Auth round-trip against Postgres
npm run test:e2e           # headless Chrome flows, 1440 + 390
bash scripts/accept.sh     # compatibility wrapper for verify.sh
```

`scripts/smoke-ui.mjs` starts the DB/API/web stack if needed, drives system Chrome over CDP, and fails on assertions or console errors. It uses the ports from `.env`.

## Deploying

`compose.yaml` is the single stack and reads all service settings from the root `.env`: Postgres, the API (which applies pending Drizzle migrations on startup before listening), nginx serving the built PWA and proxying `/api`, and a `cloudflared` Cloudflare Tunnel service in the `prod` compose profile. Local development uses the gitignored env written by `sh scripts/setup-local-env.sh` with `NODE_ENV=development` and the local in-memory throttle. `.env.example` is a production deployment template with empty required secrets.

```bash
# Local stack (after sh scripts/setup-local-env.sh)
docker compose up -d --build

# Production (copy .env.example to .env, fill every required value, then)
docker compose --profile prod up -d --build
```

Production `.env` must set: `NODE_ENV=production`, `POSTGRES_PASSWORD`/`DATABASE_URL` to a non-default password, random `BETTER_AUTH_SECRET` and `BACKUP_MASTER_KEY`, `BETTER_AUTH_URL` and `WEB_ORIGINS` to the public `https://` origin (no localhost), `TRUST_PROXY=1`, `SMTP_HOST`/`SMTP_PORT`/`SMTP_USER`/`SMTP_PASSWORD`/`SMTP_FROM`, and `CLOUDFLARE_TUNNEL_TOKEN` (with `COMPOSE_PROFILES=prod` or `--profile prod`). The API rejects HTTP/local origins, placeholder secrets, default/placeholder DB passwords and missing SMTP settings at startup when `NODE_ENV=production`; Compose fails without the auth and backup secrets.

Point the tunnel's public hostname at `http://web:80`; nginx forwards `CF-Connecting-IP` to the API, which trusts one nginx proxy hop (`TRUST_PROXY=1`). `cloudflared` receives its token through `TUNNEL_TOKEN` in the environment, not the command line. Published ports stay bound to loopback: nginx is the only public entry point, reached through the tunnel, so never publish or reverse-proxy `web`, `api` or `db` directly. Enable Cloudflare Always Use HTTPS; nginx serves HSTS (`Strict-Transport-Security: max-age=31536000`) and hides its server token. Throttling is in memory, so run exactly one API instance.

Local stack: Web `http://localhost:${WEB_PORT:-8081}` · API readiness `http://localhost:${PORT:-3000}/api/health/ready`. `PORT`, `WEB_PORT` and `POSTGRES_PORT` in the root `.env` move the host-published ports; inside the Compose network the API always listens on 3000 and nginx proxies `/api` to `api:3000`. Production `BETTER_AUTH_SECRET` and `BACKUP_MASTER_KEY` are required: Compose fails to start without them, and the API rejects placeholder values when `NODE_ENV=production`.

## Backups

Server-side finance snapshots are written as per-user encrypted files, not plaintext database dumps. Run the backup command through the API image:

```bash
sh scripts/backup-users.sh export
# backups/users/<sha256(userId)>/<timestamp>.json.enc
sh scripts/backup-users.sh restore <userId> users/<sha256(userId)>/<timestamp>.json.enc --yes
```

Each snapshot is JSON sealed with that user's AES-256-GCM DEK (AAD binds user id and key version). The wrapped DEK stays in `user_encryption_keys` in the live database; deleting the user cascades it away, so every old snapshot for that user becomes permanently unreadable (crypto-shredding). Export aborts if a user's wrapped key is missing or cannot be opened (for example after changing `BACKUP_MASTER_KEY`). Restore requires the live user and key row, validates that every row belongs to that user, and transactionally replaces that user's domain rows (account, session and key rows are untouched). If the database or key table is lost, these files cannot be restored; browser Dexie remains the primary local copy. No operator `pg_dump` backup is provided. `backups/` is gitignored and created with private permissions. Manual cron example:

```cron
0 3 * * * cd /path/to/money-management && sh scripts/backup-users.sh export >> /var/log/money-backup.log 2>&1
```

## Under the hood

React 19 + TypeScript + Vite 8 + Tailwind CSS 4 + Dexie 4 + i18next on the front; NestJS 11 + PostgreSQL + Drizzle ORM + Better Auth (and an env-gated GoCardless adapter) on the back. Shared Zod schemas and pure calculation/parsing modules live in `packages/shared`.

| Where                                | What's there                                                                  |
| ------------------------------------ | ----------------------------------------------------------------------------- |
| `apps/web/src/pages`                 | Landing, auth, onboarding, home, import, transactions, plan, goals, settings  |
| `apps/web/src/lib/data.tsx`, `db.ts` | Per-user Dexie database, live state and typed actions                         |
| `packages/shared/src/calc`           | Safe-to-spend, recurring detection, parsers, forecast, goals, periods, alerts |
| `packages/shared/src/schemas`        | Shared Zod schemas, bank contracts                                            |
| `apps/api/src/bank`                  | GoCardless provider + auth-gated Nest endpoints                               |
| `apps/api/src/config`                | Validated environment schema and global config                                |
| `apps/api/src/db`                    | Global Drizzle provider and schema                                            |
| `apps/api/src/auth`                  | Better Auth instance, route, session guard and auth throttling                |
| `apps/api/src/crypto`                | Per-user AES-256 data-encryption keys wrapped by `BACKUP_MASTER_KEY`          |
| `apps/api/src/backup`                | Encrypted per-user snapshots readable only with the user's key                |
| `apps/api/src/user`                  | Physical, cascading account deletion                                          |
| `apps/api/src/health`                | Liveness and database readiness                                               |
| `apps/api/drizzle`                   | Migrations                                                                    |
| `compose.yaml`                       | Single local/prod stack; `prod` profile adds cloudflared                      |
| `tests/`                             | Node test-runner suites for calc and the bank adapter                         |
| `scripts/`                           | Env setup, auth check, browser smoke, ACCEPT                                  |

## Sync API

Both routes require the Better Auth session cookie and only ever touch the current user's rows.

**`POST /api/sync/pull`**

```json
{ "cursor": 0, "limit": 200, "tables": ["accounts"] }
```

`tables` is optional. Returns rows with `server_version > cursor`, including soft-deleted rows:

```json
{
  "changes": [
    {
      "table": "accounts",
      "record": {
        "id": "…",
        "updatedAt": "…",
        "deletedAt": null,
        "syncState": "synced",
        "name": "Cash"
      }
    }
  ],
  "cursor": 42,
  "hasMore": false
}
```

Use one cursor across all tables. The cursor is global because every domain table draws `server_version` from one sequence. Do not advance a shared cursor from a filtered (`tables`) pull; use filtered pulls only with `cursor: 0`.

**`POST /api/sync/push`**

```json
{
  "changes": [
    {
      "table": "accounts",
      "op": "upsert",
      "record": {
        "id": "…",
        "updatedAt": "…",
        "deletedAt": null,
        "syncState": "pending",
        "name": "Cash"
      }
    }
  ]
}
```

`op` is `upsert` or `delete`. Soft deletes can also be sent as an upsert with `deletedAt` set. Maximum 500 changes per request. Response:

```json
{
  "cursor": 43,
  "applied": 1,
  "rejected": [
    {
      "index": 0,
      "table": "accounts",
      "id": "…",
      "reason": "stale",
      "message": "Record is not newer"
    }
  ]
}
```

Rejection reasons: `invalid`, `stale`, `forbidden`, `missing`, `conflict`. Each record is validated with the shared Zod schema; one bad record does not fail the batch. Last-write-wins compares `updatedAt`; equal or older timestamps are rejected as `stale`, which makes retries idempotent. Timestamps more than 60 seconds in the future are clamped to the server time. Tombstones older than `SYNC_TOMBSTONE_RETENTION_DAYS` (default 30) are purged daily.

## Security baseline

- Deleting a user row cascades at the database level through every owned table, including sessions, auth accounts, backups, bank requisitions, and the wrapped encryption key; a delete trigger removes email-keyed verification rows. Nothing is soft-deleted, and retained backup ciphertext can never be decrypted again.
- Every user gets an independent AES-256 data-encryption key at sign-up. Backups are encrypted with that key; the key is stored only wrapped by `BACKUP_MASTER_KEY` and is bound to the user id with GCM additional authenticated data. `scripts/backup-users.sh` writes only per-user sealed snapshots, and deleting the user removes the wrapped key so those files cannot be decrypted.
- Helmet security headers and a strict JSON API CSP.
- Explicit CORS allowlist with credentials; Better Auth trusts the same origins.
- Global 100 requests/minute/IP throttler, with 10/minute/IP and 5/minute/email limits on sign-in, sign-up, password reset, verification email, and magic-link paths. Better Auth's own limiter remains enabled.
- Health endpoints skip authentication and throttling.
- JSON and URL-encoded bodies are capped at 1 MB; payload errors use the same `{ code, message }` envelope.
- Structured pino logs include request IDs and redact authorization, cookies, and request bodies.
- Startup fails on invalid environment configuration: weak/placeholder production secrets, HTTP or localhost production origins, default/placeholder database passwords, missing production SMTP settings and wildcard CORS origins.
- Throttler counters are in memory; this deployment is single-instance. Run one API instance.
- Production uses SMTP-backed email verification and password reset when SMTP is configured; local development and CI run with SMTP unset.
- nginx serves `Strict-Transport-Security: max-age=31536000`; TLS terminates at Cloudflare Tunnel, and published ports stay loopback-only.
- `npm audit --audit-level=high` runs in CI and Dependabot keeps dependencies updated.

## License

Built as a portfolio project, provided as-is.
