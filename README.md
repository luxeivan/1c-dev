# Каталог 1С-разработок, созданных ИИ-агентом

Внутренний каталог задач: идея (ТЗ), промты, результаты, версии с diff и откатом,
теги, категории, области применения, публичная read-only часть и админка.

**Стек:** Next.js 14 (App Router) · TypeScript strict · Ant Design 5 · Prisma + PostgreSQL 16 · Auth.js · Zustand + TanStack Query · Vitest · Docker.

Текущий статус: **этап 2 — аутентификация и RBAC** (см. `TODO.md`).

| Стенд | Адрес | Каталог на сервере |
| --- | --- | --- |
| Remote | `https://github.com/luxeivan/1c-dev.git` (`origin`, ветка `main`) | |
| Prod | https://1c-dev.luxeivan.ru | `/srv/1c-dev` на `werstakoff@192.168.1.65` |
| Dev (локально) | http://localhost:3000 | — |

---

## Быстрый старт (локально, Docker)

```bash
cp .env.example .env          # при необходимости поправьте порты/пароли
docker compose -f docker-compose.dev.yml up --build
```

- http://localhost:3000 — приложение (hot-reload)
- http://localhost:8085 — adminer (сервер `db`, пользователь/пароль из `.env`)
- Postgres доступен на `127.0.0.1:5435`

При первом старте автоматически выполняются `prisma migrate deploy` и сид
(админ, 3 категории, 3 тега, 5 областей применения, демо-задача).

Логин админа — `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` из `.env`
(по умолчанию `admin@example.com` / `change-me-too`).

На проде эти значения сгенерированы при первичной настройке и лежат в `/srv/1c-dev/.env`:

```bash
ssh -i ~/.ssh/bitrix_deploy werstakoff@192.168.1.65 'grep SEED_ADMIN /srv/1c-dev/.env'
```

## Быстрый старт (без Docker)

```bash
pnpm install
cp .env.example .env
# DATABASE_URL должен указывать на доступный Postgres
pnpm prisma:migrate
pnpm prisma:seed
pnpm dev
```

## Скрипты

| Команда | Что делает |
| --- | --- |
| `pnpm dev` | Dev-сервер Next.js |
| `pnpm build` / `pnpm start` | Prod-сборка и запуск |
| `pnpm lint` | ESLint (strict, `no-console`, `import/order`) |
| `pnpm typecheck` | `tsc --noEmit` |
| `pnpm test` | Vitest (unit) |
| `pnpm test:e2e` | Playwright: smoke + приёмочный сценарий §14 |
| `pnpm prisma:migrate` | `prisma migrate deploy` + `generate` |
| `pnpm prisma:seed` | Сид данных |

## Аутентификация

- Открытая регистрация по email + пароль, пароль хешируется **argon2id**.
- Сессия — JWT (7 дней), роль хранится в токене (`USER` / `ADMIN`).
- Rate-limit: 5 попыток/мин на IP для входа и регистрации (in-memory token bucket).
- `LOGIN` / `LOGOUT` / `CREATE` пишутся в `AuditLog`.
- Защищённые разделы (`/profile`, `/admin/*`) прикрыты middleware + серверной проверкой сессии.
- Все проверки доступа — в `src/server/middleware/rbac.ts` (чистые функции, покрыты тестами).

Админ создаётся сидом (`SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`); дальше роли назначаются
в админке `/admin/users` (защита от снятия последнего админа и от самоблокировки).

## E2E

```bash
pnpm exec playwright install chromium   # один раз
docker compose -f docker-compose.dev.yml up -d db
pnpm prisma:migrate && pnpm prisma:seed

E2E_PORT=3012 pnpm test:e2e             # dev-сервер на 3012 (3000 обычно занят чужими сайтами)
```

Наборы: `auth`, `tasks`, `elements`, `attachments`, `extras`, `versions`, `admin`,
`search-export` и финальный `acceptance` (полный сценарий AGENTS §14: регистрация → задача →
идея → промт → файл → версия → публикация → выход → гостевой просмотр и скачивание).

Prod-режим (как в CI, работает быстрее за счёт отсутствия hydration-флейков dev-сервера):

```bash
pnpm build
CI=true E2E_PORT=3012 pnpm test:e2e     # Playwright сам поднимет `pnpm start`
```

