# Spec: Student money app — automatic ingestion + safe-to-spend helpers

Status: ready
Tracker: none
Budget: standard
Slug: student-money-app

## Problem

Money is a local-first money app for students, rebuilt from the black-and-white mock wireframe into a working Revolut/Cash App-style app. The job is calculation and help, not manual bookkeeping: money data comes in automatically from a bank connection (when provider credentials exist), a CSV bank statement, or a pasted/shared bank SMS/notification; the app categorizes it, finds recurring bills and subscriptions, reserves them every month, and shows what is genuinely safe to spend plus forecasts, alerts and planning helpers. Manual add/edit stays as a quiet fallback. Registration uses real Better Auth; finance data stays on-device. English and Hungarian stay; it is an installable PWA (with Web Share Target for bank messages).

## Outcome

1. **Landing + registration** at `/`: clean landing with a real registration form (name, email, password) backed by Better Auth + Postgres, inline errors preserving inputs, loading state. Sign-up signs in and routes to onboarding; `/login` signs in; sign-out works. A live safe-to-spend example on the landing is computed from the shared calc code with labelled example values (no invented stats).
2. **Onboarding** (3 steps: currency + balance → monthly income → import history or skip) with progress, back, validation; finishing creates profile/account/income and lands on `/home` with a real safe-to-spend value.
3. **Automatic ingestion** at `/import`:
   - **Bank message / notification parser**: paste a bank SMS or notification; the shared parser extracts amount, currency, direction, date and merchant, previews the transaction (auto-category editable), and saves on confirm. A PWA Web Share Target (`/share`) accepts shared text from Android's share sheet and opens the same preview. Invalid/unparseable text explains what is missing.
   - **CSV statement import**: upload or paste a CSV (comma/semicolon/tab; quoted fields); auto-detect the date, amount, description, currency and type columns (or debit/credit columns) with a mapping step, preview rows, skip invalid rows with a count, and dedupe with `importHash` so re-importing the same statement adds nothing. Imported rows get kind + category via the categorization rules.
   - **Connect bank**: an open-banking adapter (GoCardless Bank Account Data, EU) behind server env credentials (`GOCARDLESS_SECRET_ID`, `GOCARDLESS_SECRET_KEY`). When unconfigured, the UI states plainly that bank linking is not configured and points to CSV/message import. When configured: pick an institution, open the provider link, return to `/bank/callback`, sync accounts/transactions and store them locally with dedupe. Live bank linking requires credentials + a real bank session; the adapter contract is unit-tested against a local fake provider server and the configured endpoints are auth-gated.
4. **Auto helpers (all computed from real data, no manual entry needed)**:
   - **Categorization**: deterministic merchant keyword rules (EN + HU) assign categories as data enters; user can change a category on any transaction.
   - **Recurring detection**: detect subscriptions/bills from imported history (merchant grouping, amount tolerance, cadence by interval), reserve their projected occurrences within the next 30 days in safe-to-spend, exclude paused/dismissed items, merge with manually scheduled bills without double counting. Auto-detected items update when new imported transactions arrive.
   - **Safe to spend** on `/home`: `balance − recurring due in next 30 days − unpaid big costs due in next 30 days`. Balance = opening balance + income transactions − expense transactions (no expected income). Hero figure with hide toggle, visible breakdown, "committed vs yours" bar, daily allowance, negative/short state, this-month baseline, upcoming list, recent transactions.
   - **"Can I afford this?" helper**: enter an amount, get yes/careful/no, what safe-to-spend remains and per-day remainder.
   - **Month-end forecast**: average daily spend from recent history projected to month end net of remaining bills/big costs; shows projected balance, shortfall or "runs out around" date.
   - **Alerts**: price-rise alert when a detected subscription's latest charge exceeds its previous amount by ≥5%; duplicate-charge alert when the same merchant + amount occurs twice within 2 days.
   - **Plan**: Bills segment (auto-detected + scheduled, monthly-normalized total, dismiss/pause, edit schedule), Income segment (CRUD), Semesters segment (periods + big costs, total, monthly set-aside, period income, left after big costs, mark paid logging an expense transaction).
   - **Goals**: CRUD, contributions, progress %, live reverse calculator (target, saved, target date → monthly + weekly), scenarios (current, raise 10%, 10% head start, start 3 months later), milestones at 25/50/75/100% naming real amounts/counts, one-time capped celebration respecting reduced motion. No streaks, points, leaderboards or notifications.
