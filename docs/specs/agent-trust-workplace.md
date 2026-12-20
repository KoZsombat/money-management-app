# Agent trust workplace

Status: ready
Tracker: none

## Change brief

- Problem: The repo has app code and tests but no linters, formatter, single verify gate, environment doctor, CI, hooks or agent docs, and `scripts/accept.sh` is red on the deleted evidence check.
- Current behavior: Typecheck/build and ad hoc calc, adapter, auth and browser smoke scripts work individually, but rules are unenforced and there is no documented autonomy or fresh-clone proof.
- Proposed approach: Finish and open the existing app PR first; then add ESLint/Prettier, canonical `verify.sh` with `scripts/accept.sh` delegating to it, `doctor.sh`, full GitHub Actions CI plus a fast pre-commit hook, and the nine lean workplace docs; existing oracle tests stay frozen; no god-file refactors or committed evidence screenshots in this spec.
- What could break: Lint/format may force focused code cleanup, CI needs Docker/Chrome and generated `.env`, and the accept wrapper changes the invocation path; each step is reversible by commit and auth/data behavior must not change.

## Problem

The app exists with partial checks, but a new agent or contributor cannot prove the repo is healthy from one command, knows no documented autonomy or stop rules, and gets no lint/format/CI enforcement; the current acceptance script even fails on an obsolete evidence path. This workplace plan needs to become an executable refactor spec that makes the repo trustworthy before larger refactors.

## Outcome

- `sh verify.sh` is the single full verification gate and exits 0 on the workplace branch: typecheck, lint, format check, build, unit/contract tests, i18n parity, Better Auth round-trip and browser smoke.
- `scripts/accept.sh` is a thin wrapper (`exec sh verify.sh`) and README documents `npm run doctor`, `sh verify.sh`, lint/format/test scripts.
- ESLint flat config + Prettier enforce TypeScript/React/Nest style; `npm run lint` and `npm run format:check` exit 0.
- `sh scripts/doctor.sh` checks Node, Docker, Chrome, `.env` presence, DB reachability and ports, with actionable setup messages.
- GitHub Actions runs the full gate on push/PR to `main` with Postgres via compose, generated ignored `.env`, `CHROME_PATH=/usr/bin/google-chrome`, and uploads smoke logs/screenshots as artifacts (no committed `docs/evidence/`).
- `.githooks/pre-commit` runs lint + typecheck + unit tests; `core.hooksPath` documented and set; no pre-push hook.
- Nine lean workplace docs exist and every path they reference resolves: `AGENTS.md`, `docs/CONTEXT.md`, `docs/CONSTRAINTS.md`, `docs/security.md`, `docs/decisions.md`, `docs/EXEMPLARS.md`, `docs/feature-map.md`, `docs/mistakes.md`, `docs/specs/README.md`.
- A fresh clone passes `doctor` guidance then `sh verify.sh` exit 0 after documented setup; existing oracle tests and assertions are unchanged.

## Decided

- Scope this spec to trust infrastructure and docs only; god-file refactors (`smoke-ui.mjs`, `PlanPage.tsx`, `ImportPage.tsx`, `GoalsPage.tsx`, `HomePage.tsx`, `gocardless.ts`) move to a separate later spec.
- Finish doc cleanup on `spec/student-money-app`, commit, push and open the app PR first; start `spec/agent-trust-workplace` from `main` after the app PR merges.
- Lint/format stack: ESLint flat config (`@eslint/js`, `typescript-eslint`, `eslint-plugin-react-hooks`) + Prettier, matching existing single-quote/semicolon style; new dev deps limited to these tools (`eslint`, `@eslint/js`, `typescript-eslint`, `eslint-plugin-react-hooks`, `prettier`).
- CI runs full `sh verify.sh` in GitHub Actions on PR/push to `main` with compose Postgres, generated `.env`, `CHROME_PATH=/usr/bin/google-chrome`, and smoke artifacts; pre-commit hook runs fast checks; no pre-push hook.
- Docs: nine lean workplace docs listed in Outcome; no committed evidence screenshots; smoke artifacts are CI-only; delete the obsolete evidence assertion from `scripts/accept.sh`.
- Gate: `verify.sh` canonical; `scripts/accept.sh` becomes a thin wrapper delegating to `verify.sh`; README uses `sh verify.sh`.
- Autonomy normal: local edits, branches, commits and test runs autonomous; ask before push, PR create/edit/merge, any new dependency outside this spec's lint tooling, migrations/schema changes, destructive DB or user-data actions, editing `.env*`/secrets, external network writes/messages; never push directly to `main`.
- Oracle tests remain read-only: `tests/calc.test.mjs` (17), `tests/bank-adapter.test.mjs` (9), i18n parity, `scripts/auth-check.sh`, `scripts/smoke-ui.mjs` flow assertions; any assertion change needs a cited spec clause.
- Exemplar: shell gate and setup scripts -> `scripts/accept.sh`, `scripts/setup-local-env.sh`
- Exemplar: workspace scripts and TS config -> `package.json`, `tsconfig.base.json`
- Exemplar: none, asked for workplace docs, CI workflow, ESLint/Prettier configs and git hooks (new shapes follow this spec and the accepted workplace plan)

## Non-goals

