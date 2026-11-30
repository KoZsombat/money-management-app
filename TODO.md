# TODO

Working checklist for the student money app. Derived from the code as of 2026-11-30, not from the original plan.

---

## 0. Setup

- [ ] Add `dexie-react-hooks`, `react-hook-form`, `@hookform/resolvers`, `zod`, `better-auth` to `apps/web/package.json`.
- [ ] Decide where the engine lives. Recommended: `packages/shared/src/calc/` — one pure package already imported by API and web, no third workspace to wire. `packages/core` only if you want a hard boundary.

---

## 1. Core engine

Lives in `packages/shared/src/calc/`. Pure functions, plain data in/out, `today` passed in.

- [ ] Input types: `today: string` (YYYY-MM-DD), `timezone`, `currency`, account/period/income/recurring snapshots.
- [ ] `safeToSpendPerDay`: `(balance + confirmedIncomingBeforeNextIncome - fixedCostsBeforeNextIncome - goalSetAside) / max(days, 1)`, floor the result.
- [ ] Next-income resolution: confirmed income beats expected; expected uses median of last 3–6 occurrences and returns a range.
- [ ] Late/early income: flag and widen the range instead of a falsely precise number.
- [ ] Reverse calculator: `requiredMonthly = avgMonthlyExpenses + goalAmount / monthsLeft`, `incomeGap`, `extraHoursPerWeek = gap / (netHourlyRate * weeksPerMonth)`.
- [ ] Three scenarios: earn more, spend less (cuts from largest flexible categories), extend deadline (date it becomes reachable unchanged).
- [ ] Period plan: monthly set-aside from big costs, remaining, over/under.
- [ ] Recurring detection: normalized merchant + amount tolerance + regular interval → proposals.
- [ ] Handle edge cases: 0/1 day left, negative balance, late income, month/semester/leap boundaries, no income history, goal reached, deadline passed. Floor every spendable amount, so safe-to-spend never exceeds available funds.

Done when: every number rendered in the UI comes from these functions.

---

## 2. Local database (Dexie)

- [ ] `apps/web/src/lib/db.ts`: `version(1).stores(...)` for accounts, categories, transactions, incomeSources, recurringItems, periods, goals, bigCosts, userSettings, meta (cursor).
- [ ] Indexes: `id`, `occurredOn`, `[accountId+occurredOn]`, `categoryKey`, `syncState`, `updatedAt`, `periodId`, `nextDueOn`.
- [ ] UUIDv7 id helper (sortable); `crypto.randomUUID()` is v4.
- [ ] One write helper per repo that sets `updatedAt` and `syncState: 'pending'`; soft delete sets `deletedAt`.
- [ ] Repositories per table; no component touches `db.*` directly.
- [ ] Seed default categories (and default account) on first run.
- [ ] Hooks with `useLiveQuery`, filtering out `deletedAt != null`.
- [ ] Multi-table write in one `db.transaction('rw', …)` (e.g. mark bill paid → transaction).
- [ ] Money parsed to integer minor units at the input boundary only.
- [ ] Onboarding writes profile, account, income sources, recurring costs, settings.

Done when: the app renders entirely from Dexie and `mock-data.ts` can be deleted.

---

## 3. Screens wired to local data

- [ ] Onboarding guard: redirect to `/onboarding` when no local profile; never block on auth.
- [ ] Home: safe-to-spend, upcoming items, recent transactions from live queries.
- [ ] Transactions: list, filters via `transactionFilterSchema`, totals.
- [ ] Add transaction: kind, amount, category, date, merchant, note; three taps; validate with `transactionInputSchema`.
- [ ] Edit and delete transaction (soft delete).
- [ ] Plan: period CRUD, big-cost CRUD, paid toggle, monthly set-aside.
- [ ] Goals: CRUD plus reverse calculator with the three scenarios.
- [ ] Settings: language (persisted), currency, timezone, week/month start.
- [ ] Remove `MOCK_*` imports from all pages, then delete `lib/mock-data.ts`.

Done when: a full session works offline, survives reload, and the numbers change as you add data.

---

## 4. Sync and auth client

- [ ] `better-auth` client in `apps/web/src/lib/auth.ts` (same-origin cookie via `/api/auth`).
- [ ] Sign-in/sign-up wired to stable error codes, translated client-side.
- [ ] Sync client: push pending → pull from cursor, loop while `hasMore`.
- [ ] Persist cursor in Dexie `meta`; validate each pulled record with `syncEntitySchema` before `bulkPut`.
- [ ] Rejection handling: `stale` → accept server copy on next pull, clear `syncState`.
- [ ] Triggers: app open, `online`, `visibilitychange`, debounced after writes.
- [ ] First login with local data: push everything up.
- [ ] Sign out keeps local data; sync badge in `AppShell` reflects real state.
- [ ] Add `bigCosts` to the server (Drizzle table + migration), `syncTableSchema`, and `SYNC_TABLE_DEFS`.

