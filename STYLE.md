# Style profile

## Product
- What it is: installable local-first money app for students that ingests bank data (bank link when configured, CSV statement, or pasted/shared bank SMS) and runs the math: bills/subscriptions reserved, safe-to-spend, forecast, affordability, goal and semester plans.
- Who / when: university students (HUF-first, EN + HU), daily on a phone after a purchase or before one, occasionally on desktop to plan.
- Primary job and success: answer "what can I actually spend?" with a number that already carved out bills; success = real safe-to-spend on Home within a minute of onboarding and it updates itself when imported rows arrive.
- Platform and first viewport: React 19 + Vite + Tailwind 4 PWA; 390×844 phone and 1440×900 desktop; landing first viewport holds headline, real registration form, and a live example number.
- Flow spec: `/` register/sign-in → 3-step onboarding (balance + currency → monthly income → import or skip) → Home first value → `/import` (message parse, CSV mapping, bank config state) → `/transactions` (filter/edit fallback) → `/plan`, `/goals`, `/settings`; failure states inline with inputs kept, loading skeletons, empty states with exit actions.
- Category trust conventions: clear ledger math shown as a breakdown (present); privacy controls — data stays in this browser, hide amounts, export/delete (present); honest connection states — unconfigured bank link says so instead of faking a connect (present). Replaced: no testimonials, ratings, user counts or awards.
- Product stance: only recorded money counts (no expected income), bills reserved before spend, auto-detected subscriptions can be dismissed or paused, manual add is a quiet fallback; genre data with a characterful hero; saturation gap: student budget apps are manual CRUD trackers, this one is a running calculation on automatically ingested data.
- Differentiator / one idea: the safe-to-spend number that has already taken your subscriptions out — you don't type routine spending.
- Visitor 5-second job: get "my bills are already off-limits" and start an account.
- Retention stance: none — no streaks, points, leaderboards or notifications; gamification is goal milestones naming real amounts.
- Colour mode: golden-angle
- Visual direction: clean, quick, candid — Revolut structure with Cash App green confidence; one repeated mechanism: the circular safe-to-spend gauge (75% arc, rotated with bottom opening) on Home, and the committed-vs-yours bar on landing.
- Category conventions: every amount has period + unit, sign/icon not colour alone, negative state spelled out.

## Stack
- Framework / language: React 19 + TypeScript, Vite 8, Tailwind CSS 4; Dexie 4 local storage; i18next.
- Backend: NestJS 11 + Drizzle + Postgres + Better Auth (email + password); env-gated GoCardless open-banking adapter.
- Styling system and token format: CSS custom properties in `apps/web/src/index.css` (+ Tailwind `@theme` for fonts), tokens copied from `palette.py --main "#00b867"`; no raw hex in components.
- Existing components to reuse: i18n namespace loader + `check-i18n.mjs`, PWA Vite plugin, shared Zod schemas; old wireframe UI components are replaced.
- Dark/light mechanism: `prefers-color-scheme` (system), tokens for both modes in one file.
- Verify command: `bash scripts/accept.sh`; product-ui `check.mjs --url` at 390×844 and 1440×900 in light and dark.
- Target devices and font scale: 390×844, 768, 1440×900; system font scaling, min 44px touch targets.

## Style source
- Style answer (verbatim): "clean revolut app like ui mixed with cashapp", "easy to use easy, fast, easy landing (registration), bit gamified"; colour `#00b867`; mode "system-compact"; gamified "milestones" only.
- Derived style values: type — system sans, tight display tracking, tabular numerals for money; shape — 8/12/16 + 999px pills; surfaces — off-white page, white tiles without shadows, one deep-green hero band; density — compact; motion — 100/160/260ms ease-out, transform/opacity only, reduced-motion static; colour — green main, orange accent only on the committed bar + milestones.
- Primary reference and mechanism taken: Revolut (sidebar on desktop, money hierarchy, flat tiles, chips) + Cash App (green confidence in the hero, round quick actions).
- Loves: clean Revolut UI; Cash App green; fast, easy landing. Hates: clutter, manual busywork, fake bank connection, generic dashboards.

## Composition plan
- Hero family: product-first split — real registration form (name, email, password) left, live computed example safe-to-spend card right, because the product's value is a number the visitor can watch change.
- Argument order: hero (register + live example) → how the number works (ruled 3 rows: money in automatically, bills reserved, safe to spend) → helpers (forecast, can I afford, alerts) as asymmetric rows with real computed snippets → privacy/control band → closing register CTA; no testimonial/pricing/stats.
- Section rhythm: split hero, ruled 3-row ledger, asymmetric feature rows, full-bleed deep-green closing band; no 3-card grid.
- Shell decisions: logo + Sign in only in nav; left-aligned type; compact density; example card labelled "Example"; mobile stacks headline, form, then example card; fold contains headline, lead, form and safe number.
- Signature move: the circular safe-to-spend gauge inside the flat deep-green card — 75% arc with tick and flat mint centre showing the share of balance that is yours; landing keeps the segmentation bar. No gradients, glows or decorative motion.
- Content objects → layout: the live example calculation (balance 320,000 Ft − bills = safe to spend) is the hero visual itself, computed with the shared calc code, not a decorative card.
- Differences from closest exemplar: new app, no previous site; layout follows this brief only.

