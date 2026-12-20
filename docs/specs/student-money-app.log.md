# Log: student-money-app

Spec: `docs/specs/student-money-app.md`
Branch: `spec/student-money-app`
Budget: standard
Panel: 1 reviewer (`Reviewer`, commandcode/deepseek/deepseek-v4.1-flash; one-family panel with the main agent), axes Standards + Spec, one pass; self pass on the same diff.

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

## Decisions
- style profile + prototype verified | `plan_check.py STYLE.md --new` OK; `design_lint.py prototype/flow.html` 0 failures/0 warnings; `check.mjs` desktop 1440×900 + mobile 390×844 light/dark ok | yes
- Exemplar | none, asked: new app with no existing row; user supplied reference style (Revolut/Cash App), colour `#00b867`, and the prototype/flow.html + STYLE.md established the pattern for the real pages | yes
- shared calc engine + tests | `npm run build -w @mm/shared && node --test tests/calc.test.mjs` -> 16/16 pass | yes
- auth backend + data layer | local `.env` via `scripts/setup-local-env.sh` (ports 55432/3210/5240; 3000/3100/5173 held by other local apps); `npm run db:migrate`; `bash scripts/auth-check.sh` -> sign-up, session, sign-in, sign-out ok | yes
- ingestion model | CSV + message parser/share target now; GoCardless adapter env-gated behind `GOCARDLESS_SECRET_ID/KEY`; unconfigured UI shows an honest state; live bank link deferred (no credentials) | yes
- safe-to-spend basis | recorded cash only: opening balances + income transactions − expense transactions − recurring due in 30 days (incl. overdue) − unpaid big costs due <= window end; expected income never counted | yes
- detection rules | recurring needs ≥2 charges, amounts within 25% of median, consistent cadence interval; ≥5% rise flagged; duplicate = same merchant+amount within 2 days; dismissed detected keys are excluded and restorable | yes
- bank adapter contract | GoCardless provider tested against a local fake HTTP server (`tests/bank-adapter.test.mjs`, 9 tests), endpoints session-gated via Better Auth; `apps/web` bank tab shows `bank-unconfigured` without credentials | yes
- browser verification | `scripts/smoke-ui.mjs` (zero-dep Chrome CDP): auth, onboarding, import, app stages at 1440×900 and 390×844; `--stage all` passed (smoke worker run + ACCEPT run); evidence screenshots saved in `docs/evidence/student-money-app/` (light + dark, 16 files) | yes
- issue found and fixed | `Card` dropped extra props so `message-preview`/`bank-unconfigured`/`semester-row` testids were missing; Card now spreads HTML attributes (apps/web/src/components/ui.tsx) | yes
- issue found and fixed | CSV import success notice was hidden when preview reset; notice moved above the CSV card; smoke import stage passes with dedupe | yes
- smoke ledger numbers | deleting the edited LIDL transaction raises balance by 4860 → confirmed safe values 94140 after Rent added and paid, 145860 after Tuition and after sign-in; app math correct | yes
- T8 test path | `tests/bank-adapter.test.mjs` imports compiled `apps/api/dist/bank/gocardless.js`, so ACCEPT builds before running it | yes

## Resume
- branch: spec/student-money-app
- last green check: `bash scripts/accept.sh` -> exit 0 (calc 16/16, build all, bank adapter 9/9, typecheck, i18n parity, auth round-trip, smoke all stages desktop+mobile)
- next task: T10 — review findings fix pass, final `verify`, log/evidence completion, PR
- open question: none