5. **Transactions** `/transactions`: list with live filters (kind, category, date range, search), totals, edit merchant/category/date/note, delete with confirmation, empty/no-match states. Manual add at `/transactions/new` stays as a quiet fallback. Import label shown per source (bank/csv/parsed).
6. **Settings**: EN/HU live language switch; read-only currency with explanation; starting balance edit; account identity + sign-out; JSON export of all local data; delete-all-data with confirmation dialog; PWA install note.
7. **PWA**: manifest has brand colours, installable icons, `share_target` to `/share`; offline app shell precache builds.
8. **Design**: `STYLE.md` derived from main colour `#00b867`, system light/dark, compact density; Revolut/Cash App visual language; desktop sidebar, mobile bottom tabs; verified at 1440×900 and 390×844, light and dark; loading skeletons, empty, error, success, disabled states; accessible labels/focus/contrast/reduced motion; no console errors; every string in EN + HU.

## Non-goals

- Live bank linking in ACCEPT (needs real GoCardless credentials + bank session; adapter is contract-tested and env-gated).
- Server-side sync of finance records (shared sync schemas stay unused).
- Password reset, email verification, OAuth, passkeys.
- FX conversion or multi-currency accounts.
- SMS/notification auto-reading in the background (browser limitation; share target + paste only).
- Native app-store builds; PDF statement parsing; custom category management.

## Constraints

- Stack: React 19 + Vite + Tailwind 4 + TypeScript + Dexie + i18next; NestJS + Drizzle + Better Auth + Postgres. Only dependency added: existing `better-auth` version to web workspace. Tests use Node's built-in test runner and a zero-dependency Chrome CDP smoke script.
- Better Auth needs Postgres: local `.env` (gitignored, generated secret), `docker compose up -d db`, `npm run db:migrate`. Web calls same-origin `/api/auth` (Vite proxy in dev, nginx in prod).
- Finance data stays local in a per-user Dexie DB keyed by Better Auth user id; amounts are integer minor units via shared Zod schemas; calc functions take explicit `today` ISO date.
- Money display via `Intl` by locale; HUF no decimals, EUR/USD 2.
- Product-ui floor: no fabricated proof/stats, accessible contrast/focus, keyboard, reduced motion, semantic structure, no dark patterns, no streak guilt, one token system, no raw hex in components.
- Delivery floor: no stub providers or fake success. Bank UI shows an honest unconfigured state; the GoCardless adapter implements real HTTP calls and is tested against a local fake server.

## Decisions

- Ingestion: "both" chosen by user — CSV + message parser/share target now, GoCardless-compatible open-banking adapter behind env config (no provider keys available yet).
- Manual add stays as a quiet fallback; auto ingestion is the primary path and CRUD is minimized.
- Helpers included (user-selected): recurring detection, auto-categorization, affordability, month-end forecast, price-rise/duplicate alerts, semester/goal planning.
- Auth: Better Auth emailed password against existing NestJS/Postgres; local data per user.
- Main colour `#00b867`; system light/dark; compact. Gamification: goal milestones only; retention stance `none`.
- Review/verify: single reviewer pass + self review; state one-family panel if that is what runs.

## Open questions

- none (live bank credentials are a documented deferred verification, not a blocker for this scope).

## Deferred

- Live GoCardless bank-link verification needs `GOCARDLESS_SECRET_ID` / `GOCARDLESS_SECRET_KEY` + real bank session.
- Server-side finance sync queue.
- PDF statement import, custom categories, iOS share-sheet support.

## Tasks

Each task is implemented test-first where logic exists, kept inside its files, and accepted by the listed command(s).

