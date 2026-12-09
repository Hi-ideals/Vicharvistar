#!/usr/bin/env bash
# Usage: scripts/restore.sh db_dump.sql.gz [uploads_archive.tar.gz]
set -euo pipefail
[ $# -ge 1 ] || { echo "usage: $0 db_dump.sql.gz [uploads.tar.gz]"; exit 1; }
cd "$(dirname "$0")/.."
set -a; . ./.env; set +a
read -r -p "This OVERWRITES database '$DB_NAME'. Type yes to continue: " a; [ "$a" = yes ] || exit 1
gunzip -c "$1" | MYSQL_PWD="$DB_PASSWORD" mysql -h"$DB_HOST" -P"${DB_PORT:-3306}" -u"$DB_USER" --default-character-set=utf8mb4 "$DB_NAME"
if [ -n "${2:-}" ]; then mkdir -p "${UPLOAD_DIR:-uploads}"; tar -xzf "$2" -C "${UPLOAD_DIR:-uploads}"; fi
echo "Restore complete."
