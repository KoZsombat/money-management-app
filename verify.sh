#!/bin/sh
# Single verification gate: types, lint, format, build, unit/contract tests,
# i18n parity, auth round-trip and browser smoke.
set -eu
ROOT=$(CDPATH= cd -- "$(dirname "$0")" && pwd)
cd "$ROOT"

npm run typecheck
npm run lint
npm run format:check
npm run build
npm test
npm run test:web
npm run test:auth
npm run test:e2e

echo "verify: all checks passed"
