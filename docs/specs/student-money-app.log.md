# Log: student-money-app

Spec: `docs/specs/student-money-app.md`
Branch: `spec/student-money-app`
Budget: standard
Panel: 1 reviewer (family to be recorded when the review runs; state whether single-family)

## Cost T1
budget: standard
panel: 0
tokens: not measured
wall: not measured

## Decisions
- style profile + prototype verified | `plan_check.py STYLE.md --new` OK; `design_lint.py prototype/flow.html` 0 failures/0 warnings; `check.mjs` desktop 1440×900 + mobile 390×844 light/dark ok | yes
- Exemplar | none, asked: new app with no existing row; user supplied reference style (Revolut/Cash App) and colour; prototype/flow.html set the shape | yes

- shared calc engine + tests | `npm run build -w @mm/shared && node --test tests/calc.test.mjs` -> 16 tests pass | yes

## Cost T2
budget: standard
panel: 0
tokens: not measured
wall: not measured

- auth backend + data layer | local .env via scripts/setup-local-env.sh (ports 55432/3210/5240; 3000/3100/5173 were held by other local apps); `npm run db:migrate` applied; `bash scripts/auth-check.sh` -> sign-up, session, sign-in, sign-out ok; shared+api typecheck ok. Web typecheck pending T4-T7 page rewrite | yes
- Exemplar | apps/web/src/lib/data.tsx mirrors db.ts Dexie conventions; no separate golden file for data layer | yes

## Cost T3
budget: standard
panel: 0
tokens: not measured
wall: not measured

## Resume
- branch: spec/student-money-app
- last green check: `npm run typecheck -w @mm/shared && npm run typecheck -w @mm/api && bash scripts/auth-check.sh` -> ok (web typecheck pending page rewrite)
- next task: T4 — Design system, app shell, landing + auth screens
- open question: none
