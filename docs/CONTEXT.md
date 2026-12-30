# Context

## What this is

Trellis is a student money app (English-only UI, HUF/EUR/USD single fixed currency per profile) built around one question: what can I actually spend? Finance records live per-user in browser Dexie after Better Auth sign-in; the API handles auth, sync/backup/user deletion and the env-gated GoCardless adapter.

## Vocabulary

- **Safe to spend** — recorded balance minus bills due in the next 30 days minus unpaid big costs due in the next 30 days; expected income is never counted.
- **Bills due** — active scheduled bills plus non-dismissed auto-detected recurring charges in the next 30 days.
- **Big costs due** — unpaid period costs with a due date in the next 30 days.
- **Period / set-aside** — semester window holding big costs; unpaid big costs divided by months left.
- **Detected bill** — recurring merchant inferred from imported transactions; merged with scheduled bills per merchant for effective bills.
- **Milestone** — goal progress at 25/50/75/100% naming the real amount.
- **Oracle tests** — existing calc, bank-adapter, English-only locale check, auth round-trip and browser smoke assertions frozen as behavior contracts.

## Routes

`/` landing/registration · `/login` · `/register` · `/verify-email` · `/forgot-password` · `/reset-password` · `/share` PWA share target · `/onboarding` · `/home` · `/transactions` · `/transactions/new` · `/transactions/:id/edit` · `/import` · `/bank/callback` · `/plan` · `/goals` · `/settings`.

## Local setup and fresh clone

```bash
npm ci
sh scripts/doctor.sh            # reports missing .env/DB with setup commands
sh scripts/setup-local-env.sh   # generates gitignored .env with local ports 55432/3210/5240
docker compose up -d db
npm run db:migrate
sh scripts/doctor.sh
sh verify.sh
```

`npm run dev` runs API + web. Local liveness: `http://localhost:3210/api/health/live`; readiness: `http://localhost:3210/api/health/ready`. Frontend: `http://localhost:5240`. The full local stack is `docker compose up -d --build` using the same root `.env`; `docker compose --profile prod up -d --build` adds the `cloudflared` tunnel using `CLOUDFLARE_TUNNEL_TOKEN`. Evidence/smoke screenshots are CI artifacts, not committed.

## Invariants

- Only recorded cash counts; expected income is never included.
- Trellis uses minor units; HUF has 0 decimals, EUR/USD 2.
- English is the only UI language; legacy stored `hu` locale values normalize to `en`, while Hungarian bank-SMS parsing remains in shared calc.
- Context persists per user in Dexie; day-one export and confirmed delete live in Settings.
- Bank sync requires GoCardless env credentials; without them the UI shows an unconfigured state.
