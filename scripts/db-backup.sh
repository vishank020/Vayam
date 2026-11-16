#!/usr/bin/env bash
# PostgreSQL backup for the docker-compose.prod.yml stack (H-03). Runbook: docs/DEPLOYMENT.md.
# Run from cron on the host, for example daily at 03:00:
#   0 3 * * * /opt/vayam/scripts/db-backup.sh >> /var/log/vayam-backup.log 2>&1
#
# Writes a gzipped, self-cleaning SQL dump to $BACKUP_DIR, checks it, copies it into the
# MinIO bucket $BACKUP_BUCKET and prunes both copies after $RETENTION_DAYS days.
# MinIO runs on the same host: that copy survives a dropped database volume, not a lost
# machine. Copy $BACKUP_DIR off the host as well.
set -euo pipefail
cd "$(dirname "$0")/.."

COMPOSE=(docker compose -f "${COMPOSE_FILE:-docker-compose.prod.yml}")
BACKUP_DIR="${BACKUP_DIR:-/opt/backups/postgres}"
RETENTION_DAYS="${RETENTION_DAYS:-30}"
BUCKET="${BACKUP_BUCKET:-community-backups}"
NAME="community_db-$(date -u +%Y%m%dT%H%M%SZ).sql.gz"

mkdir -p "$BACKUP_DIR"
PARTIAL="$BACKUP_DIR/.$NAME.partial"
trap 'rm -f "$PARTIAL"' EXIT

# --clean --if-exists: the dump drops each object before creating it, so it restores over
# an existing schema. --no-owner: it does not depend on the role names of this host.
"${COMPOSE[@]}" exec -T postgres pg_dump -U community_user -d community_db --clean --if-exists --no-owner \
  | gzip > "$PARTIAL"
gzip -t "$PARTIAL"
mv "$PARTIAL" "$BACKUP_DIR/$NAME"

# The old script copied a path that only existed on the host from inside the MinIO
# container, so the copy never happened (H-03). Stream the file in instead.
"${COMPOSE[@]}" exec -T minio sh -c '
  mc alias set local http://localhost:9000 "$MINIO_ROOT_USER" "$MINIO_ROOT_PASSWORD" >/dev/null &&
  mc mb --ignore-existing "local/$1" >/dev/null &&
  mc pipe "local/$1/$2" >/dev/null' sh "$BUCKET" "$NAME" < "$BACKUP_DIR/$NAME"

find "$BACKUP_DIR" -name 'community_db-*.sql.gz' -mtime +"$RETENTION_DAYS" -delete
"${COMPOSE[@]}" exec -T minio mc rm --recursive --force --older-than "${RETENTION_DAYS}d" "local/$BUCKET/" >/dev/null || true

echo "Backup complete: $BACKUP_DIR/$NAME ($(du -h "$BACKUP_DIR/$NAME" | cut -f1)), copied to minio $BUCKET/$NAME"