Свой адрес приложения — `E2E_BASE_URL=http://host:port E2E_NO_SERVER=1 pnpm test:e2e`.

## CI (GitHub Actions)

`.github/workflows/ci.yml`, три джоба:

1. **quality** — `pnpm lint`, `pnpm typecheck`, `pnpm test` (unit) на Node 20.
2. **e2e** — Postgres 16 как service, `prisma migrate deploy` + seed, `pnpm build`,
   Playwright в prod-режиме; при падении артефакт `test-results/`.
3. **docker** — `docker build` prod-образа (проверка, что Dockerfile жив).

Remote не настроен (AGENTS §8), workflow готов к подключению репозитория.

## Резервные копии

```bash
./scripts/backup-db.sh                    # локально → ./backups/db-<stamp>.dump
./scripts/backup-db.sh --remote           # на сервере → /srv/1c-dev/backups/
```

Формат — `pg_dump -F c` (custom, gzip). На проде дамп делает контейнер `backup`
(раз в сутки, каталог `/srv/1c-dev/backups`).

Восстановление:

```bash
# на сервере
docker compose exec -T db pg_restore -U app -d app --clean --if-exists < backups/db-<stamp>.dump
```

Проверка целостности дампа: `docker compose exec -T db pg_restore -l <dump>` (список объектов).

## Сертификат HTTPS

Let's Encrypt для `1c-dev.luxeivan.ru` (ECDSA, автопродление через `/etc/cron.d/certbot`,
deploy-hook `reload-nginx.sh`). Проверка:

```bash
sudo certbot renew --dry-run | grep 1c-dev      # «Simulating renewal … (success)»
sudo certbot certificates | grep -A3 1c-dev     # Expiry Date
```

## Healthcheck

```
GET /api/health      -> { status: "ok", service, version, uptimeSeconds, timestamp }
GET /api/health/db   -> проверка соединения с Postgres (200/503)
```

## Деплой на сервер

```bash
./scripts/deploy.sh
```

Скрипт пакует репозиторий (без `.git`, `node_modules`, `.next`, `.env`) через `tar | ssh`
в `/srv/1c-dev`, собирает образ, поднимает `docker compose` (проект `1c-dev`),
проверяет `http://127.0.0.1:3600/api/health`, синхронизирует nginx-сайт
`1c-dev.luxeivan.ru` и при необходимости выпускает сертификат Let's Encrypt.

Первый запуск (однократно, на сервере от root):

```bash
ssh -i ~/.ssh/bitrix_deploy werstakoff@192.168.1.65 'sudo SRC_DIR=/srv/1c-dev bash -s' \
  < scripts/setup-server.sh
```

### Что занимает сервер

| Ресурс | Значение |
| --- | --- |
| Каталог | `/srv/1c-dev` |
| Compose-проект | `1c-dev` (контейнеры `1c-dev-web-1`, `1c-dev-db-1`, `1c-dev-backup-1`) |
| Порт web | `127.0.0.1:3600` |
| Порт Postgres | `127.0.0.1:5435` |
| nginx | `/etc/nginx/sites-available/1c-dev.luxeivan.ru` (только этот домен) |
| Сертификат | `/etc/letsencrypt/live/1c-dev.luxeivan.ru` |

> На сервере работают другие проекты. Контейнерный nginx из `docker-compose.yml`
> вынесен в профиль `edge` и на общем сервере не запускается — используется системный nginx.

## Структура

```
prisma/            schema.prisma, migrations/, seed.ts
src/app/           App Router: layout, страницы, /api/health
src/components/    UI (theme-provider, header, logo)
src/lib/           constants, logger, utils (slug, checksum, files)
src/server/        db.ts (Prisma singleton)
nginx/             конфиги: контейнерный edge + host-сайт 1c-dev.luxeivan.ru
scripts/           deploy.sh, setup-server.sh, backup-db.sh, merge-to-main.sh
tests/unit/        Vitest
docker/            entrypoint.sh прод-образа
docs/              ER.md, dev-quickstart.md
```

## Соглашения

Работа — в ветках `feature/*`, merge в `main` только через `./scripts/merge-to-main.sh`
(перед merge прогоняются lint, typecheck, test). Полные правила — в `AGENTS.md`.
