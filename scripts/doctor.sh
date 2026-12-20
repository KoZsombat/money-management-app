#!/bin/sh
# Environment doctor for the money-management workspace.
# Checks Node, Docker, Chrome, node_modules, .env, database readiness and ports.
set -eu
ROOT=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
cd "$ROOT"

fail() {
  printf 'doctor: %s\n' "$1" >&2
  exit 1
}

command -v node >/dev/null 2>&1 || fail "Node is not installed; install Node >=22.12"
node -e '
const [major, minor] = process.versions.node.split(".").map(Number);
if (major < 22 || (major === 22 && minor < 12)) {
  console.error(`doctor: Node >=22.12 required, found ${process.versions.node}`);
  process.exit(1);
}
'

command -v docker >/dev/null 2>&1 || fail "Docker is not installed"
docker info >/dev/null 2>&1 || fail "Docker daemon is not running; start Docker Desktop or the docker service"

CHROME_FOUND=""
if [ -n "${CHROME_PATH:-}" ] && [ -x "${CHROME_PATH}" ]; then
  CHROME_FOUND="${CHROME_PATH}"
else
  for candidate in \
    /usr/bin/google-chrome \
    /usr/bin/chromium \
    /usr/bin/chromium-browser \
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"; do
    if [ -x "$candidate" ]; then
      CHROME_FOUND="$candidate"
      break
    fi
  done
fi
[ -n "$CHROME_FOUND" ] || fail "Google Chrome not found; install Chrome or set CHROME_PATH"
export CHROME_PATH="$CHROME_FOUND"

[ -d "$ROOT/node_modules" ] || fail "node_modules missing; run: npm ci"
[ -f "$ROOT/.env" ] || fail "root .env is missing; run:
  sh scripts/setup-local-env.sh
  docker compose up -d db
  npm run db:migrate"

set -a
# shellcheck disable=SC1091
. "$ROOT/.env"
set +a

DATABASE_URL="${DATABASE_URL:-}" node -e '
const { Client } = require("pg");
const url = process.env.DATABASE_URL;
if (!url) {
  console.error("doctor: DATABASE_URL is not set in .env");
  process.exit(1);
}
const client = new Client({ connectionString: url });
client
  .connect()
  .then(() => client.end())
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(`doctor: database unreachable (${error.message}); run: docker compose up -d db && npm run db:migrate`);
    process.exit(1);
  });
' || exit 1

port_busy() {
  node -e '
const net = require("net");
const port = Number(process.argv[1]);
const socket = net.connect({ host: "127.0.0.1", port });
socket.setTimeout(400);
socket.on("connect", () => {
  socket.destroy();
  process.exit(0);
});
socket.on("error", () => process.exit(1));
socket.on("timeout", () => {
  socket.destroy();
  process.exit(1);
});
' "$1"
}

API_PORT="${PORT:-3000}"
WEB_PORT="${WEB_PORT:-8081}"

if port_busy "$API_PORT"; then
  curl -sf "http://127.0.0.1:$API_PORT/api/health/ready" >/dev/null 2>&1 || fail "API port $API_PORT is held by another service"
fi
if port_busy "$WEB_PORT"; then
  curl -sf "http://127.0.0.1:$WEB_PORT/" >/dev/null 2>&1 || fail "web port $WEB_PORT is held by another service"
fi

printf 'doctor: ok (node %s, chrome %s, db ready, ports %s/%s)\n' "$(node -p 'process.versions.node')" "$CHROME_FOUND" "$API_PORT" "$WEB_PORT"