Done when: a transaction added offline on one device appears on a second device after reconnect.

---

## 5. PWA completeness

- [ ] Update prompt UI (`registerType: 'autoUpdate'` currently updates silently).
- [ ] Install prompt (beforeinstallprompt + iOS instructions).
- [ ] `navigator.storage.persist()` on first meaningful write.
- [ ] Offline/sync banner driven by real state, replacing the hardcoded "local only".
- [ ] `env(safe-area-inset-bottom)` padding on `BottomNav` and the bottom of `main`.
- [ ] Verify install and offline start on iOS Safari and Android Chrome.

---

## 6. Design

- [ ] Tokens in `index.css` `@theme`: ink, paper, accent, danger, muted; two border weights; zero radius.
- [ ] Component state matrix: default, hover, active, focus-visible, disabled, error, loading.
- [ ] `Field` gets an `error` slot; add a form-level error summary.
- [ ] Empty states for home, transactions, plan, goals (copy in both languages).
- [ ] Safe-to-spend breakdown visual (balance vs committed vs spendable), single form.
- [ ] Onboarding as a stepper, target under 3 minutes.
- [ ] Decide and state desktop behavior (tab bar vs side rail).
- [ ] Accessibility: axe pass, keyboard-only pass, 200% zoom, re-check `text-[9px]`/`text-[11px]` labels, touch targets ≥ 44px.
- [ ] Dark mode: decide yes/no; if no, document the decision.

---

## 7. CSV import, export, privacy

- [ ] Import: column mapping, `importHash` computation, duplicate detection, preview before commit.
- [ ] Presets for OTP, K&H, Erste, MBH, Revolut exports.
- [ ] Export JSON + CSV from `GET /me/export`.
- [ ] Delete account: re-auth, hard delete, clear local data, confirmation copy.
- [ ] Privacy policy, data-processing description, cookie notice.

---

## Later

### Payment planning (bill schedule)

- Missing: mark-as-paid link to a transaction, bill calendar, per-bill lead time, cash-flow projection to next income, "can I afford this before payday".
- Schema mostly ready: `recurring_items.nextDueOn`, `big_costs.dueOn`.
- Prerequisite: `bigCosts` sync table (section 4).
- Est. 1–2 weeks. Do this first of the four — it is what makes notifications worth building.

### Notifications

- Reliable delivery needs server push: account + synced data + VAPID keys + push-subscription table + API scheduler + `push` handler in the service worker.
- iOS: installed PWA only, permission after a user gesture, nothing scheduled while closed without the server.
- Cheap interim: `.ics` export of due bills — offline, no infra, no permission prompt. Do this before web push.
- Est. 1–2 weeks after sync is solid.

### Home-screen widget

- Not possible in a PWA. No browser ships a widget API; the Badging API only adds a count/dot to the installed icon.
- Real path: Capacitor + WidgetKit (iOS) + Glance (Android), reading a shared snapshot (App Group / DataStore), plus store distribution and native maintenance.
- Est. 2–3 weeks plus ongoing native work. Only after the engine is stable — a widget showing a wrong number is worse than none.

### Real bank data (PSD2 / AIS)

- Use a licensed aggregator only; never handle bank credentials. Evaluate Salt Edge and GoCardless Bank Account Data for Hungarian coverage and current pricing.
- Consent redirect + callback + ~90-day re-consent UX are mandatory.
- Hard part is categorization: bank rows arrive with no `categoryKey`; merchant normalization becomes the real work.
- Compliance: aggregator licence/agent status, DPA, DPIA, retention. Requires production sync already working.
- Est. 3–5 weeks plus per-account monthly cost.

---

## Order

1. Section 0 setup → section 1 engine (nothing numeric is trustworthy until then).
2. Section 2 Dexie → section 3 screens → delete mocks.
3. Section 4 sync/auth, including the missing big-costs table.
4. Section 6 design states (after writes exist, because half the states are write states).
5. Section 7 CSV/export/privacy.
6. Later: bills → `.ics` → web push → bank sync → Capacitor/widget.

## Verify

```bash
npm run typecheck
npm run build
npm run i18n:check -w @mm/web
```
