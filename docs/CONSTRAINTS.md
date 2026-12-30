# Constraints

## Frozen oracle

Read-only unless a spec clause explicitly changes an assertion:

- `tests/calc.test.mjs` — 17 shared calculation/parser tests.
- `tests/bank-adapter.test.mjs` — 9 GoCardless provider/controller/guard contract tests.
- `npm run test:web` — English-only locale check via `apps/web/scripts/check-i18n.mjs`; spec clause `trellis-rebrand` supersedes prior EN/HU parity and smoke `language-select`/Hungarian-heading assertions.
- `npm run test:auth` (`scripts/auth-check.sh`) — Better Auth sign-up/session/sign-in/sign-out round trip against Postgres.
- `scripts/smoke-ui.mjs` — headless Chrome CDP assertions for auth, onboarding, import and app stages at 1440×900 and 390×844, zero console errors, no horizontal overflow, and English-only settings/UI assertions (updated via spec clause `trellis-rebrand`).

## Quality rules

- `npm run typecheck` — every workspace; `npm run build` — shared then API then web.
- `npm run lint` — ESLint flat config (`eslint.config.mjs`): JS/TS recommended, typescript-eslint recommended, React hooks recommended for `apps/web/src`.
- Baseline lint overrides (documented in config): `react-hooks/set-state-in-effect` off for existing derived-state effects to be refactored separately; `preserve-caught-error` off for smoke diagnostics; `no-empty` allows empty catch blocks.
- `npm run format:check` — Prettier 3 (`singleQuote`, `semi`, `trailingComma: all`, `printWidth: 80`); generated `dist`, `node_modules`, `coverage`, `.vite`, `package-lock.json`, `apps/api/drizzle`, `apps/web/public` and `.env*` ignored.
- `verify.sh` is the single gate: typecheck, lint, format:check, build, unit/contract tests, i18n, auth round-trip, browser smoke. `scripts/accept.sh` delegates to it.
- Pre-commit hook `.githooks/pre-commit` runs lint, typecheck and `npm test`; no pre-push hook. CI runs doctor + full verify on PR/push to `main`, captures smoke artifacts and runs `npm audit --audit-level=high`.
- No new dependencies outside spec-approved lint tooling without approval; no schema migrations or destructive data changes without approval.

## Product/security invariants

- Cash-only safe-to-spend: expected income never counted; bills due and unpaid big costs due reserved for 30 days.
- Per-user browser Dexie records plus Better Auth backend; sync/backup/user deletion API routes require a session guard.
- Single fixed currency per profile; minor-unit arithmetic; HUF 0 decimals, EUR/USD 2.
- English-only UI (legacy `hu` locale normalizes to `en`; Hungarian bank-SMS parsing stays); accessible names and routes preserved unless spec changes them.
- `WEB_ORIGINS` CORS/trusted-origin allowlist (never `*` with credentials); `/bank/callback` redirect restricted to allowed origins; GoCardless stays env-gated and unconfigured UI never fakes a connection.
- `.env` values are generated locally and gitignored; no secrets in repo, logs or PRs.
