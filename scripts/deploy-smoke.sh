#!/usr/bin/env bash
# Deployment smoke test (H-03): build and start the real docker-compose.prod.yml stack
# with throwaway secrets, then check it end to end through nginx. Runs in CI after the
# test suites, because the suites can pass while the packaged app cannot start (H-01f;
# H-03 found two such startup failures).
#
#   scripts/deploy-smoke.sh          # tears the stack down at the end
#   KEEP=1 scripts/deploy-smoke.sh   # leaves it running on $HTTP_PORT
#
# Uses its own compose project name, so it never touches a running "vayam" stack.
set -euo pipefail
cd "$(dirname "$0")/.."

export COMPOSE_PROJECT_NAME="${COMPOSE_PROJECT_NAME:-vayam-smoke}"
export HTTP_PORT="${HTTP_PORT:-8088}"
BASE="http://localhost:$HTTP_PORT"
ENV_FILE="$(mktemp)"
COMPOSE=(docker compose -f docker-compose.prod.yml --env-file "$ENV_FILE")

secret() { head -c 36 /dev/urandom | base64 | tr -d '/+=\n'; }
cat > "$ENV_FILE" <<EOF
DOMAIN=$BASE
DB_PASSWORD=$(secret)
JWT_SECRET=$(secret)
ENCRYPTION_SECRET=$(secret)
MINIO_ROOT_PASSWORD=$(secret)
EOF

cleanup() {
  status=$?
  if [ "$status" -ne 0 ]; then
    echo "--- backend log (last 60 lines) ---"
    "${COMPOSE[@]}" logs --no-color --tail 60 backend || true
  fi
  if [ -z "${KEEP:-}" ]; then
    "${COMPOSE[@]}" down -v --remove-orphans >/dev/null 2>&1 || true
  fi
  rm -f "$ENV_FILE"
  exit "$status"
}
trap cleanup EXIT

fail() { echo "FAIL: $*"; exit 1; }
check() { echo "ok   $*"; }

# --wait returns once every service with a health check is healthy (backend included).
"${COMPOSE[@]}" up -d --build --wait --wait-timeout 300

code() { curl -s -o /dev/null -w '%{http_code}' "$@"; }

[ "$(code "$BASE/")" = 200 ] || fail "GET / did not return 200"
check "GET / 200"
[ "$(code "$BASE/feed")" = 200 ] || fail "GET /feed (SPA fallback) did not return 200"
check "GET /feed 200 (SPA fallback)"

headers="$(curl -s -D - -o /dev/null "$BASE/")"
echo "$headers" | grep -qi "^content-security-policy:.*script-src 'self' 'sha256-" \
  || fail "the CSP does not name the inline script by hash"
echo "$headers" | grep -qi "__CSP_SCRIPT_HASHES__" && fail "the CSP placeholder was not replaced"
# The hash the browser will compute: the inline script's text after HTML newline
# normalisation (CRLF -> LF). H-03's drill found a policy built from CRLF bytes.
inline="$(curl -s "$BASE/" | tr -d '\r' | awk '/<script>/{f=1; sub(/.*<script>/, ""); } f{ if (sub(/<\/script>.*/, "")) { printf "%s", $0; exit } print }')"
expected="sha256-$(printf '%s' "$inline" | openssl dgst -sha256 -binary | base64)"
echo "$headers" | grep -qF "'$expected'" || fail "the CSP does not allow the inline script the browser sees ($expected)"
check "CSP with script hashes (inline script allowed as the browser hashes it)"

main_js="$(curl -s "$BASE/" | grep -o 'main-[A-Z0-9]*\.js' | head -1)"
[ -n "$main_js" ] || fail "index.html names no main bundle"
bundle="$(curl -s "$BASE/$main_js")"
for chunk in $(curl -s "$BASE/" | grep -o 'chunk-[A-Z0-9]*\.js'); do bundle="$bundle$(curl -s "$BASE/$chunk")"; done
echo "$bundle" | grep -q "onrender.com" && fail "the bundle calls the Render host instead of /api (SEC-25)"
check "bundle uses the same-origin API"

[ "$(code "$BASE/api/posts?size=1")" = 200 ] || fail "public read through nginx did not return 200"
check "GET /api/posts 200 (proxy, database, migrations)"
[ "$(code "$BASE/api/auth/me")" = 401 ] || fail "GET /api/auth/me without a session did not return 401"
check "GET /api/auth/me 401"

# An upload URL ends in .png/.jpg; nginx's static-asset rule must not take it from the API.
# The API answers in JSON; nginx's own 404 is an HTML page.
media_type="$(curl -s -o /dev/null -w '%{content_type}' "$BASE/api/storage/download/posts/smoke-missing.png")"
case "$media_type" in
  application/json*) check "upload URLs reach the API (not nginx's static files)" ;;
  *) fail "/api/storage/download/*.png was answered by nginx ($media_type), not the API" ;;
esac

# Mail is not configured here, and registration needs the verification mail to go out:
# the request must be refused and leave no account behind (register is one transaction).
user="smoke$(date +%s)"
register="$(code -X POST "$BASE/api/auth/register" -H 'Content-Type: application/json' -H "Origin: $BASE"   -d "{\"username\":\"$user\",\"email\":\"$user@example.test\",\"password\":\"Smoke!Passw0rd\",\"acceptedTerms\":true}")"
[ "$register" = 400 ] || fail "register without mail returned $register, expected 400"
accounts="$("${COMPOSE[@]}" exec -T postgres psql -U community_user -d community_db -tAc   "select count(*) from users where username = '$user'")"
[ "$accounts" = 0 ] || fail "a refused registration left $accounts account(s)"
check "register without mail refused, no account left"

# The prod profile's cookie attributes, read from sign-out (it clears both cookies).
cookies="$(curl -s -D - -o /dev/null -X POST "$BASE/api/auth/logout" -H "Origin: $BASE" | grep -i '^set-cookie:')"
[ "$(echo "$cookies" | grep -ci 'httponly.*samesite=lax' )" = 2 ] && [ "$(echo "$cookies" | grep -ci 'secure')" = 2 ]   || fail "the auth cookies are not HttpOnly, Secure and SameSite=Lax: $cookies"
check "auth cookies HttpOnly, Secure, SameSite=Lax"

echo "Deployment smoke passed on $BASE"
