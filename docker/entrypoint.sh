#!/bin/sh
# Entrypoint прод-контейнера: применяет миграции, при необходимости сидит данные, стартует сервер.
set -e

echo "==> prisma migrate deploy"
pnpm exec prisma migrate deploy

if [ "${RUN_SEED_ON_START:-0}" = "1" ]; then
  echo "==> prisma seed"
  pnpm prisma:seed
fi

echo "==> запуск приложения: $*"
exec "$@"
