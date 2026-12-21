#!/bin/sh
# Creates the gitignored root environment file for local dev if it is missing.
# Values are local-only defaults; secrets are generated, never printed.
# Host ports avoid clashing with other local projects: Postgres 55432, API 3210,
# web 5240. Override with POSTGRES_PORT / PORT / WEB_PORT or pass --reset.
set -eu
ROOT=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
TARGET="$ROOT/.env"
if [ -f "$TARGET" ] && [ "${1:-}" != "--reset" ]; then
  echo "local env exists"
  exit 0
fi
SECRET=$(openssl rand -hex 32)
BACKUP_KEY=$(openssl rand -hex 32)
DB_USER=postgres
DB_PASSWORD=postgres
DB_NAME=money_management
DB_PORT=${POSTGRES_PORT:-55432}
API_PORT=${PORT:-${API_PORT:-3210}}
WEB_PORT=${WEB_PORT:-5240}
{
  printf 'NODE_ENV=development\n'
  printf 'POSTGRES_USER=%s\n' "$DB_USER"
  printf 'POSTGRES_PASSWORD=%s\n' "$DB_PASSWORD"
  printf 'POSTGRES_DB=%s\n' "$DB_NAME"
  printf 'POSTGRES_PORT=%s\n' "$DB_PORT"
  printf 'PORT=%s\n' "$API_PORT"
  printf 'WEB_PORT=%s\n' "$WEB_PORT"
  printf 'DATABASE_URL=postgres://%s:%s@localhost:%s/%s\n' "$DB_USER" "$DB_PASSWORD" "$DB_PORT" "$DB_NAME"
  printf 'BETTER_AUTH_SECRET=%s\n' "$SECRET"
  printf 'BACKUP_MASTER_KEY=%s\n' "$BACKUP_KEY"
  printf 'BETTER_AUTH_URL=http://localhost:%s\n' "$WEB_PORT"
  printf 'WEB_ORIGINS=http://localhost:%s\n' "$WEB_PORT"
  printf 'WEB_ORIGIN=http://localhost:%s\n' "$WEB_PORT"
  printf 'TRUST_PROXY=1\n'
  printf 'TRUSTED_PROXY_IPS=\n'
  printf 'SYNC_TOMBSTONE_RETENTION_DAYS=30\n'
  printf 'LOG_LEVEL=info\n'
} > "$TARGET"
echo "local env created"
