#!/bin/sh
# Per-user encrypted backup snapshots (strict crypto-shredding).
# Usage: sh scripts/backup-users.sh export
#        sh scripts/backup-users.sh restore <userId> <file> --yes
set -eu
ROOT=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
cd "$ROOT"

if [ -z "${1:-}" ]; then
  echo "usage: $0 export | restore <userId> <file> --yes" >&2
  exit 1
fi

umask 077
mkdir -p "$ROOT/backups"
chmod 700 "$ROOT/backups" 2>/dev/null || true

exec docker compose run --rm --no-deps \
  --user "$(id -u):$(id -g)" \
  -v "$ROOT/backups:/app/backups" \
  api node apps/api/dist/backup/cli.js "$@"
