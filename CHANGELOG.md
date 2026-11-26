# Changelog

Все заметные изменения проекта. Формат — [Keep a Changelog](https://keepachangelog.com/ru/1.1.0/),
версии — по этапам MVP.

## [0.2.0] — 2026-01-02 · Этап 2: аутентификация и RBAC

### Added

- Auth.js (`next-auth` v4) с Credentials-провайдером и **JWT-сессией** (7 дней); роль и id в токене.
- Хеширование паролей argon2id (`src/server/auth/password.ts`, memoryCost 19456, timeCost 2).
- Открытая регистрация (`auth.register`), вход/выход, страницы `/login`, `/register`, `/profile`.
- Rate-limit 5 попыток/мин на IP для входа и регистрации (in-memory token bucket, `src/lib/security/rate-limit.ts`).
- RBAC-правила §5.4 (`src/server/middleware/rbac.ts`) + гарды tRPC (`protectedProcedure`, `adminProcedure`).
- tRPC v11: роутер `auth` (`me`, `register`, `sessionInfo`), контекст с сессией/IP/логгером,
  обработчик `/api/trpc/[trpc]`, React Query-провайдер, tRPC-клиент.
- `AuditLog` для `LOGIN` / `LOGOUT` / `CREATE` (регистрация).
- Middleware-защита `/profile` и `/admin/*`.
- UI: меню пользователя в шапке (аватар, роль, профиль, выход), формы входа/регистрации с валидацией Zod.
- `@ant-design/nextjs-registry` — SSR-инъекция стилей AntD (одобрено владельцем).
- Playwright: 6 smoke-тестов (гостевой редирект, регистрация, выход, неверный/верный пароль, темы).
- Zod-схемы `registerSchema` / `loginSchema`, `docs/API.md`.
- Миграции `20260102000000_snake_case_columns`, `20260102000100_snake_case_indexes`,
  `20260102000200_snake_case_columns_rest`, `20260102000300_snake_case_indexes_rest`:
  все колонки БД приведены к `snake_case` (только `RENAME COLUMN`, данные сохранены),
  имена индексов/констрейнтов — тоже.

### Changed

- `optimizePackageImports` для `antd` отключён: ломал compound-компоненты (`Descriptions.Item`).
- `Context.session` типизирован как `Session | null` (корректная типизация next-auth).

### Notes

- Adapter Prisma **не подключён**: Credentials-провайдер работает только с JWT-сессиями.
  Таблицы `Session`/`Account`/`VerificationToken` оставлены в схеме под будущий OAuth/магические ссылки.
- Изменений логической схемы на этапе не было — только переименование колонок под §7.2
  (раньше `@map` был лишь у таблиц, через `prisma migrate diff` подтверждено отсутствие расхождений).
- `tsx`, `@playwright/test`, `@ant-design/nextjs-registry` — одобрены владельцем.

## [0.1.0] — 2026-01-01 · Этап 1: скелет проекта и инфраструктура

### Added

- `package.json` (pnpm), скрипты `dev/build/start/lint/typecheck/test/test:e2e/prisma:*`.
- TypeScript strict (`noUncheckedIndexedAccess`, `noImplicitOverride`, `noUnused*`), alias `@/* → src/*`.
- ESLint strict (`no-console`, `import/order`, `@typescript-eslint/*`) + Prettier + husky/lint-staged.
- Next.js 14 App Router: `layout.tsx`, `page.tsx` («Hello, Каталог 1С-разработок»), AntD `ConfigProvider`,
  переключатель светлой/тёмной темы (localStorage `1cdev-theme`), русская локаль AntD.
- Логотип хедера (SVG) и favicon (`src/app/icon.svg`) в тематике каталога 1С-разработок.
- `.env.example` со всеми переменными из AGENTS.md §10.3 + переменные seed и compose.
- `Dockerfile` (multi-stage, Node 20 + pnpm, entrypoint с `prisma migrate deploy`), `Dockerfile.dev`.
- `docker-compose.yml` (web + db + backup + опциональный nginx-профиль `edge`),
  `docker-compose.dev.yml` (db + adminer + web hot-reload).
- Nginx: `nginx/default.conf` (контейнерный edge, HTTP), `nginx/1c-dev.luxeivan.ru.http.conf`
  (host-nginx до сертификата), `nginx/1c-dev.luxeivan.ru.conf` (HTTPS).
- `prisma/schema.prisma`: полная доменная модель (User, Task, Element, ElementRevision, Attachment, Link,
  Tag, TaskTag, Category, ApplicationArea, Comment, CustomField, CustomFieldValue, TaskVersion,
  TaskVersionItem, AuditLog, Setting, Notification, Session, Account, VerificationToken) + все enum.
- Первая миграция `20260101000000_init`.
- `prisma/seed.ts`: админ из env, 3 категории, 3 тега, 5 областей применения, демо-задача с ревизиями.
- `src/server/db.ts` (Prisma singleton + pino-логи), `src/lib/logger.ts` (pino), `src/lib/constants.ts`
  (enum-обёртки, конфиг из env).
- `GET /api/health`, `GET /api/health/db`.
- Vitest: 30 unit-тестов (slug, checksum, файлы, конфиг, healthcheck).
- Скрипты: `deploy.sh`, `setup-server.sh`, `backup-db.sh`, `merge-to-main.sh`.
- README, `docs/ER.md`, `docs/dev-quickstart.md`, план этапов в AGENTS.md.

### Deployed

- Прод: https://1c-dev.luxeivan.ru (`/srv/1c-dev`, compose-проект `1c-dev`, web `127.0.0.1:3600`,
  БД `127.0.0.1:5435`), сертификат Let's Encrypt выпущен 26.11.2026 (до 24.02.2027).
- Миграции применены, сид выполнен: 1 админ, 3 категории, 3 тега, 5 областей, 1 демо-задача (3 ревизии).
- Проверено: `http → 301`, `https → 200`, `/api/health` и `/api/health/db` — 200,
  остальные сайты сервера (portal, contactcenter, analyzecrm, banana, constructorai, werstakoff) — 200.

### Notes

- Добавлена зависимость `tsx` (devDependency) для запуска `prisma/seed.ts` — требуется одобрение владельца.
- `@ant-design/nextjs-registry` не используется (вне whitelist): AntD-стили применяются клиентски,
  возможен краткий нестилизованный первый кадр. Кандидат на добавление в whitelist.
- `output: 'standalone'` не используется: на Windows-хосте сборка падала на symlink-EPERM,
  прод-образ копирует `node_modules` целиком.
