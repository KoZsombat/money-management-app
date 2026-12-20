# Exemplars

Golden files for patterns used in this repo. New work follows these shapes.

| Pattern               | Golden file                                                                         | Notes                                                                                                |
| --------------------- | ----------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| UI primitives         | `apps/web/src/components/ui.tsx`                                                    | Button/LinkButton, Card, PageHeader, SectionTitle, Field, Notice, ConfirmDialog; tokens only         |
| Home gauge            | `apps/web/src/components/SafeSpendGauge.tsx`                                        | Flat 270° arc, 120/156px responsive, center percent/status on hero background                        |
| Local data actions    | `apps/web/src/lib/data.tsx`                                                         | Per-user Dexie live state and typed actions; components do not touch `db.*` directly                 |
| Money input helper    | `apps/web/src/lib/money-input.ts`                                                   | `minorToAmountInput` seeds form inputs with currency digits                                          |
| Pure calc module      | `packages/shared/src/calc/safe-to-spend.ts`                                         | Pure input/output with `today` and currency passed in; no React/DOM                                  |
| Shared contract       | `packages/shared/src/schemas/`                                                      | Zod schemas + inferred types shared by web/API                                                       |
| Bank adapter boundary | `apps/api/src/bank/bank.controller.ts`, `bank-session.guard.ts`, `bank-provider.ts` | Provider-neutral port; controller maps provider errors to API error schema                           |
| Auth module           | `apps/api/src/auth/auth.module.ts`, `session.guard.ts`                              | Better Auth factory + session guard; reusable `AUTH`/`SessionGuard` exports                          |
| Shell scripts         | `verify.sh`, `scripts/doctor.sh`, `scripts/setup-local-env.sh`                      | POSIX sh, `ROOT=$(CDPATH= cd -- ...)`, actionable errors, no secrets printed                         |
| Tests                 | `tests/calc.test.mjs`, `tests/bank-adapter.test.mjs`                                | Node built-in `node:test` + `assert`; fake local HTTP server for provider contract                   |
| Browser smoke         | `scripts/smoke-ui.mjs`                                                              | Zero-dependency Chrome CDP; stage flows, assertions on visible text/testids, screenshots via `--out` |
