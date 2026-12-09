#!/usr/bin/env bash
# Usage: scripts/backup.sh [output_dir]   — dumps MySQL + archives uploads/
set -euo pipefail
cd "$(dirname "$0")/.."
set -a; . ./.env; set +a
OUT="${1:-backups}"; TS=$(date +%Y%m%d_%H%M%S); mkdir -p "$OUT"
MYSQL_PWD="$DB_PASSWORD" mysqldump -h"$DB_HOST" -P"${DB_PORT:-3306}" -u"$DB_USER" \
  --single-transaction --routines --default-character-set=utf8mb4 "$DB_NAME" | gzip > "$OUT/db_$TS.sql.gz"
tar -czf "$OUT/uploads_$TS.tar.gz" -C "${UPLOAD_DIR:-uploads}" .
echo "Backup written: $OUT/db_$TS.sql.gz  $OUT/uploads_$TS.tar.gz"
