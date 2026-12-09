#!/usr/bin/env bash
# Restore a backup made by backup.sh. DESTRUCTIVE: replaces the current database.
#   ./scripts/restore.sh /var/backups/bellpiano/bellpiano-20261209T031500Z.sql.gz
set -euo pipefail
FILE="${1:?usage: restore.sh <backup.sql.gz>}"
read -r -p "This will REPLACE the bellpiano database with $FILE. Type 'restore' to continue: " ok
[ "$ok" = "restore" ] || { echo "Aborted."; exit 1; }
docker compose stop app
docker compose exec -T db psql -U bellpiano -d postgres -c "DROP DATABASE IF EXISTS bellpiano;" -c "CREATE DATABASE bellpiano OWNER bellpiano;"
gunzip -c "$FILE" | docker compose exec -T db psql -U bellpiano -d bellpiano
docker compose start app
echo "Restore complete."