## Tokens
- Main colour (user's pick): `#00b867`; derived with `palette.py --main "#00b867"`: light main `#00854A`, main-hover `#006639`, main-subtle `#ECF9F3`, accent `#B83100`, accent-subtle `#F9EFEC`, tone-light `#BCE1D1`, tone-dark `#004627`; dark main `#25F499`, on-main `#0D0F0E`, accent `#F45C25`, main-subtle `#143D2B`; neutrals bg `#FBFBFB`/`#0D0F0E`, surface `#FFFFFF`/`#171918`, text `#151917`/`#EFF0F0`; success/warning/danger/info from palette output.
- Secondary colour role (accent `#B83100`): committed-bill segment in the bar + milestone mark; never a second CTA.
- Type: `ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`; money uses tabular numerals; weights 400/500/600; compact sizes 12/13/14/16/22, display 28/40/56.
- Mode: system (light + dark both built).
- Density: compact.

## Style lock
| Scale | Values |
| --- | --- |
| Spacing | 0, 4, 8, 12, 16, 24, 32, 48 |
| Type | UI 12, 13, 14, 16, 22; display 28, 40, 56; hero amount proportional, lists tabular |
| Weights | 400, 500, 600 |
| Radius (max four) | 8px controls, 12px rows, 16px tiles, 999px chips/segments |
| Elevation | flat tiles + 1px `--border`; dialog/toast single subtle shadow; focus 2px main ring |
| Motion | 100ms press, 160ms state, 260ms sheet; ease-out; only transform/opacity; reduced-motion instant; milestone celebration ≤1.5s capped, reduced-motion static |

Overrides of house defaults:
- allow pill radius 999px for segments/chips (Cash App quick actions, thumb targets).
- allow deep-green `--tone-dark` hero tile (the one committed colour band).
- allow accent on the bar treatment (meaning: money already reserved).
allow: slop/pulse
(allow rationale: loading skeleton pulse and one-time milestone pop only; no decorative looping in app chrome or hero.)

## Decisions log
| Decision | Options (recommended marked) | Tradeoffs | Stakes | Chosen | Why others lost |
| --- | --- | --- | --- | --- | --- |
| Main colour | user #b867 / green #00C26E / cobalt #1B4DFF | brand contrast vs Cash App reference | decide carefully | user `#00b867` | user supplied exact hex |
| Auth | local account / **Better Auth** / skip | real accounts need Postgres; local works offline | decide carefully | Better Auth via existing API | user picked betterauth; finance data stays local |
| Ingestion | local-first import / bank only / **both** | provider keys missing; import works now | decide carefully | both (CSV + messages + env-gated GoCardless) | user wants both; no fake connect |
| Safe-to-spend basis | include expected income / **cash only** | counting income early hides overdraft risk | decide carefully | cash only minus reserved bills | protects students from spending money not yet arrived |
| Currency | multi-currency / **single, fixed at setup** | FX needs rates; one simple currency | clear answer | fixed at setup | no FX in scope |
| Gamification | **milestones only** / streak+badges / progress+streak | streaks can guilt; milestones name real progress | clear answer | milestones only; retention stance none | user chose milestones |
| Bank provider | **GoCardless Bank Account Data** / Enable Banking / Plaid | EU coverage, simple API, keys absent | clear answer | GoCardless adapter behind env config | EU students, simplest HTTP contract |
| Prototype | **throwaway flow.html** / skip | extra step; catches layout issues early | low-stakes | throwaway prototype verified then removed | product-ui floor requires it |

## Open decisions
- none.

## Terms
- Safe to spend — balance minus bills and unpaid big costs due in the next 30 days.
- Committed — money reserved for detected or scheduled bills plus big costs.
- Detected bill — a recurring merchant found from imported transaction history.
- Effective bill — scheduled bills plus non-dismissed detected bills, merged per merchant.
- Period — a semester window holding big costs.
- Set-aside — unpaid big costs in a period divided by months left.
- Milestone — 25/50/75/100% goal progress with its real amount.

## Voice
- Tone words: plain, direct, calm. Banned: seamless, supercharge, unleash, effortless, "game-changing", "AI-powered", "Something went wrong". Actions name the verb and object ("Import statement", "Parse message", "Save transaction"), errors say cause + next step, no blame/apology.

## Real content available
- Facts used on landing: safe-to-spend formula and 30-day window (this spec); per-browser data with export/delete (this build); English + Hungarian (existing i18n); installable PWA with share target (this build); CSV / bank message / env-gated bank link (this build); HUF no decimals, EUR/USD two (existing `format.ts`).
- Example numbers on landing (320,000 Ft balance, 90,000 rent, 5,000 phone, 3,000 streaming) are labelled "Example" and computed with shared calc code — not claims about users.
- No user counts, reviews, ratings, uptime or awards exist; none are shown.

## Prototype record (T1)
- Prototype: `prototype/flow.html` (throwaway; removed after T1 verification, not shipped). `design_lint.py`: 0 failures, 0 warnings. `check.mjs`: desktop 1440×900 and mobile 390×844, light + dark ok. `plan_check.py STYLE.md --new`: OK.
- Accepted interactions: landing split (registration left, deep-green live example right) with toggleable example bills; Home hero + afford helper + parse preview updating balance and safe-to-spend; Import message parser with category select and preview before save.
- Accepted changes from checks: removed off-screen label; segmented controls and bill rows min 44px height; replaced middle-dot strings with commas; single h1 + `<main>`; favicon; reduced-motion rule without `!important`; link styling in the real build uses tokens.
- Open items: none; the real build adds real auth, CSV mapping, bank config state, and full EN/HU copy.
