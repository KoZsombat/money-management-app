# Log: student-money-app

Spec: `docs/specs/student-money-app.md`
Branch: `spec/student-money-app`
Budget: standard
Panel: 1 reviewer (`Reviewer`, `commandcode/deepseek/deepseek-v4.1-flash`; one-family panel with the main agent), axes Standards + Spec, one pass; self pass on the same diff.

## Cost T1
budget: standard
panel: 0
tokens: not measured
wall: not measured

## Cost T2
budget: standard
panel: 0
tokens: not measured
wall: not measured

## Cost T3
budget: standard
panel: 0
tokens: not measured
wall: not measured

## Cost T4-T9
budget: standard
panel: 0 (build; reviewer panel ran after T10 started)
tokens: not measured
wall: not measured

## Cost T10
budget: standard
panel: 1 (Reviewer, one-family: commandcode/deepseek/deepseek-v4.1-flash)
tokens: not measured
wall: not measured

## Decisions
- style profile + prototype verified | `plan_check.py STYLE.md --new` OK; `design_lint.py prototype/flow.html` 0 failures/0 warnings; `check.mjs` desktop 1440×900 + mobile 390×844 light/dark ok; throwaway prototype removed before ship | yes
- Exemplar | none, asked: new app with no existing row; user supplied reference style (Revolut/Cash App), colour `#00b867`, and `STYLE.md` + prototype set the pattern for the real pages | yes
- shared calc engine + tests | `npm run build -w @mm/shared && node --test tests/calc.test.mjs` -> 17/17 pass after review fixes | yes
- auth backend + data layer | local `.env` via `scripts/setup-local-env.sh` (ports 55432/3210/5240; 3000/3100/5173 held by other local apps); `npm run db:migrate`; `bash scripts/auth-check.sh` -> sign-up, session, sign-in, sign-out ok | yes
- ingestion model | CSV + message parser/share target now; GoCardless adapter env-gated behind `GOCARDLESS_SECRET_ID/KEY`; unconfigured UI shows an honest state; live bank link deferred (no credentials) | yes
- safe-to-spend basis | recorded cash only: opening balances + income transactions − expense transactions − recurring due in 30 days (incl. overdue) − unpaid big costs due <= window end; expected income never counted | yes
- detection rules | recurring needs ≥2 charges; one outlier amount tolerated only when it is the latest charge (price change), varying everyday spend skipped; majority interval cadence with single off-cadence charge tolerated; ≥5% rise flagged; duplicate = same merchant+amount within 2 days; dismissed detected keys excluded/restorable | yes
- bank adapter contract | GoCardless provider tested against a local fake HTTP server (`tests/bank-adapter.test.mjs`, 9 tests, incl. redirect-host rejection); endpoints session-gated via Better Auth; `/bank/callback` sync stores accounts/balances via `actions.applyBankSync` and imports transactions with dedupe; single-currency guard | yes
- browser verification | `scripts/smoke-ui.mjs` (zero-dep Chrome CDP): auth, onboarding, import, app stages at 1440×900 and 390×844; `--stage all` passed in ACCEPT and with `--out docs/evidence/student-money-app/` for light + dark (16 PNGs) | yes
- review fix pass (T10) | Blocker: CSV mapped/imported only first 8 rows -> `mapCsvRows` maps all rows, previews 8, counts all invalid, imports all valid (verified in browser: 10 rows -> Import 10); identical same-day rows get stable occurrence suffixes so both import and re-import dedupes (`mapCsvRows` tests, browser probe). High: message minor units relabeled -> preview uses parsed currency + major-unit input, foreign-currency messages in a single-currency profile are explained and cannot be saved (`currencyMismatch`), source saved as `parsed`; transaction edit + goal calculator + settings seed inputs via `minorToAmountInput` with currency digits (EUR browser probe: €12.50 saved/edited as €12.50, goal €1,200 -> €100/mo); bank sync no longer discards accounts. Medium: bill/income/goal edit UIs wired to existing update actions; message text persists across tabs and shared text survives sign-in/onboarding and auto-parses preview; recurring detection tolerates one off-cadence charge and >25% latest-charge rise; DD/MM/YYYY message dates parsed; CSV mapping skips used columns; CSV preview formatted with Intl. Low: onboarding heading focus on step, segmented 44px, bank redirect restricted to `WEB_ORIGIN/bank/callback`, ACCEPT asserts manifest share_target + icons + 16 evidence PNGs | all verified by `tests/calc.test.mjs` (17), `tests/bank-adapter.test.mjs` (9), Chrome probes for the fixed flows, `bash scripts/accept.sh` exit 0 | yes
- smoke ledger numbers | deleting the edited LIDL transaction removes a −4860 expense (balance +4860) -> confirmed safe values 94140 after Rent added and paid, 145860 after Tuition and after sign-in; app math correct | yes
- evidence app screenshot fix | earlier `app-*.png` captured the post-delete onboarding screen because the app flow ends on the destructive delete step; `smoke-ui.mjs` now captures `app-*.png` at `/home` right after sign-in (safe-to-spend 145860) and skips the end-of-stage shot for `app`; light+dark evidence regenerated and `bash scripts/accept.sh` -> exit 0 | yes
- home design follow-up | replaced flat safe-to-spend bar with 75%-circle (270deg) SVG gauge (`SafeSpendGauge`) rotated with opening at bottom, rounded caps, 140-410deg arc, gradient progress, radial pastel bubble, tick marker, 5 status zones (SHORT/TIGHT/GOOD/GREAT/SUPERB) and center percent/status; hero card got emerald gradient + crosshatch + pulse dot; mobile shell got brand tile, frosted header and floating dark pill nav with lime active tab; quick tiles now Add manually / Set a goal; removed duplicate Import header actions from Home and Transactions (single app-shell Import remains) and replaced Home quick Import; en+hu `gauge.zones`/`gauge.label`/`quick.goal` keys; browser light+dark app stage ok, screenshots inspected; `bash scripts/accept.sh` exit 0 | yes
- flat design correction | removed glows, decorative gradients, crosshatch, pulse dot, gauge filters/animations, brand gradient/shadow, quick-tile gradient/shadow and floating-nav blur/shadow; gauge is flat 270deg arc with solid lime/coral progress, tick and flat mint centre, no outer labels; compact hero (120px mobile / 156px desktop gauge beside breakdown, title-only PageHeader, 32px amount, tighter padding) cuts mobile hero to ~330px; gauge status 12px sentence-case; mobile breakdown nowrap fixed; added `allow: slop/pulse` in STYLE.md for skeleton/milestone only; `design_lint.py apps/web/src/index.css --style STYLE.md` clean; light/dark smoke + evidence refreshed; `bash scripts/accept.sh` exit 0 | yes
- gauge center correction | removed the inner mint disc; percent/status render directly on the flat hero background (white percent, muted status); percent reduced to 18px mobile / 20px desktop, status 12px; `design_lint.py` clean; evidence refreshed; `bash scripts/accept.sh` exit 0 | yes

## Review panel
- Reviewer model/family: `commandcode/deepseek/deepseek-v4.1-flash` (one-family panel; no second model/family ran)
- Axes covered: Spec (Outcome 1–8, T1–T10, ACCEPT) and Standards (TypeScript, security, React/Dexie, accessibility, i18n, PWA, dead code, runtime date/amount bugs)
- Reviewer findings: Blocker 1 · High 4 · Medium 10 · Low 5 — all fixed in one pass (see review fix pass row) and re-verified
- Date: 2026-12-20

## Resume
- branch: spec/student-money-app
- last green check: `bash scripts/accept.sh` -> exit 0 (calc 17/17, build all, manifest share_target, 16 evidence PNGs, bank adapter 9/9, typecheck, i18n parity, auth round-trip, smoke auth/onboarding/import/app desktop+mobile)
- next task: none — spec done; push + PR await the user's go-ahead (normal profile)
- open question: none
