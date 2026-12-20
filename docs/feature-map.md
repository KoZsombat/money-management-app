# Feature map

| Route / area                                                   | Feature                                                                                    | Unit/contract tests                                                | Browser smoke stage        |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------ | -------------------------- |
| `/`, `/register`, `/login`                                     | Landing/registration, Better Auth sign-up/sign-in/sign-out                                 | `npm run test:auth`; `tests/calc.test.mjs` (landing example calc)  | auth                       |
| `/onboarding`                                                  | Currency + opening balance, monthly income, import/skip                                    | `tests/calc.test.mjs`                                              | onboarding                 |
| `/home`                                                        | Safe-to-spend gauge, breakdown, affordability, alerts, forecast, bills, upcoming, baseline | `tests/calc.test.mjs`                                              | app                        |
| `/transactions`, `/transactions/new`, `/transactions/:id/edit` | Filters, totals, edit/delete, manual add                                                   | `tests/calc.test.mjs` (filter/totals, parsing)                     | import, app                |
| `/import`                                                      | Bank message parser, CSV mapping/dedupe, bank status/config, share text                    | `tests/calc.test.mjs` (message/CSV), `tests/bank-adapter.test.mjs` | import                     |
| `/bank/callback`                                               | GoCardless consent callback, account/transaction sync                                      | `tests/bank-adapter.test.mjs` (provider/controller/guard contract) | app (unconfigured state)   |
| `/plan`                                                        | Scheduled bills/income, pay/undo, periods with big costs                                   | `tests/calc.test.mjs` (recurring, merge, periods, baseline)        | app                        |
| `/goals`                                                       | Target progress, monthly/weekly calculator, scenarios, milestones                          | `tests/calc.test.mjs` (goals/milestones/scenarios)                 | app                        |
| `/settings`                                                    | Language, currency/balance, export/delete/sign-out                                         | `npm run test:web`, `npm run test:auth`                            | app                        |
| `/share`                                                       | PWA share target storing shared text then routing to import preview                        | `apps/web/scripts/check-i18n.mjs`; build manifest check in smoke   | —                          |
| PWA shell                                                      | Manifest share_target, icons, Workbox service worker                                       | `npm run build`; smoke build manifest check                        | auth/onboarding/import/app |
| API sync/backup/user/health                                    | Better Auth + sync pull/push, encrypted backups, cascading delete, health live/ready       | `npm run test:auth`; CI/doctor health checks                       | —                          |

## Commands per layer

- `npm run verify` — full gate; `npm run doctor` — environment; `npm run lint`, `npm run format:check`, `npm run typecheck` — static checks.
- `npm test` — frozen calc + bank adapter; `npm run test:web` — i18n parity; `npm run test:auth` — auth round-trip; `npm run test:e2e` — full browser smoke.
- CI: `.github/workflows/ci.yml` runs the same gate and uploads smoke artifacts to `ci-artifacts/`; pre-commit `.githooks/pre-commit` runs lint, typecheck and unit tests.
