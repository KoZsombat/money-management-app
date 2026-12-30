# Style profile — Trellis

## Product

- What it is: Student money app (Trellis) for HUF/EUR/USD profiles; React PWA on phone and desktop, English-only.
- Primary job: show what is safe to spend after bills and unpaid big costs; success is a trustworthy spendable number and an account that starts tracking.
- Conversion goal: Create account / start tracking (existing RegisterForm primary CTA on landing).
- First viewport: island navbar over a full-bleed pixel-garden hero, the honest headline and Create account.
- Flow spec: landing → Create account → onboarding (balance, income, import/skip) → Home safe-to-spend; inline failures, resend link, back to sign in; first-session value is the safe-to-spend figure.
- Category trust conventions: local-first/privacy explanation, labeled calculation example from shared calc, env-gated bank linking with honest unconfigured state; no fake reviews, awards, logos or bank claims.
- Product stance: cash-only safe-to-spend; expected income never counted; calm finance-first utility.
- Differentiator: safe to spend = recorded balance − bills due − unpaid big costs due in the next 30 days.
- Genre: warm garden-editorial fintech; the material is numbers, ledger rows and a pixel trellis garden.
- Retention stance: none

## Stack

- React 19 + Vite 8 + Tailwind 4 PWA; NestJS 11 API; shared Zod/calc; Dexie local data; no new deps.
- Styling: Tailwind 4 + semantic CSS tokens in `palette-tokens.css` / `palette-theme.css`; landing composition in `landing.css`; app primitives in `index.css`.
- Existing components: `apps/web/src/components/ui.tsx`, `AppShell.tsx`, `BrandMark.tsx`, `TrellisScene.tsx`, `PixelIcon.tsx`; routes/test ids/accessible names preserved.
- Mode: dark only (light mode removed; ignores prefers-color-scheme), comfortable density; 320/390/768/1440.
- Figma: unavailable — design board used.

## Adoption (existing site)

- Baseline: first-pass Trellis UI rejected as too little visual change and bordered-card generic; explicit rebuild requested.
- Must not change: routes, accessible names, test ids (except language selector removal), calculations, auth/API/Dexie contracts, HUF/EUR/USD rules, Hungarian SMS parser.
- Verdict: rebuild-from-facts → garden-editorial landing applied after explicit prototype approval; app surfaces redesigned around it.

## Style source

- Style answer (verbatim): “modern clean but a bit luxury app”, garden-editorial landing, Revolut-like app clarity; approved prototype direction.
- Visual direction: warm / atmospheric / precise; pixel-art trellis garden plates, full-bleed scene bands, borderless tonal sections, balance-first app card.
- References: BamboUI-like atmospheric art/borderless editorial bands and kozsombat `ai-environment` rich varied scenes; Revolut app clarity and balance-first hierarchy for the app; original art, copy and mark only.
- Void: bordered cards, dot-pill labels, uppercase eyebrows, AI-slop badges, gradients-as-ornament, glass except the sticky island, copied assets.
- Conflict resolved: dark-mode brand contrast failures fixed with fixed on-dark tokens (`--light`, `--light-soft`, `--hero-*`).

## Composition plan

