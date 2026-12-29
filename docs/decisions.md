# Decisions

Format: `YYYY-MM-DD  <decision>  because <reason>  revisit if: <trigger>`

2026-12-20 Use Better Auth email/password on local NestJS API with per-user browser Dexie finance data because account gates sync/backups while finance records stay local-first revisit if: multi-device sync replaces local Dexie storage
2026-12-20 Count only recorded cash in safe-to-spend (no expected income) because students need a conservative spendable number after bills and big costs revisit if: verified income schedule is modelled explicitly
2026-12-20 Keep GoCardless Bank Account Data env-gated and show unconfigured state because live bank linking needs provider credentials and consent revisit if: provider credentials and consent flow are available end-to-end
2026-12-20 Home uses a flat 75% circular safe-to-spend gauge with no gradients/glows because the earlier bar was unmemorable and decorative gradients read as generated slop revisit if: design direction changes by user
2026-12-20 Strip internal process docs and committed evidence images; smoke screenshots/logs are CI artifacts because the product repo should stay clean and proof is reproducible revisit if: offline review needs committed screenshots
2026-12-20 Adopt ESLint flat config + Prettier with single-quote/semicolon style; baseline disables new react-hooks set-state-in-effect and preserve-caught-error because existing code needs baseline lint without behavior refactors revisit if: derived-state effects or smoke diagnostics are refactored
2026-12-20 `verify.sh` is the one full gate and `scripts/accept.sh` delegates to it because existing commands stay valid while removing duplicate gate logic revisit if: legacy accept.sh references no longer exist
2026-12-20 Normal agent autonomy: local edits/tests/commits autonomous; ask before push, PR, deps, migrations, secrets or destructive data because auth/schema/external actions are hard to reverse revisit if: maintainer grants auto mode
2026-12-20 Pre-commit runs lint/typecheck/unit tests; CI runs doctor + full verify because fast local feedback plus reliable remote proof revisit if: hook latency becomes disruptive
2026-12-21 One root .env drives one root compose.yaml; the cloudflared Cloudflare Tunnel service lives in the prod compose profile because local and prod must not drift into separate env/compose files revisit if: deployment needs per-environment compose overrides
2026-12-29 Production environment fails closed: HTTPS public origins/base URL, non-placeholder secrets, non-default DB password, required SMTP, local compose defaults development because public hosting must not rely on operator memory revisit if: a staging environment needs different profiles
2026-12-29 GoCardless requisitions are owned via bank_requisitions rows and sync rejects unknown/foreign ids because shared provider credentials must not expose another user's bank data revisit if: a provider supports OAuth per-user tokens
2026-12-29 SMTP verification/reset via nodemailer, required when SMTP configured because public accounts need verified email and recovery; local/CI stay SMTP-off revisit if: email provider changes or authentication is delegated
2026-12-29 DELETE /api/user requires current password via Better Auth and 5/min throttle because a stolen session alone must not delete an account revisit if: an admin deletion workflow is added
2026-12-29 Backups are per-user DEK-sealed files only with no wrapped-key copies, so deleting the user makes snapshots unreadable (strict crypto-shredding) because deletion must not leave readable backups; no full pg_dump because old dumps would retain deleted users revisit if: a KMS/recovery escrow with retention is introduced
2026-12-29 In-memory throttler retained for one machine because deployment is explicitly single-instance; revisit if: multiple API replicas are added
