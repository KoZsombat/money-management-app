# Money Management

[![Frontend](https://img.shields.io/badge/frontend-React%2019%20%2B%20TypeScript-61dafb?style=flat-square)](apps/web)
[![Backend](https://img.shields.io/badge/backend-NestJS%2011%20%2B%20PostgreSQL-e0234e?style=flat-square)](apps/api)
[![Build](https://img.shields.io/badge/build-Vite%208-646cff?style=flat-square)](apps/web)

A local-first money manager for students. You set your balance, income and recurring costs once, then see what is actually safe to spend after the big semester costs are covered. Transactions, periods, goals and the reverse goal calculator live in one tap-first app that works without an account.

## What it does

- Shows a safe-to-spend number from balance, income, recurring costs and big costs due in the next 30 days
- Logs expenses and income with categories, dates and notes
- Plans around semesters: periods, tuition, deposits and other big costs, with a monthly set-aside
- Runs a reverse goal calculator with scenarios (save more per month, start with a head start, start later)
- Switches between English and Hungarian, formats money and dates with `Intl`, and shows HUF without decimals
- Installs as a PWA with a Workbox app-shell precache

The current frontend is a black-and-white wireframe fed by typed mock data. It does not call the API, write to Dexie or compute budgets yet. The shared Zod schemas and entity types are in place for that next step.

## Running it locally

You'll need Node 22.22.3+ (or 24.15+) and Docker. Docker runs PostgreSQL.

```bash
git clone <repo-url>
cd money-management
npm install
```

Next, set up your environment. The repo has one `.env` at the root, shared by local development and Docker Compose:

```bash
cp .env.example .env
```

The example values work for local development. Fill in `BETTER_AUTH_SECRET` and `BACKUP_MASTER_KEY` with at least 32 characters each (`openssl rand -base64 32` makes one) before enabling auth or sync. `WEB_ORIGINS` is a comma-separated CORS allowlist; never use `*` with credentials.

Start Postgres, then create the tables:

```bash
docker compose up -d db
npm run db:migrate
```

Start both apps and open the frontend:

```bash
npm run dev
```

The frontend runs at `http://localhost:5173`. Liveness is at `http://localhost:3000/api/health/live` and readiness at `http://localhost:3000/api/health/ready`.

The API and Drizzle read the same root `.env`. Inside Compose, `env_file` loads it, `TRUST_PROXY=1` is set for nginx, and the container-specific URLs come from `BETTER_AUTH_URL_PUBLIC` and `WEB_ORIGINS_PUBLIC` (defaults: `http://localhost:8081`).

## Deploying

`compose.yaml` runs Postgres, a one-shot migration container, the API and nginx. nginx serves the built PWA and proxies `/api` to the API.

```bash
cp .env.example .env   # edit the secret and public URLs
docker compose up -d --build
```

Web: `http://localhost:8081` · API: `http://localhost:3000/api/health/ready`

Change `WEB_PORT` / `API_PORT` in the root `.env` to move the published ports. The API port is bound to loopback because it trusts one nginx proxy hop; expose nginx, not the API, publicly. Set `BETTER_AUTH_URL_PUBLIC` and `WEB_ORIGINS_PUBLIC` to the public origin when deploying behind a domain. Production `BETTER_AUTH_SECRET` and `BACKUP_MASTER_KEY` values are required: Compose fails to start without them.

## Under the hood

React 19 and TypeScript on the front, with Tailwind CSS 4, React Router's data router and i18next. NestJS 11 and PostgreSQL on the back, using Drizzle ORM and Better Auth. Shared Zod schemas and inferred types live in one workspace, and the web build is Vite with `vite-plugin-pwa`.

| Where | What's there |
| --- | --- |
| `apps/web/src/pages` | the wireframe screens |
| `apps/web/src/lib/mock-data.ts` | typed mock fixtures |
| `apps/web/src/i18n` | English and Hungarian namespaces |
| `packages/shared/src/schemas` | shared Zod schemas and types |
| `apps/api/src/config` | validated environment schema and global config |
| `apps/api/src/db` | global Drizzle provider and schema |
| `apps/api/src/auth` | Better Auth instance, route, session guard, and auth throttling |
| `apps/api/src/crypto` | Per-user AES-256 data-encryption keys wrapped by `BACKUP_MASTER_KEY` |
| `apps/api/src/backup` | Encrypted per-user snapshots readable only with the user's key |
| `apps/api/src/user` | Physical, cascading account deletion |
| `apps/api/src/health` | liveness and database readiness |
| `apps/api/drizzle` | migrations |
| `compose.yaml` | the deployment stack |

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
    { "table": "accounts", "record": { "id": "…", "updatedAt": "…", "deletedAt": null, "syncState": "synced", "name": "Cash" } }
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
    { "table": "accounts", "op": "upsert", "record": { "id": "…", "updatedAt": "…", "deletedAt": null, "syncState": "pending", "name": "Cash" } }
  ]
}
```

`op` is `upsert` or `delete`. Soft deletes can also be sent as an upsert with `deletedAt` set. Maximum 500 changes per request. Response:

```json
{
  "cursor": 43,
  "applied": 1,
  "rejected": [{ "index": 0, "table": "accounts", "id": "…", "reason": "stale", "message": "Record is not newer" }]
}
```

Rejection reasons: `invalid`, `stale`, `forbidden`, `missing`, `conflict`. Each record is validated with the shared Zod schema; one bad record does not fail the batch. Last-write-wins compares `updatedAt`; equal or older timestamps are rejected as `stale`, which makes retries idempotent. Timestamps more than 60 seconds in the future are clamped to the server time. Tombstones older than `SYNC_TOMBSTONE_RETENTION_DAYS` (default 30) are purged daily.

## Security baseline

- Deleting a user row cascades at the database level through every owned table, including sessions, auth accounts, backups, and the wrapped encryption key; a delete trigger removes email-keyed verification rows. Nothing is soft-deleted, and retained backup ciphertext can never be decrypted again.
- Every user gets an independent AES-256 data-encryption key at sign-up. Backups are encrypted with that key; the key is stored only wrapped by `BACKUP_MASTER_KEY` and is bound to the user id with GCM additional authenticated data.
- Helmet security headers and a strict JSON API CSP.
- Explicit CORS allowlist with credentials; Better Auth trusts the same origins.
- Global 100 requests/minute/IP throttler, with 10/minute/IP and 5/minute/email limits on sign-in, sign-up, password reset, verification email, and magic-link paths. Better Auth's own limiter remains enabled.
- Health endpoints skip authentication and throttling.
- JSON and URL-encoded bodies are capped at 1 MB; payload errors use the same `{ code, message }` envelope.
- Structured pino logs include request IDs and redact authorization, cookies, and request bodies.
- Startup fails on invalid environment configuration, including weak production secrets and wildcard CORS origins.
- Throttler counters are in memory; this deployment is single-instance.
- `npm audit --audit-level=high` runs in CI and Dependabot keeps dependencies updated.

Useful checks:

```bash
npm run typecheck          # every workspace
npm run build              # shared, API and web
npm run i18n:check -w @mm/web
```

## License

Built as a portfolio project, provided as-is.
