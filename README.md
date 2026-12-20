# Money

[![Frontend](https://img.shields.io/badge/frontend-React%2019%20%2B%20TypeScript-61dafb?style=flat-square)](apps/web)
[![Backend](https://img.shields.io/badge/backend-NestJS%2011%20%2B%20PostgreSQL-e0234e?style=flat-square)](apps/api)
[![Build](https://img.shields.io/badge/build-Vite%208-646cff?style=flat-square)](apps/web)

A student money app built around one question: what can I actually spend? Money brings transactions in from a bank message, a CSV statement, or an env-gated open-banking link, detects recurring bills and subscriptions, reserves them, and calculates safe-to-spend plus forecasts, affordability checks and goal/semester plans. Finance records stay in the browser; the account is only for sign-in.

## What it does

- **Safe to spend** = recorded balance − bills due in the next 30 days − unpaid big costs due in the next 30 days. Expected income is never counted.
- **Ingestion**: paste or share (PWA share target) a bank SMS/notification, upload or paste a CSV statement with column mapping and duplicate skipping, or connect a bank via the GoCardless adapter when provider credentials are configured.
- **Automatic helpers**: categorization rules (EN/HU keywords), recurring-bill detection with price-rise alerts, duplicate-charge alerts, a "can I afford it?" check, month-end forecast and monthly baseline.
- **Plan**: bills (auto-detected and scheduled, mark paid), income sources, semesters with big costs and monthly set-aside.
- **Goals**: reverse calculator (required monthly/weekly), four scenarios, milestones at 25/50/75/100% with real amounts.
- **Transactions**: live filters, totals, edit category/merchant/date/note, delete, manual add fallback.
- **Settings**: English/Hungarian, fixed currency, starting balance, JSON export, delete-all with confirmation, sign out.
- **Design**: clean Revolut/Cash App style with `#00b867`, light/dark, sidebar on desktop and bottom tabs on mobile. `STYLE.md` records the design system.
- Installs as a PWA (Workbox app shell + share target).

## Running it locally

You'll need Node 22.12+ (Node 24 recommended for the test runner and smoke script), Docker, and Chrome (for the browser smoke check).

```bash
npm install
sh scripts/setup-local-env.sh      # writes gitignored .env with a generated auth secret
docker compose up -d db
npm run db:migrate
npm run dev
```

`setup-local-env.sh` picks free local ports to avoid clashing with other projects: Postgres host port `55432`, API `3210`, web `5240` (override with `POSTGRES_PORT`, `API_PORT`, `WEB_PORT` or pass `--reset`). The frontend runs at `http://localhost:5240` and the API health check is at `http://localhost:3210/api/health`.

Sign-up/sign-in use Better Auth against the local Postgres. Passwords must be at least 8 characters. Re-run `sh scripts/setup-local-env.sh --reset` to regenerate the local env file.

If you already use the default ports (5432/3000/5173) and prefer them, edit `.env` accordingly and set `WEB_ORIGIN`/`BETTER_AUTH_URL` to the web origin.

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
npm run typecheck          # every workspace
npm run build              # shared, API and web (includes i18n check)
npm run i18n:check -w @mm/web
node --test tests/calc.test.mjs         # shared calculations/parsers
node --test tests/bank-adapter.test.mjs # GoCardless adapter contract
bash scripts/auth-check.sh              # Better Auth round-trip against Postgres
node scripts/smoke-ui.mjs --stage all   # headless Chrome flows, 1440 + 390
bash scripts/accept.sh                  # everything above
```

`scripts/smoke-ui.mjs` starts the DB/API/web stack if needed, drives system Chrome over CDP, and fails on assertions or console errors. It uses the ports from `.env`.

## Deploying

`compose.yaml` runs Postgres, a one-shot migration container, the API and nginx. nginx serves the built PWA and proxies `/api` to the API.

```bash
cp .env.example .env   # edit the secret and public URLs
docker compose up -d --build
```

Web: `http://localhost:8081` · API: `http://localhost:3000/api/health`

Change `WEB_PORT` / `API_PORT` in the root `.env` to move the published ports. Set `BETTER_AUTH_URL_PUBLIC` and `WEB_ORIGIN_PUBLIC` to the public origin when deploying behind a domain.

## Under the hood

React 19 + TypeScript + Vite 8 + Tailwind CSS 4 + Dexie 4 + i18next on the front; NestJS 11 + PostgreSQL + Drizzle ORM + Better Auth (and an env-gated GoCardless adapter) on the back. Shared Zod schemas and pure calculation/parsing modules live in `packages/shared`.

| Where | What's there |
| --- | --- |
| `apps/web/src/pages` | Landing, auth, onboarding, home, import, transactions, plan, goals, settings |
| `apps/web/src/lib/data.tsx`, `db.ts` | Per-user Dexie database, live state and typed actions |
| `packages/shared/src/calc` | Safe-to-spend, recurring detection, parsers, forecast, goals, periods, alerts |
| `packages/shared/src/schemas` | Shared Zod schemas, bank contracts |
| `apps/api/src/bank` | GoCardless provider + auth-gated Nest endpoints |
| `tests/` | Node test-runner suites for calc and the bank adapter |
| `scripts/` | Env setup, auth check, browser smoke, ACCEPT |
| `docs/specs/student-money-app.md` | Spec and acceptance criteria |

## License

Built as a portfolio project, provided as-is.
