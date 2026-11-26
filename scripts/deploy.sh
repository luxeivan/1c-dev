#!/usr/bin/env bash
# Деплой каталога на сервер 192.168.1.65 → /srv/1c-dev → https://1c-dev.luxeivan.ru
#
#   ./scripts/deploy.sh            # полный цикл (reset артефактов + build + up + nginx)
#   SKIP_BUILD=1 ./scripts/deploy.sh
#
# Переменные: DEPLOY_SERVER, DEPLOY_SSH_KEY, DEPLOY_PATH, WEB_PORT.
#
# ВАЖНО: на сервере крутится много других проектов. Скрипт:
#   * публикует web только на 127.0.0.1:3600;
#   * трогает только nginx-сайт 1c-dev.luxeivan.ru;
#   * не останавливает чужие контейнеры (compose-проект называется 1c-dev).
set -euo pipefail

SERVER="${DEPLOY_SERVER:-werstakoff@192.168.1.65}"
KEY="${DEPLOY_SSH_KEY:-$HOME/.ssh/bitrix_deploy}"
TARGET="${DEPLOY_PATH:-/srv/1c-dev}"
DOMAIN="${DEPLOY_DOMAIN:-1c-dev.luxeivan.ru}"
SSH_OPTS=(-i "$KEY" -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null -o LogLevel=ERROR)

echo "==> 1/6 подготовка каталога $TARGET"
ssh "${SSH_OPTS[@]}" "$SERVER" \
  "sudo -n mkdir -p '$TARGET/backups' '$TARGET/uploads' && sudo -n chown -R werstakoff:werstakoff '$TARGET'"

echo "==> 2/6 передача исходников"
tar \
  --exclude=.git \
  --exclude=node_modules \
  --exclude=.next \
  --exclude=coverage \
  --exclude=playwright-report \
  --exclude=test-results \
  --exclude=backups \
  --exclude=uploads \
  --exclude=.env \
  --exclude='*.log' \
  -czf - . | ssh "${SSH_OPTS[@]}" "$SERVER" "set -e
    rm -rf '$TARGET/src' '$TARGET/prisma' '$TARGET/nginx' '$TARGET/scripts' '$TARGET/docker'
    mkdir -p '$TARGET'
    tar -xzf - -C '$TARGET'"

echo "==> 3/6 .env и сертификат (первичная настройка, если .env нет)"
ssh "${SSH_OPTS[@]}" "$SERVER" "set -e; cd '$TARGET'
  if [ ! -f .env ]; then
    sudo -n SRC_DIR='$TARGET' bash scripts/setup-server.sh
  fi"

echo "==> 4/6 сборка и запуск контейнеров"
ssh "${SSH_OPTS[@]}" "$SERVER" "set -e; cd '$TARGET'
  docker compose --env-file .env -f docker-compose.yml up -d --build"

echo "==> 5/6 ожидание healthcheck"
ssh "${SSH_OPTS[@]}" "$SERVER" "set -e; cd '$TARGET'
  for i in \$(seq 1 60); do
    if curl -fsS http://127.0.0.1:3600/api/health >/dev/null 2>&1; then echo 'web отвечает'; exit 0; fi
    sleep 3
  done
  echo 'web не поднялся, последние логи:'; docker compose logs --tail=60 web; exit 1"

echo "==> 6/6 nginx + сертификат для $DOMAIN"
ssh "${SSH_OPTS[@]}" "$SERVER" "set -e; cd '$TARGET'
  if ! sudo -n test -d /etc/letsencrypt/live/'$DOMAIN'; then
    sudo -n SRC_DIR='$TARGET' bash scripts/setup-server.sh
  fi
  # /etc/letsencrypt закрыт для не-root — проверяем только через sudo.
  if sudo -n test -d /etc/letsencrypt/live/'$DOMAIN'; then
    sudo -n install -m 644 nginx/'$DOMAIN'.conf /etc/nginx/sites-available/'$DOMAIN'
  else
    sudo -n install -m 644 nginx/'$DOMAIN'.http.conf /etc/nginx/sites-available/'$DOMAIN'
  fi
  sudo -n ln -sf /etc/nginx/sites-available/'$DOMAIN' /etc/nginx/sites-enabled/'$DOMAIN'
  sudo -n nginx -t && sudo -n systemctl reload nginx
  docker compose --env-file .env -f docker-compose.yml ps"

echo
echo "==> Проверки"
ssh "${SSH_OPTS[@]}" "$SERVER" "set +e
  curl -fsS http://127.0.0.1:3600/api/health; echo
  curl -fsS http://127.0.0.1:3600/api/health/db; echo
  curl -fsS -o /dev/null -w 'http  -> %{http_code}\n' http://$DOMAIN/
  curl -fsS -o /dev/null -w 'https -> %{http_code}\n' https://$DOMAIN/"
echo "Готово: https://$DOMAIN"
