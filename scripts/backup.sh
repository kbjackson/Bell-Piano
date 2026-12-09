#!/usr/bin/env bash
# Nightly Postgres backup. Run from the repo directory on the VPS, e.g. cron:
#   15 3 * * * cd /opt/bell-piano && ./scripts/backup.sh >> /var/log/bellpiano-backup.log 2>&1
# Optionally copies the dump to R2 if the `aws` CLI is configured (BACKUP_S3_URI).
set -euo pipefail
DIR="${BACKUP_DIR:-/var/backups/bellpiano}"
KEEP_DAYS="${BACKUP_KEEP_DAYS:-14}"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
mkdir -p "$DIR"
FILE="$DIR/bellpiano-$STAMP.sql.gz"
docker compose exec -T db pg_dump -U bellpiano -d bellpiano --no-owner | gzip -9 > "$FILE"
echo "Backup written: $FILE ($(du -h "$FILE" | cut -f1))"
if [ -n "${BACKUP_S3_URI:-}" ]; then
  aws s3 cp "$FILE" "$BACKUP_S3_URI/" ${BACKUP_S3_ENDPOINT:+--endpoint-url "$BACKUP_S3_ENDPOINT"}
fi
find "$DIR" -name 'bellpiano-*.sql.gz' -mtime +"$KEEP_DAYS" -delete
