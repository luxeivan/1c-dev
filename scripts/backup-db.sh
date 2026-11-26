#!/usr/bin/env bash
# Дамп БД каталога. Использование:
#   ./scripts/backup-db.sh                       # локально (docker compose)
#   ./scripts/backup-db.sh --remote [host] [dir]  # на сервере через ssh
set -euo pipefail

SERVICE="db"
DB_USER="${POSTGRES_USER:-app}"
DB_NAME="${POSTGRES_DB:-app}"
BACKUP_DIR="${BACKUP_DIR:-$(pwd)/backups}"
STAMP="$(date +%Y%m%d-%H%M%S)"

mkdir -p "$BACKUP_DIR"

if [ "${1:-}" = "--remote" ]; then
  HOST="${2:-werstakoff@192.168.1.65}"
  TARGET="${3:-/srv/1c-dev}"
  KEY="${DEPLOY_SSH_KEY:-$HOME/.ssh/bitrix_deploy}"

  ssh -i "$KEY" -o BatchMode=yes "$HOST" \
    "cd '$TARGET' && mkdir -p backups && docker compose exec -T $SERVICE pg_dump -U '$DB_USER' -d '$DB_NAME' -F c > backups/db-$STAMP.dump && ls -lh backups | tail -5"
  echo "Дамп сохранён на $HOST:$TARGET/backups/db-$STAMP.dump"
  exit 0
fi

docker compose exec -T "$SERVICE" pg_dump -U "$DB_USER" -d "$DB_NAME" -F c > "$BACKUP_DIR/db-$STAMP.dump"
echo "Дамп сохранён: $BACKUP_DIR/db-$STAMP.dump"