- Hero family: full-bleed illustrated garden scene as hero background with cream scrim, editorial left copy, island navbar, 2-line headline with gold-highlighted “spend”.
- Argument order: honest number → stats → statement/formula + gate art → 3 steps → sunrise live example with shared calc → features field-guide → gold cash-only contrast bar → audience triptych → privacy walled garden → FAQ → CTA form + night garden footer.
- Section rhythm: tonal full-bleed bands with ≥6 distinct layouts; no three-card filler; table-like ledger/feature rows; art plates alternate right/left/full-bleed.
- Shell decisions: fixed translucent island navbar (68px desktop, 58px mobile, hides down-scroll, returns up-scroll); single-row mobile with hidden sign-in and compact CTA; dark footer with giant wordmark; no side navigation on landing.
- Signature move: pixel-art garden plate system across landing hero, auth aside, the animated full-bleed app balance card and final CTA, with the gold-highlighted “spend” pill on landing; static under reduced motion.
- Content object → layout: real safe-to-spend example 320,000 − 90,000 − 5,000 − 3,000 − 38,000 from shared calc as interactive mock and labeled split bar.
- App layout: dark forest sidebar desktop; sticky dark header + floating forest bottom nav mobile with content-sized tabs and gaps; balance-first hero card with full-bleed animated garden background and dark scrim, split currency/value amount, daily allowance chip and round in-card quick actions (no status gauge/ring); balance breakdown moved to a lower panel; flat dark surface panels in two columns.
- Auth/Onboarding layout: split dark garden aside + dark form panel on desktop, single-column on mobile.
- Section titles: full-width 1–2 lines desktop, maximum 3 mobile; sentence-case labels only.

## Tokens

- Colour mode: golden-angle (warm garden accents).
- Visual direction: warm / atmospheric / precise; warm paper/forest/sage/gold plus pixel-garden canvas plates and borderless tonal bands.
- Main control: moss `#C6D88D` on dark canvas `#0B1710`; surface `#14291E`; fixed landing art bands keep paper `#F1EEE1`, forest `#05130D`, sage `#AEB893` and gold `#D9B56A`.
- Brand fixed: deep `#05130D`, forest-deep `#072017`, sage `#AEB893`, sage-dark `#5F7350`, moss `#C6D88D`, gold `#D9B56A`, gold-deep `#8C6425`, ink `#0E2418`, light `#FBF8EE`.
- Hero/dark surface fixed: bg `#05130D`, text `#FBF8EE`, muted `#E6EFC8`, track `rgba(251,248,238,.16)`, safe `#C6D88D`, bills `#D9B56A`, big `#AEB893`.
- Accent: gold `#D9B56A`; warning/danger/info roles tuned for ≥4.5:1 body text on dark surfaces.
- Radii: 16px base for controls/cards/chips/scenes; island surface uses concentric outer radius 24px desktop / 22px mobile around 16px controls (16 + 8/6px padding); pixel tick 6px inside 20px checkbox.
- Type: system sans 400/500/600; display clamp(46px,7vw,104px); landing titles clamp(38px,5.2vw,72px); app h1 clamp(30px,4vw,44px); tabular/mono figures for money.
- Motion: island hide 220ms; FAQ grid-row/opacity 280/220ms; rise 560ms; transitions ≤260ms; reduced-motion static.

## Style lock

| Scale     | Values                                                                                       |
| --------- | -------------------------------------------------------------------------------------------- |
| Spacing   | 0, 4, 8, 12, 16, 24, 32, 48, 64                                                              |
| Type      | UI 12, 13, 14, 15, 16, 20px; landing display clamp(38–104px), app title clamp(30–44px)       |
| Weights   | 400, 500, 600                                                                                |
| Radius    | base 16px controls/cards/chips/scenes; island outer 24/22px = 16px + 8/6px padding; tick 6px |
| Elevation | flat tonal surfaces; hero-card shadow-free; overlay shadow only                              |
| Motion    | 100/140/220/280/560ms out; opacity/transform/grid-rows; reduced-motion static                |

## Decisions log

