#!/bin/sh
# Verifies Better Auth email/password round-trip against Postgres:
# sign-up -> session -> sign-in -> sign-out -> no session.
# Starts the DB + API if they are not running. Needs Docker and curl.
set -eu
ROOT=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
cd "$ROOT"
[ -f "$ROOT/.env" ] || sh scripts/setup-local-env.sh
set -a
. "$ROOT/.env"
set +a

API_PORT=${PORT:-3000}
WEB_ORIGIN_VALUE=${WEB_ORIGIN:-http://localhost:5173}
BASE="http://127.0.0.1:$API_PORT"

docker compose up -d db >/dev/null 2>&1 || true
DB_STATUS=none
for _ in $(seq 1 40); do
  DB_STATUS=$(docker inspect --format '{{.State.Health.Status}}' money-management-db 2>/dev/null || echo none)
  [ "$DB_STATUS" = healthy ] && break
  sleep 1
done
if [ "$DB_STATUS" != healthy ]; then
  echo "auth-check: postgres is not healthy ($DB_STATUS)" >&2
  exit 1
fi

npm run db:migrate >/dev/null 2>&1 || npm run db:migrate

API_PID=""
if ! curl -sf "$BASE/api/health/ready" 2>/dev/null | grep -q '"status":"ok"'; then
  if curl -sf "$BASE/api/health/ready" >/dev/null 2>&1; then
    echo "auth-check: port $API_PORT is held by another service (health did not match)" >&2
    exit 1
  fi
  npm run build -w @mm/shared >/dev/null
  npm run build -w @mm/api >/dev/null
  node apps/api/dist/main.js >/tmp/mm-auth-check-api.log 2>&1 &
  API_PID=$!
  trap 'kill "$API_PID" 2>/dev/null || true' EXIT INT TERM
  UP=0
  for _ in $(seq 1 40); do
    if curl -sf "$BASE/api/health/ready" 2>/dev/null | grep -q '"status":"ok"'; then
      UP=1
      break
    fi
    sleep 0.5
  done
  if [ "$UP" != 1 ]; then
    echo "auth-check: API did not start on port $API_PORT" >&2
    tail -20 /tmp/mm-auth-check-api.log >&2 || true
    exit 1
  fi
fi

JAR=$(mktemp)
BODY=$(mktemp)
cleanup() {
  rm -f "$JAR" "$BODY"
  if [ -n "$API_PID" ]; then kill "$API_PID" 2>/dev/null || true; fi
}
trap cleanup EXIT INT TERM

EMAIL="mm-auth-check-$(date +%s)@example.com"
PASSWORD="CheckPass123!"

fail() {
  echo "auth-check: $1" >&2
  if [ -f "$BODY" ]; then head -c 400 "$BODY" >&2; echo >&2; fi
  exit 1
}

code=$(curl -sS -o "$BODY" -w '%{http_code}' -c "$JAR" \
  -H 'Content-Type: application/json' -H "Origin: $WEB_ORIGIN_VALUE" \
  -d "{\"name\":\"Auth Check\",\"email\":\"$EMAIL\",\"password\":\"$PASSWORD\"}" \
  "$BASE/api/auth/sign-up/email")
[ "$code" = "200" ] || fail "sign-up failed (HTTP $code)"

session=$(curl -sS -b "$JAR" -H "Origin: $WEB_ORIGIN_VALUE" "$BASE/api/auth/get-session")
printf '%s' "$session" | grep -q "\"email\":\"$EMAIL\"" || fail "session missing user after sign-up"

code=$(curl -sS -o "$BODY" -w '%{http_code}' -c "$JAR" \
  -H 'Content-Type: application/json' -H "Origin: $WEB_ORIGIN_VALUE" \
  -d "{\"email\":\"$EMAIL\",\"password\":\"$PASSWORD\"}" \
  "$BASE/api/auth/sign-in/email")
[ "$code" = "200" ] || fail "sign-in failed (HTTP $code)"

code=$(curl -sS -o "$BODY" -w '%{http_code}' -b "$JAR" -c "$JAR" -X POST \
  -H 'Content-Type: application/json' -H "Origin: $WEB_ORIGIN_VALUE" \
  -d '{}' "$BASE/api/auth/sign-out")
[ "$code" = "200" ] || fail "sign-out failed (HTTP $code)"

after=$(curl -sS -b "$JAR" -H "Origin: $WEB_ORIGIN_VALUE" "$BASE/api/auth/get-session")
[ "$after" = "null" ] || fail "session still present after sign-out"

echo "auth-check: sign-up, session, sign-in, sign-out ok"
