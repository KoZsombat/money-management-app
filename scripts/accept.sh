#!/bin/sh
# ACCEPT for docs/specs/student-money-app.md.
# Runs: shared calc tests, full build, bank adapter contract tests, typecheck,
# i18n parity, Better Auth round-trip, and the headless Chrome smoke flows
# (desktop 1440 + mobile 390) with zero console errors.
set -eu
ROOT=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
cd "$ROOT"

[ -f "$ROOT/.env" ] || sh scripts/setup-local-env.sh

echo "accept: shared calculation tests"
npm run build -w @mm/shared >/dev/null
node --test tests/calc.test.mjs

echo "accept: full build"
npm run build >/dev/null

echo "accept: bank adapter contract tests"
node --test tests/bank-adapter.test.mjs

echo "accept: typecheck"
npm run typecheck >/dev/null

echo "accept: i18n parity"
npm run i18n:check -w @mm/web

echo "accept: Better Auth round-trip"
bash scripts/auth-check.sh

echo "accept: browser smoke (desktop + mobile)"
node scripts/smoke-ui.mjs --stage all

echo "accept: all checks passed"
