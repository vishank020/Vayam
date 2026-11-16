#!/usr/bin/env bash
# Restore a scripts/db-backup.sh dump into the docker-compose.prod.yml stack (H-03).
# THIS REPLACES THE CURRENT DATABASE. Runbook: docs/DEPLOYMENT.md.
#
#   scripts/db-restore.sh /opt/backups/postgres/community_db-20261116T030000Z.sql.gz
#   CONFIRM=yes scripts/db-restore.sh <file>     # no prompt (drills, automation)
#
# A dump kept only in MinIO: download it first, for example
#   docker compose -f docker-compose.prod.yml run --rm --no-deps -T mc cat local/community-backups/<name> > <name>
set -euo pipefail
cd "$(dirname "$0")/.."

FILE="${1:?usage: scripts/db-restore.sh <community_db-*.sql.gz>}"
COMPOSE=(docker compose -f "${COMPOSE_FILE:-docker-compose.prod.yml}")

gzip -t "$FILE"
if [ "${CONFIRM:-}" != "yes" ]; then
  read -r -p "Replace community_db with $FILE? Type 'yes': " answer
  [ "$answer" = "yes" ] || { echo "Aborted."; exit 1; }
fi

# No writes while the dump replays; the API comes back once the data is in place.
"${COMPOSE[@]}" stop backend
gunzip -c "$FILE" | "${COMPOSE[@]}" exec -T postgres \
  psql -U community_user -d community_db -v ON_ERROR_STOP=1 --single-transaction --quiet >/dev/null
"${COMPOSE[@]}" start backend

echo "Restored $FILE; backend restarted (Flyway validates the schema on start)."