| Decision         | Options                                               | Tradeoffs                                              | Chosen                                                                                                                        | Why others lost                                                                            |
| ---------------- | ----------------------------------------------------- | ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Visual direction | first-pass green cards vs approved garden editorial   | cards read generic; garden gives identity              | approved warm paper/forest/sage/gold + pixel garden                                                                           | first pass rejected as too little UI change and bordered-card generic                      |
| Art system       | SVG lattice field vs pixel-art garden plates          | SVGs were sparse; garden plates feel ownable           | canvas pixel garden scenes shared across hero/auth/app/final                                                                  | field lacked story and variety                                                             |
| Navbar           | full-width bar vs floating island                     | bar overlapped/too large; island needs contrast care   | translucent island, 68/58px, white text, hide on scroll down                                                                  | full-width dark header failed contrast and dominance                                       |
| Landing labels   | dot-pills vs plain headings                           | pills read AI slop                                     | plain section titles, no dots/eyebrows                                                                                        | dot labels rejected explicitly                                                             |
| App direction    | tile grid vs Revolut-like balance hierarchy           | grid hides the number                                  | balance-first hero card, quick tiles, flat panels, floating mobile nav                                                        | card grid repeated generic template                                                        |
| Hero card        | flat typographic card vs art-background card          | plain ledger card read worse than references           | full-bleed animated garden bg + scrim, minimal safe data, circular in-card actions; no status gauge; breakdown panel below    | user rejected flat card; then rejected the status ring as unneeded                         |
| Brand mark       | old A-lattice vs checkerboard vs user's pixel X image | prior hand-built attempts rejected                     | user-provided X trellis image processed directly to raster PNG: recolored moss-soft `#E6EFC8` ink on forest-deep rounded tile | user directed using their image, recoloring and adding background; no hand-drawn ASCII/SVG |
| Colors           | `#0B5E43` green system vs garden palette              | green failed dark brand text; warm palette matches art | curated dark-only warm tokens with fixed on-dark values                                                                       | contrast failures and mismatch with art; light mode removed                                |
| Theme            | system light/dark vs dark only                        | user asked to delete light mode                        | dark-only tokens, `color-scheme: dark`, dark PWA chrome                                                                       | light mode removed by explicit user request                                                |
| FAQ              | instant details vs animated disclosure                | instant feels broken                                   | animated grid-row/opacity, reduced-motion instant                                                                             | user requested animation; added to product-ui skill                                        |

## Open decisions

- none.

## Terms

- safe to spend — recorded balance minus bills due and unpaid big costs due in the next 30 days; expected income never counted.
- garden plate — canvas pixel-art land/trellis scene shared across hero, auth, app balance card and final CTA.
- pixel trellis X mark — user-supplied pixel X trellis image recolored to moss-soft `#E6EFC8` on a rounded forest-deep tile; raster PNG generated directly from the supplied image for header and icons.
- island navbar — floating translucent forest capsule with white text; hides down-scroll, returns up-scroll.
- legacy locale — stored `hu` normalized to `en` at boundaries.

## Signature move

- Full-bleed pixel-garden hero plate with the gold-highlighted “spend” word, repeated in the auth aside, final CTA and footer finale; app balance card stays typographic with clean circular gauge and ledger panel; reduced motion static.

## Voice

- Calm, plain, specific; no hype, guilt, urgency or “Money” product name. Actions: Create account, Sign in, Add transaction, Import.

## Real content available

| Fact                                                                                           | Source                                             | Where it lands                        |
| ---------------------------------------------------------------------------------------------- | -------------------------------------------------- | ------------------------------------- |
| Safe to spend = balance − bills due − unpaid big costs due in next 30 days; no expected income | `packages/shared/src/calc/safe-to-spend.ts`        | hero, formula, example, contrast, FAQ |
| 30-day window, 0 expected income, 3 import ways, 1 browser store                               | `docs/CONTEXT.md`, `LandingPage` + shared calc     | stats band, privacy, FAQ              |
| Finance records per-user in browser Dexie; export/delete in Settings                           | `docs/CONTEXT.md`                                  | privacy band, final, footer           |
| Import bank message/CSV; bank linking env-gated; PWA install                                   | `apps/web/src/pages/ImportPage.tsx`, shared parser | steps, features, FAQ                  |
| Fixed currency per profile; minor units HUF 0 / EUR/USD 2                                      | `docs/CONTEXT.md`                                  | features, FAQ                         |
| Example 320,000 − 90,000 − 5,000 − 3,000 − 38,000                                              | `LandingPage` constants + shared calc              | example mock, contrast bar            |

- Copy contract: use only these facts; no invented reviews/stats/awards; money example labeled; HUF example computed by shared calc.
