# Agent guide

## Layout

- `apps/web` — React 19 + Vite 8 + Tailwind 4 PWA; routes under `apps/web/src/pages`, shared UI in `apps/web/src/components/ui.tsx`, local data in `apps/web/src/lib/data.tsx` and `db.ts`.
- `apps/api` — NestJS 11 API: Better Auth (`src/auth`), Drizzle/Postgres (`src/db`, `drizzle/`), sync/backup/user/health modules, env-gated GoCardless adapter (`src/bank`), validated env (`src/config/env.schema.ts`).
- `packages/shared` — pure calculation/parsing modules (`src/calc`) and Zod schemas/contracts (`src/schemas`).
- `tests/` — frozen oracle suites; `scripts/` — setup, doctor, auth check, browser smoke, verify; `verify.sh` — canonical full gate.

## Commands

- Setup: `npm ci`, `sh scripts/setup-local-env.sh`, `docker compose up -d db`, `npm run db:migrate`.
- Dev: `npm run dev` (frontend `http://localhost:5240`, API `http://localhost:3210` with local setup ports).
- Check environment: `npm run doctor` / `sh scripts/doctor.sh`.
- Full gate: `npm run verify` / `sh verify.sh`; compatibility wrapper: `bash scripts/accept.sh`.
- Fast loops: `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm test`, `npm run test:web`, `npm run test:auth`, `npm run test:e2e`.
- Format: `npm run format`.

## Rules

- Verify before saying done: run the narrowest relevant check after the last edit; full `sh verify.sh` before PRs/merges. Report only executed checks and results.
- Oracle policy: `tests/calc.test.mjs`, `tests/bank-adapter.test.mjs`, `npm run test:web`, `scripts/auth-check.sh` and `scripts/smoke-ui.mjs` assertions are read-only. A required assertion change is a spec decision with a cited clause.
- Keep product invariants: cash-only safe-to-spend (no expected income), per-user Dexie data in browser, single fixed currency per profile with minor-unit math, EN/HU i18n key parity, `WEB_ORIGINS` redirect allowlist for `/bank/callback`, env-gated GoCardless without fake connect states.
- No secrets in code, prompts, logs or PRs. Never read, print, commit or edit `.env` values manually; use `scripts/setup-local-env.sh`. Never commit generated `.env`.
- Delete replaced code in the same change; keep routes, accessible names and i18n keys unless the spec says otherwise.

## Autonomy and approval

Autonomous: local edits, branches, commits, test runs within the current task.
Ask first: `git push`, PR create/edit/merge, new dependencies (except spec-approved lint tooling), schema/migrations, destructive database or user-data actions, editing `.env*`/secrets, external network writes/messages. Never push directly to `main`.
Stop and report when a check fails, a required human decision is missing or credentials/approvals are needed.

## Docs

- `docs/CONTEXT.md` — product, vocabulary, routes, setup and invariants.
- `docs/CONSTRAINTS.md` — frozen oracle, quality rules and lint baseline.
- `docs/security.md` — trust boundaries, secrets and reporting.
- `docs/decisions.md` — dated decisions and revisit triggers.
- `docs/EXEMPLARS.md` — golden files per pattern.
- `docs/feature-map.md` — route/feature/test/smoke coverage.
- `docs/mistakes.md` — repeated mistake ledger.
- `docs/specs/README.md` — spec template and ACCEPT rule.
