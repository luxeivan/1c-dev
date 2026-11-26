#!/usr/bin/env bash
# Первичная настройка сервера каталога (запускается на сервере от root):
#   ssh -i ~/.ssh/bitrix_deploy werstakoff@192.168.1.65 'sudo bash -s' < scripts/setup-server.sh
#
# Делает:
#   1) каталог /srv/1c-dev (владелец werstakoff) + backups/uploads;
#   2) .env со случайными секретами (если файла нет);
#   3) nginx-конфиг 1c-dev.luxeivan.ru (HTTP-этап) и reload;
#   4) certbot certonly --webroot (если сертификата нет);
#   5) после выпуска — HTTPS-конфиг и reload.
#
# ВАЖНО: другие сайты на сервере не затрагиваются (один server-блок на домен).
set -euo pipefail

DOMAIN="1c-dev.luxeivan.ru"
TARGET="/srv/1c-dev"
OWNER="werstakoff"
WEB_PORT="${WEB_PORT:-3600}"
SRC_DIR="${SRC_DIR:-$(cd "$(dirname "$0")/.." 2>/dev/null && pwd || echo "$TARGET")}"

if [ "$(id -u)" -ne 0 ]; then
  echo "ERROR: скрипт нужно запускать от root (sudo)." >&2
  exit 1
fi

echo "==> 1/5 каталог $TARGET"
install -d -o "$OWNER" -g "$OWNER" "$TARGET"
install -d -o "$OWNER" -g "$OWNER" "$TARGET/backups" "$TARGET/uploads"
install -d -m 755 /var/www/certbot

echo "==> 2/5 .env"
if [ ! -f "$TARGET/.env" ]; then
  DB_PASS="$(openssl rand -hex 16)"
  NEXTAUTH_SECRET="$(openssl rand -hex 32)"
  ADMIN_PASS="${SEED_ADMIN_PASSWORD:-$(openssl rand -base64 12 | tr -d '/+=')}"

  cat > "$TARGET/.env" <<ENVFILE
NODE_ENV=production
DATABASE_URL=postgresql://app:${DB_PASS}@db:5432/app
NEXTAUTH_URL=https://${DOMAIN}
NEXTAUTH_SECRET=${NEXTAUTH_SECRET}
UPLOAD_DIR=/data/uploads
MAX_UPLOAD_SIZE_MB=100
ALLOWED_EXTENSIONS=zip,rar,7z,tar,gz,tgz,pdf,png,jpg,jpeg,gif,webp,xlsx,xls,docx,doc,md,txt,cf,epf,erf,cfe
GIT_DOMAIN_WHITELIST=github.com,gitlab.com,bitbucket.org
LOG_LEVEL=info
WEB_PORT=${WEB_PORT}
DB_PORT=5435
POSTGRES_DB=app
POSTGRES_USER=app
POSTGRES_PASSWORD=${DB_PASS}
SEED_ADMIN_EMAIL=${SEED_ADMIN_EMAIL:-admin@luxeivan.ru}
SEED_ADMIN_PASSWORD=${ADMIN_PASS}
SEED_ADMIN_NAME=${SEED_ADMIN_NAME:-Администратор}
RUN_SEED_ON_START=1
TZ=Europe/Moscow
ENVFILE

  chown "$OWNER:$OWNER" "$TARGET/.env"
  chmod 600 "$TARGET/.env"
  echo "    создан $TARGET/.env (пароль админа: $ADMIN_PASS)"
else
  echo "    $TARGET/.env уже существует — не трогаем"
fi

echo "==> 3/5 nginx (HTTP-этап)"
if [ -f "$SRC_DIR/nginx/1c-dev.luxeivan.ru.http.conf" ]; then
  install -m 644 "$SRC_DIR/nginx/1c-dev.luxeivan.ru.http.conf" "/etc/nginx/sites-available/${DOMAIN}"
  ln -sf "/etc/nginx/sites-available/${DOMAIN}" "/etc/nginx/sites-enabled/${DOMAIN}"
  nginx -t
  systemctl reload nginx
else
  echo "    конфиг $SRC_DIR/nginx/1c-dev.luxeivan.ru.http.conf не найден — пропускаем"
fi

echo "==> 4/5 сертификат"
if [ -d "/etc/letsencrypt/live/${DOMAIN}" ]; then
  echo "    сертификат уже есть"
else
  certbot certonly --webroot -w /var/www/certbot -d "$DOMAIN" --non-interactive --agree-tos \
    --register-unsafely-without-email || {
      echo "WARN: certbot не смог выпустить сертификат. HTTP-конфиг оставлен." >&2
      exit 0
    }
fi

echo "==> 5/5 nginx (HTTPS)"
if [ -d "/etc/letsencrypt/live/${DOMAIN}" ] && [ -f "$SRC_DIR/nginx/1c-dev.luxeivan.ru.conf" ]; then
  install -m 644 "$SRC_DIR/nginx/1c-dev.luxeivan.ru.conf" "/etc/nginx/sites-available/${DOMAIN}"
  nginx -t && systemctl reload nginx
fi

echo "Готово: https://${DOMAIN}"