- [x] **T1 — Style profile + throwaway prototype** (product-ui gates)
  - Write `STYLE.md`: intake answers, stack, retention stance `none`, facts inventory, 6-line composition plan, own-world gate, palette from `palette.py --main "#00b867"`, style lock, decisions log, open decisions, terms.
  - Build throwaway `prototype/flow.html`: landing + register, home hero with live committed-vs-yours bar, paste-message preview, affordability helper. Run `design_lint.py` + `check.mjs` at 1440×900 and 390×844; record accepted changes in `STYLE.md`.
  - Acceptance: `python3 <product-ui>/scripts/plan_check.py STYLE.md --new` exits 0; `design_lint.py prototype/flow.html` has no failures; `check.mjs` passes both viewports.
- [x] **T2 — Shared calculation engine + unit tests**
  - New pure modules under `packages/shared/src/calc/`: ISO date math; minor-unit amount parsing/formatting; CSV parse + column inference + row mapping; bank SMS/notification parser; category rules (EN/HU keywords); recurring detection (intervals, amount tolerance, price change) + merge with scheduled bills + occurrences; balance/safe-to-spend/upcoming/monthly baseline; affordability; month-end forecast; alerts (price rise, duplicate); period plan; goal reverse plan + scenarios + progress/milestones; transaction filter/totals; cadence normalization. Shared view types updated to the real result shapes; provider-neutral bank types added.
  - Tests first in `tests/calc.test.mjs` (Node test runner, no new deps) covering each module plus edge cases: negative safe-to-spend, overdue bills, weekly occurrences, dismissed/inactive items, monthly vs yearly cadence, price-rise threshold, duplicate window, quoted CSV, semicolon CSV, invalid rows, HUF vs EUR decimals, month-end/leap dates, zero/achieved goals, filtered totals, message parser formats (EN/HU).
  - Acceptance: `npm run build -w @mm/shared && node --test tests/calc.test.mjs` exits 0.
- [x] **T3 — Auth backend + per-user local data layer**
  - Create gitignored `.env` with generated `BETTER_AUTH_SECRET` + local `DATABASE_URL` if missing (never printed); bring up Postgres; run migrations. Add `better-auth` to web workspace; `auth-client.ts`; update shared `registerSchema` to `name` if needed (lsp references first).
  - `lib/db.ts`: per-user Dexie DB with tables/indexes, default category seeding; `lib/data.tsx`: `DataProvider` with Dexie `liveQuery` state + typed write actions (transactions, recurringItems, incomeSources, periods, bigCosts, goals, profile, prefs).
  - `scripts/auth-check.sh`: ensures DB, migrates, starts API if needed, asserts sign-up → session → sign-in → sign-out via `/api/auth/*`.
  - Acceptance: `npm run typecheck && bash scripts/auth-check.sh` exits 0.
- [ ] **T4 — Design system, app shell, landing + auth screens**
  - Tokens in `index.css` (light/dark, system) + UI primitives (button, field, segmented, dialog, toast, progress, skeleton, empty/error); app shell with desktop sidebar + mobile bottom nav.
  - Landing at `/` (registration + live example safe-to-spend card), `/login`, guards (signed out → landing, no profile → onboarding, profile → `/home`), session loading skeleton.
  - `scripts/smoke-ui.mjs` (zero-dep Chrome CDP, starts servers when needed) with `--stage auth`: landing → register → onboarding route; screenshots 1440 + 390; zero console errors.
  - Acceptance: `npm run typecheck && npm run build -w @mm/web && node scripts/smoke-ui.mjs --stage auth` exits 0.
- [ ] **T5 — Onboarding**
  - 3 steps (balance+currency, monthly income, import-or-skip) with progress/back/validation, creating profile/account/income/categories; existing profile redirects home. Import button routes to `/import` after saving.
  - Smoke `--stage onboarding`: fresh register → complete onboarding → real safe-to-spend visible on `/home`.
  - Acceptance: `npm run typecheck && node scripts/smoke-ui.mjs --stage onboarding` exits 0.
- [ ] **T6 — Ingestion: CSV, message parser, share target, auto-categorize**
  - `/import` page with statement tab (file + paste CSV, mapping selects, preview, invalid-row count, dedupe import), message tab (paste → parsed preview → save, editable category/kind/date), source badges; `/share` route feeding shared text into the message preview; auto-category applied on import.
  - Smoke `--stage import`: paste a HU bank SMS → preview → save → appears in transactions; import a CSV (with a duplicate row on second import) → dedupe holds; invalid text shows error.
  - Acceptance: `npm run typecheck && node scripts/smoke-ui.mjs --stage import` exits 0.