- Refactoring god files or changing product behavior, routes, UI, i18n copy or accessible names.
- Schema migrations, auth/data-storage changes, live GoCardless integration, deployment/release workflow, auto-merge.
- Committed screenshots/evidence or restoring deleted process docs (`STYLE.md`, `docs/program.md`, `docs/specs/student-money-app*`).
- Adding packages beyond lint/format tooling.

## Constraints

- Stack: npm workspaces `apps/web` (React 19, Vite 8, Tailwind 4, Dexie), `apps/api` (NestJS 11, Drizzle, Postgres, Better Auth), `packages/shared`; Node >=22.12 locally, Node 24 in CI; CI runs Ubuntu with Docker and Chrome.
- No secrets in repo, logs or PRs; `.env` is generated and gitignored; `scripts/setup-local-env.sh` remains the source for local `.env` (ports 55432/3210/5240 defaults).
- Preserve local-first Dexie data, cash-only safe-to-spend math, `WEB_ORIGIN` redirect allowlist, env-gated GoCardless adapter, EN/HU key parity.
- Linux fresh clone uses `npm ci`, `sh scripts/setup-local-env.sh`, `docker compose up -d db`, `npm run db:migrate`; test runner Node built-in `node --test`; headless Chrome path overridable via `CHROME_PATH`.

## Vocabulary

- Safe to spend - recorded balance minus bills due in the next 30 days minus unpaid big costs due in the next 30 days; expected income is never counted.
- Bills due - scheduled or auto-detected recurring items active in the next 30 days.
- Big costs due - unpaid period costs due in the next 30 days.
- Oracle tests - existing calc, bank-adapter, i18n, auth round-trip and smoke assertions frozen as behavior contracts.
- Evidence artifacts - smoke screenshots and logs uploaded by CI workflows, not committed to the repo.

## Tasks

- [ ] **T1 — Baseline scripts and oracle freeze.** From clean `main` after the app PR merges, add root `package.json` scripts `test` (`node --test tests/*.test.mjs`), `test:web`, `test:auth`, `test:e2e`, `accept`; run `npm run typecheck && npm test && npm run test:web && npm run test:auth && npm run test:e2e` and confirm all exit 0; record the command outputs and frozen oracle list in the task log. Keep oracle files untouched.
- [ ] **T2 — Linters and formatter.** Create `eslint.config.mjs` (flat config with `@eslint/js`, `typescript-eslint`, `eslint-plugin-react-hooks`; ignores `dist/`, `node_modules/`, `.env*`), `.prettierrc.json`, `.prettierignore`; add root scripts `lint`, `format`, `format:check`; install only `eslint`, `@eslint/js`, `typescript-eslint`, `eslint-plugin-react-hooks`, `prettier`; run `npm run lint && npm run format:check`, apply minimal formatting/lint fixes, confirm zero violations without behavior changes.
- [ ] **T3 — Single verify gate and doctor.** Create executable `verify.sh` running `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run build`, `npm test`, `npm run test:web`, `npm run test:auth`, `npm run test:e2e`; replace `scripts/accept.sh` body with `exec sh verify.sh`; create executable `scripts/doctor.sh` checking Node >=22.12, `docker`, Google Chrome (`CHROME_PATH` fallback `/usr/bin/google-chrome`), `.env` presence, DB reachability and ports 55432/3210/5240; add root scripts `verify` and `doctor`; update README verification section; run `sh scripts/doctor.sh && sh verify.sh` expecting exit 0 (or doctor's actionable setup on missing `.env`, then exit 0 after setup).
- [ ] **T4 — CI workflow and pre-commit hook.** Create `.github/workflows/ci.yml` (on push/pull_request to `main`: Ubuntu, Node 24, `npm ci`, `sh scripts/setup-local-env.sh`, `docker compose up -d db`, `npm run db:migrate`, `sh scripts/doctor.sh && sh verify.sh` with `CHROME_PATH=/usr/bin/google-chrome`, upload smoke console/screenshot artifacts); create `.githooks/pre-commit` running `npm run lint && npm run typecheck && npm test`; set `git config core.hooksPath .githooks`; verify hook manually and, with the user's push approval, confirm the branch CI run is green via `gh run watch`.
- [ ] **T5 — Workplace docs and fresh-clone proof.** Write `AGENTS.md`, `docs/CONTEXT.md`, `docs/CONSTRAINTS.md`, `docs/security.md`, `docs/decisions.md`, `docs/EXEMPLARS.md`, `docs/feature-map.md`, `docs/mistakes.md`, `docs/specs/README.md` with the decisions/autonomy/oracle rules above; check referenced paths with `rg`; in a fresh clone run `sh scripts/doctor.sh` (actionable missing-`.env` message), then `sh scripts/setup-local-env.sh`, `docker compose up -d db`, `npm run db:migrate`, `sh verify.sh` and confirm exit 0; record the exact clone commands in `docs/CONTEXT.md` and delete the temp clone.

## Verify

ACCEPT: sh verify.sh
Also: npm run lint; npm run format:check; sh scripts/doctor.sh; fresh clone setup from `docs/CONTEXT.md` then `sh verify.sh` exit 0; GitHub Actions `ci` workflow green on the workplace branch after approved push.

## Open questions

- (none)
