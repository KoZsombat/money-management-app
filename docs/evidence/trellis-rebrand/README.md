# Trellis rebrand evidence — dark-only garden revision

Captured 2026-12-30 after applying the approved garden prototype, removing light mode, fixing mobile UI defects and rebuilding the Home safe-to-spend card as a reference-like animated garden card without a status gauge. All screenshots were captured with `prefers-color-scheme: light` emulated and still render dark-only.

## Commands and results

- `sh verify.sh` — **all checks passed** after the final raster logo from the user's image + equal-width nav: typecheck, lint, format:check, build, 79 unit/contract tests, English-only locale check, auth round-trip, browser smoke 8/8 at 1440×900 and 390×844 (`ACCEPT_EXIT=0`).
- `bun scripts/check.mjs --url http://localhost:5240 --scheme light|dark --out /tmp/trellis-final-*` — landing 1440×900 and 390×844 **ok** in both system preference schemes (forced dark); zero console errors/overflow.
- `bun scripts/check.mjs --url http://localhost:5240/{login,register,forgot-password} --scheme dark` — all auth routes **ok** at 1440×900 and 390×844.
- `python3 scripts/plan_check.py STYLE.md --new` — **OK (new)**.
- Brand mark is raster PNG generated directly from the user-supplied X trellis image (recolored `#E6EFC8` on `#072017`), so the SVG-only `brand_check.py` no longer applies; all icon sizes/alpha verified with PIL.
- Manual browser checks after the final build: no horizontal overflow at 320/390/1440; animated garden canvas confirmed changing frames; hide-amounts toggle verified (`HUF 320,000` → `••••` → restored); no status ring/gauge present; Import tabs fit at 320/360/390; mobile bottom-nav tabs all equal width (68.8px at 390, 62.8px at 360, 54.8px at 320) with fitting labels; final raster X trellis logo visible in header, landing, auth and app at 16/32/38/96 sizes with no broken image.

## Screens

- Landing: `landing-1440.png`, `landing-390.png` (island CTA uses concentric 16px-in-24/22px corners).
- Auth: `login-1440.png`, `login-390.png`, `register-1440.png`, `register-390.png`, `forgot-1440.png`, `forgot-390.png`.
- Onboarding: `onboarding-desktop.png`, `onboarding-mobile.png`.
- App: `app-desktop.png`, `app-mobile.png` (balance-first hero card with full-bleed animated garden art and scrim, split amount, daily chip and round in-card quick actions; no status ring; breakdown panel moved lower).
- Import: `import-desktop.png`, `import-mobile.png` (tabs fit device width).
- Brand mark: user-supplied X trellis raster generated from their image (`brand/trellis-mark.png`, visible in `landing-1440.png`, `landing-390.png`, `app-desktop.png`, `app-mobile.png`); size proof at 16/32/96px + wordmark on dark grounds: `brand-mark-sizes.png`.

## Human checks

- Review the animated art-background safe-to-spend card for hierarchy, readability over the scrim, and mobile spacing; verify the canvas animates and stops under reduced motion.
- Galleries remain original pixel-garden art drawn in-app; no remote assets or copied reference assets.
- Confirm final cleanup/commit/PR only after proof review.