- [ ] **T7 — Working product screens: Home helpers, Transactions, Plan, Goals, Settings**
  - Home: hero safe-to-spend with hide toggle, breakdown, committed-vs-yours bar, daily allowance, negative state, monthly baseline, month-end forecast, afford helper, alerts, detected bills, upcoming, recent. Transactions: filters/totals, edit category/merchant/date/note, delete confirm, quiet manual add fallback. Plan: Bills (auto + scheduled, dismiss/pause, monthly total), Income CRUD, Semesters (periods, big costs, set-aside math, mark paid). Goals: CRUD, contribute, reverse calculator, scenarios, milestones + capped celebration. Settings: language, fixed currency, starting balance, identity/sign-out, JSON export, delete-all dialog. Remove `mock-data.ts`.
  - Smoke `--stage app`: seed via import → home number equals expected (auto-detected subscription reserved) → afford helper + forecast + price-rise alert → edit transaction → plan big cost/income → goal calculator/scenario → export download → sign out/in persists.
  - Acceptance: `npm run typecheck && node scripts/smoke-ui.mjs --stage app` exits 0.
- [ ] **T8 — Open-banking adapter (GoCardless) + contract tests**
  - API: env-gated GoCardless provider (`/token/new/`, institutions, requisitions, balances, transactions; configurable base URL), NestJS endpoints `/api/bank/status`, `/api/bank/institutions`, `/api/bank/requisitions`, `/api/bank/requisitions/:id/sync` gated by Better Auth session; normalized response matching shared bank types.
  - Contract test `tests/bank-adapter.test.mjs` against a local fake GoCardless server: auth token, institution list, requisition create, linked sync maps balances/booked transactions, error mapping.
  - Web: `/import` bank section shows honest unconfigured state (tested in smoke), and configured flow (institution select → link → `/bank/callback` → sync → local import) with loading/error states.
  - Acceptance: `node --test tests/bank-adapter.test.mjs && npm run typecheck` exits 0.
- [ ] **T9 — i18n, accessibility, responsive + design audit**
  - All new strings in EN + HU; keyboard/focus/contrast/reduced-motion pass; `check.mjs` light+dark at 1440×900 and 390×844 against dev server; fix lint findings; manifest colours + `share_target`; save screenshots under `docs/evidence/student-money-app/`.
  - Acceptance: `npm run i18n:check -w @mm/web && npm run build` exits 0; check.mjs passes and evidence files exist.
- [ ] **T10 — ACCEPT harness, review, evidence, log**
  - `scripts/accept.sh`: shared build, `node --test tests/*.test.mjs`, typecheck, i18n check, full build, `auth-check.sh`, `smoke-ui.mjs --all`, artifact/manifest assertions; fail fast.
  - `code-review` pass (reviewer subagent + self on standards/spec axes), fix findings in one pass; run `verify` (ACCEPT + check.mjs + screenshots light/dark at 1440/390).
  - Write `docs/specs/student-money-app.log.md` (budget, cost, exemplars, decisions, review panel, resume) — do not invent tokens/wall.
  - Acceptance: `bash scripts/accept.sh` exits 0; evidence files exist.

## ACCEPT

ACCEPT: bash scripts/accept.sh

Exits 0 when shared calc + parser + bank-adapter tests pass, all workspaces typecheck and build, i18n keys match, Better Auth sign-up/session/sign-in/sign-out round-trip passes against Postgres, and the headless Chrome smoke flows pass at 1440 and 390 with no console errors: landing → register → onboarding → message + CSV import with dedupe → home safe-to-spend with auto-detected subscription reserved → afford/forecast/alerts → transactions edit → bills/income/semesters → goals calculator/scenarios → settings export/delete → sign-out/sign-in persistence; and the unconfigured bank state is shown honestly.

Known deferred proof: live GoCardless bank link needs real provider credentials + a bank session and is not part of ACCEPT; the adapter contract test covers its HTTP mapping.
