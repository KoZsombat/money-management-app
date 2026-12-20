#!/bin/sh
# Compatibility wrapper: scripts/accept.sh delegates to the canonical verify.sh.
set -eu
ROOT=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
exec sh "$ROOT/verify.sh"
