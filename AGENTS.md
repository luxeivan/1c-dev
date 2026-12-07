# AGENTS.md

Руководство для ИИ-агента, разрабатывающего проект **«Каталог 1С-разработок, созданных ИИ-агентом»**.

Этот документ — источник истины. При конфликте между промтом и этим документом — приоритет у AGENTS.md.

---

## 1. О проекте

Каталог внутренних разработок на 1С, созданных при помощи ИИ-агента. Центральная сущность — **Task** (задача). Задача объединяет версионируемые элементы: **Идею (ТЗ)**, **Промты (итерации)**, **Результаты (файлы)**, **Доп. описание**, **Области применения**, а также метаданные: **Ссылки (Git)**, **Теги**, **Категории**, **Комментарии**, **Custom Fields**.

Задачи бывают публичные (видны гостям) и приватные (только авторизованным). Публичность модерируется админом.

Есть роли, админка, публичная read-only часть, экспорт, ручное создание релизов-версий с diff и откатом.

---

## 2. Технологический стек (не менять)

- **Runtime**: Node.js 20 LTS
- **Framework**: Next.js 14+ (App Router), TypeScript strict
- **UI**: Ant Design 5, React 18, react-markdown + remark-gfm
- **Client state**: Zustand (только UI-состояние), TanStack Query (server state)
- **API**: Next.js Route Handlers + tRPC (внутренний слой)
- **Validation**: Zod
- **Auth**: Auth.js (NextAuth) — Credentials provider, argon2
- **ORM/DB**: Prisma + PostgreSQL 16
- **Testing**: Vitest (unit), Playwright (smoke e2e)
- **Lint/Format**: ESLint (strict), Prettier, husky, lint-staged
- **Infra**: Docker, docker-compose, Nginx, certbot (Let's Encrypt)
- **CI**: GitHub Actions (lint, test, build образа)

Никаких «давайте добавим» других фреймворков/ORM/UI-китов — без явного одобрения владельца.

### 2.1. Whitelist зависимостей (дополнительно к next/react)

`antd`, `@ant-design/icons`, `@tanstack/react-query`, `zustand`, `zod`, `prisma`, `@prisma/client`, `next-auth`, `argon2`, `pino`, `pino-pretty`, `dayjs`, `react-markdown`, `remark-gfm`, `rehype-sanitize`, `clsx`, `nanoid`, `fast-glob`, `mime-types`, `exceljs`, `vitest`, `@playwright/test`, `@testing-library/react`, `@testing-library/jest-dom`, `supertest`.

Всё остальное — только с явного одобрения.

---

## 3. Структура репозитория

```
.
├── AGENTS.md
├── CHANGELOG.md
├── TODO.md
├── README.md
├── .env.example
├── .eslintrc.cjs
├── .prettierrc
├── .gitignore
├── package.json
├── tsconfig.json
├── next.config.mjs
├── docker-compose.yml          # prod-стенд
├── docker-compose.dev.yml      # dev-стенд
├── Dockerfile                  # prod build (multi-stage)
├── Dockerfile.dev
├── nginx/
│   ├── default.conf
│   └── certs/                  # монтируется
├── scripts/
│   ├── backup-db.sh
│   └── merge-to-main.sh
├── prisma/
│   ├── schema.prisma
│   ├── migrations/
│   └── seed.ts
├── src/
│   ├── app/
│   │   ├── (public)/           # доступно гостям
│   │   │   ├── page.tsx
│   │   │   ├── developments/   # URL: /developments (старый /tasks — 308)
│   │   │   │   ├── page.tsx
│   │   │   │   └── [slug]/
│   │   │   │       ├── page.tsx
│   │   │   │       └── versions/page.tsx
│   │   │   ├── login/page.tsx
│   │   │   └── register/page.tsx
│   │   ├── (authed)/           # требует логина
│   │   │   ├── developments/
│   │   │   │   ├── new/page.tsx
│   │   │   │   └── [slug]/
│   │   │   │       ├── edit/page.tsx
│   │   │   │       ├── prompts/page.tsx
│   │   │   │       └── results/page.tsx
│   │   │   ├── profile/page.tsx
│   │   │   └── admin/
│   │   │       ├── users/
│   │   │       ├── roles/
│   │   │       ├── developments/
│   │   │       ├── categories/
│   │   │       ├── tags/
│   │   │       ├── application-areas/
│   │   │       ├── custom-fields/
│   │   │       ├── audit-log/
│   │   │       └── settings/
│   │   ├── api/
│   │   │   ├── auth/[...nextauth]/route.ts
│   │   │   ├── trpc/[trpc]/route.ts
│   │   │   └── files/[...path]/route.ts
│   │   ├── layout.tsx
│   │   └── globals.css
│   ├── server/
│   │   ├── db.ts               # PrismaClient singleton
│   │   ├── auth.ts             # Auth.js конфиг
│   │   ├── trpc/
│   │   │   ├── trpc.ts
│   │   │   ├── router.ts
│   │   │   └── routers/
│   │   │       ├── task.ts
│   │   │       ├── element.ts
│   │   │       ├── version.ts
│   │   │       ├── attachment.ts
│   │   │       ├── link.ts
│   │   │       ├── tag.ts
│   │   │       ├── category.ts
│   │   │       ├── applicationArea.ts
│   │   │       ├── comment.ts
│   │   │       ├── customField.ts
│   │   │       ├── user.ts
│   │   │       ├── audit.ts
│   │   │       └── setting.ts
│   │   ├── services/           # бизнес-логика
│   │   ├── middleware/         # RBAC, audit
│   │   └── storage/            # файловое хранилище (local volume)
│   ├── lib/
│   │   ├── validators/         # zod-схемы
│   │   ├── utils/
│   │   └── constants.ts
│   ├── components/
│   │   ├── ui/                 # переиспользуемые (обёртки AntD)
│   │   ├── task/
│   │   ├── element/
│   │   ├── version/
│   │   └── admin/
│   ├── stores/                 # zustand
│   ├── hooks/
│   └── types/
├── tests/
│   ├── unit/
│   └── e2e/
└── docs/
    ├── ER.md
    └── API.md
```

---

## 4. Доменная модель (Prisma)

Все изменения схемы — только через миграции. Удаление миграций запрещено.

### 4.1. Enum

```
Role         USER | ADMIN
TaskStatus   DRAFT | IN_PROGRESS | DONE | ARCHIVED
ElementKind  IDEA | PROMPT | RESULT | EXTRA_DESC | APP_AREA
LinkType     GIT | DEMO | DOC | OTHER
CustomFieldType  TEXT | NUMBER | DATE | SELECT | BOOLEAN
AuditAction  CREATE | UPDATE | DELETE | RESTORE | LOGIN | LOGOUT | PUBLISH | UNPUBLISH | VERSION_CREATE | VERSION_ROLLBACK
```

### 4.2. Сущности

- **User**: `id, email (unique), name, passwordHash, role (Role, default USER), isActive (default true), createdAt, updatedAt, deletedAt?`
- **Task**: `id, slug (unique), title, status (default DRAFT), isPublic (default false), authorId, currentVersionId?, createdAt, updatedAt, deletedAt?`
  - Soft-delete через `deletedAt`. Восстановление — админ.
- **Element** (элемент задачи): `id, taskId, kind (ElementKind), sortOrder, createdAt, updatedAt, deletedAt?`
  - Для `IDEA` — ровно один активный элемент на Task.
  - Для `PROMPT`, `RESULT`, `APP_AREA` — сколько угодно.
  - Для `EXTRA_DESC` — ровно один.
- **ElementRevision** (ревизия элемента): `id, elementId, revisionNumber (1,2,3…), payload (Json), comment?, authorId, createdAt`
  - **Единственный источник содержимого**: текст идеи/промта/описания — в `payload.text` (Markdown); для `RESULT` — `payload.attachmentIds: string[]`; для `APP_AREA` — `payload.applicationAreaId`.
  - Ревизия неизменяема после создания. Правки = новая ревизия.
- **Attachment**: `id, taskId, filename (uuid+ext на диске), originalName, mimeType, size, checksum (sha256), storagePath, uploadedById, createdAt, deletedAt?`
  - Привязка к ревизии `RESULT` — через `payload.attachmentIds`. Один файл может входить в несколько ревизий (одинаковый checksum → переиспользуем).
- **Link**: `id, taskId, url, label, type (LinkType), createdAt, updatedAt`
- **Tag**: `id, name (unique), slug (unique), createdAt`. M2M **TaskTag** (`taskId, tagId`).
- **Category**: `id, name, slug (unique), parentId?, sortOrder, createdAt`
- **ApplicationArea**: `id, name (unique), slug (unique), isApproved (default false), createdById, createdAt`
  - Пользователь создаёт «свою» — `isApproved=false`. Админ подтверждает. В селекте задачи — либо approved, либо свои pending.
- **Comment**: `id, taskId, authorId, body (Markdown), createdAt, updatedAt, deletedAt?`
- **CustomField**: `id, name, slug (unique), type, options (Json?) , isRequired, sortOrder, createdAt`
- **CustomFieldValue**: `id, customFieldId, taskId, value (Json), updatedAt`. Unique(`customFieldId, taskId`).
- **TaskVersion** (ручной релиз-снимок): `id, taskId, versionNumber (1,2,3…), label?, comment?, authorId, createdAt, isDraft (default false)`
  - Uniq(`taskId, versionNumber`).
  - **TaskVersionItem** (M2M): `taskVersionId, elementId, elementRevisionId` — какие ревизии элементов попали в релиз.
- **AuditLog**: `id, userId?, entityType, entityId, action (AuditAction), payload (Json?), ip?, createdAt`
- **Setting** (key-value): `id, key (unique), value (Json), updatedAt`
- **Notification** (для toast-истории; email — Phase 2): `id, userId, kind, payload (Json), isRead, createdAt`
- **Session / Account / VerificationToken** — стандартные Auth.js-таблицы (Prisma adapter).

### 4.2.1. Пост-MVP: идеи, настройки компьютера, полиморфные связи

```
enum EntityKind { TASK | IDEA | AGENT_SETUP }

IdeaType   { id, name, slug (unique), sortOrder, createdAt }
Idea       { id, slug (unique), title, description, pdfAttachmentId?, ideaTypeId?,
             authorId, status (TaskStatus, default DRAFT), isPublic,
             createdAt, updatedAt, deletedAt? }
Task       { ... ideaId? → Idea, agentSetupId? → AgentSetup }   # оба поля опциональны
AgentSetup { id, slug (unique), title, os, aiModel, integratorUrl, description,
             programs Json, skills Json, configFiles Json, pdfAttachmentId?,
             authorId, isPublic, createdAt, updatedAt, deletedAt? }
             # programs/skills/configFiles: [{ name, url }]
Attachment       { entityType EntityKind, entityId }   # было taskId
Comment          { entityType EntityKind, entityId }   # было taskId
CustomField      { entityType EntityKind }             # область действия поля
CustomFieldValue { customFieldId, entityType, entityId, value }  # unique(field, type, id)
Like             { userId, entityType, entityId }      # unique(user, type, id)
View             { userId, entityType, entityId, viewedAt }  # unique(user, type, id)
CommentLike      { userId, commentId }                 # unique(user, comment)
```

- Связь «Идея → Разработки» — 1:N (`Task.ideaId`), у разработки идея опциональна.
- У «Идеи» есть справочник «Вид идеи» (админка) и необязательный PDF.
- У «Идеи» те же статусы, что у разработок (`DRAFT | IN_PROGRESS | DONE | ARCHIVED`).
- Видимость идей: как у разработок — гость видит `isPublic = true`, `status != DRAFT`,
  `deletedAt IS NULL`. У «Настроек компьютера» статуса нет: `isPublic` + soft-delete.
- Доп. поля настраиваются по областям (разработки / идеи / настройки компьютера).

### 4.3. Инварианты

1. `Task.authorId` — владелец. Удалять может автор или админ. Soft-delete.
2. У Task одновременно: 1 активный `IDEA`, 1 активный `EXTRA_DESC`, ≥0 `PROMPT`, ≥0 `RESULT`, ≥0 `APP_AREA`.
3. Ревизии нумеруются 1, 2, 3… на уровне элемента. Номер = MAX+1 внутри транзакции.
4. `TaskVersion` — снимок выбранных ревизий; после создания неизменяем (кроме `label/comment` до публикации).
5. Откат версии: `Task.currentVersionId = v.id` + создание новых ревизий элементов, повторяющих ревизии из снимка (или — упрощённый вариант, см. DoD итерации 7). Решение зафиксировать в `docs/ER.md`.
6. Diff между двумя версиями: текст (Idea/Prompt/Extra_desc) — построчный unified diff; attachments — список файлов «добавлены/удалены/изменены по checksum»; links/tags/customfields — списком.

---

## 5. Бизнес-правила

### 5.1. Видимость и публичность
- **Guest** (неавторизован) видит только `isPublic = true` И `deletedAt IS NULL` И `status != DRAFT`.
- **User** видит все задачи (публичные и приватные), кроме soft-deleted.
- **Admin** — всё, включая soft-deleted, аудит, настройки.
- Публичность меняется: автор → через админку? **Нет**: автор может переключить `isPublic` у своей задачи; админ может у любой. Каждое изменение — в `AuditLog` + `Notification` автору.

### 5.2. Регистрация/аутентификация
- Открытая регистрация: email + пароль (argon2id). Email не подтверждается в MVP.
- Rate-limit на `/register`, `/login` (in-memory token bucket, 5 попыток/мин/IP).
- Восстановление пароля — Phase 2.
- 2FA — нет.

### 5.3. Версии и элементы
- **Автоматическая история**: каждое сохранение Idea/Prompt/Result/ExtraDesc/AppArea создаёт новую `ElementRevision` (если payload изменился — сравнение через checksum).
- **Ручной релиз**: `TaskVersion` — пользователь жмёт «Создать версию», видит чекбоксы по элементам и их ревизиям, отмечает нужные, добавляет `label`/`comment`, подтверждает. Снимок в `TaskVersionItem`.
- **Черновик версии** (`isDraft=true`) можно редактировать; опубликованный — нет.
- **Откат**: кнопка «Откатиться на версию N» → создаются новые ревизии на основе ревизий из снимка (не перезапись истории). `Task.currentVersionId = v.id`.
- **Нумерация**: 1, 2, 3… по порядку.

### 5.4. Права (RBAC)

| Действие | Guest | User | Admin |
|---|---|---|---|
| Просмотр public-задач | ✅ | ✅ | ✅ |
| Просмотр private-задач | ❌ | ✅ | ✅ |
| Создание задачи | ❌ | ✅ | ✅ |
| Редактирование своей задачи | ❌ | ✅ | ✅ |
| Редактирование чужой задачи | ❌ | ❌ | ✅ |
| Удаление (soft) своей задачи | ❌ | ✅ | ✅ |
| Удаление чужой | ❌ | ❌ | ✅ |
| Публикация (isPublic=true) своей | ❌ | ✅ | ✅ |
| Публикация чужой | ❌ | ❌ | ✅ |
| Управление пользователями/ролями | ❌ | ❌ | ✅ |
| Назначение админов | ❌ | ❌ | ✅ (любой админ) |
| Справочники (категории, теги, области) | ❌ | только свои pending-области | ✅ |
| Настройки системы | ❌ | ❌ | ✅ |
| Аудит | ❌ | ❌ | ✅ |

---

## 6. UI/UX правила

- Язык интерфейса: **русский**, без i18n-каркаса в MVP.
- **Терминология UI**: элементы каталога в интерфейсе называются «разработки» (не «задачи»).
  В коде, БД и API сущность остаётся `Task`/`task` — это только отображаемые подписи.
- Ant Design 5, светлая и тёмная темы (переключатель в шапке, значение в localStorage).
- Markdown-редакторы для длинных полей — textarea + вкладка предпросмотра (react-markdown + remark-gfm + rehype-sanitize).
- Список задач — AntD Table с серверной пагинацией, сортировкой, фильтрами (теги, категории, области, статус, публичность, автор).
- Поиск — поле ввода (debounce 300ms) → ILIKE по `title/idea/extra_desc`.
- Экспорт — кнопка «Экспорт в Excel» (`exceljs`), учитывает текущие фильтры.
- Уведомления в UI — AntD `notification`/`message` через хук; при мутациях инвалидировать TanStack Query-кэш.
- Модалки — AntD `Modal`; подтверждения — `Modal.confirm`.
- Адаптивность: брейкпоинты AntD (`xs, sm, md, lg, xl`); таблица → карточки на `< md`.
- Все формы — с валидацией Zod на клиенте и сервере (одна схема).

---

## 7. Соглашения по коду

### 7.1. TypeScript
- `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true`.
- Никакого `any`. Для неизвестного — `unknown` + narrowing.
- Экспорты — named (без `export default`, кроме Next.js page/layout).
- Типы — `type`, интерфейсы — только для контрактов, где планируется extension.

### 7.2. Naming
- Файлы компонентов/хуков/сторов — `kebab-case.tsx` / `kebab-case.ts`.
- React-компоненты — `PascalCase`. Хуки — `useSomething`. Сервисы — `something.service.ts`. Роутеры tRPC — `something.router.ts`.
- Переменные — `camelCase`, константы — `SCREAMING_SNAKE_CASE`.
- Prisma-модели — `PascalCase`, поля — `camelCase`, в БД через `@@map` — `snake_case`.

### 7.3. Импорты
- Порядок: (1) node builtin, (2) external, (3) `@/` alias, (4) relative. ESLint `import/order`.
- Alias `@/*` → `src/*`.

### 7.4. Логирование
- Только через `pino` (`src/lib/logger.ts`). Никаких `console.log` в коммитах. ESLint-правило `no-console` = error.
- Уровни: `debug` — dev, `info` — бизнес-события, `warn`/`error` — сбои.

### 7.5. Ошибки
- Все tRPC-процедуры возвращают типизированные ошибки через `TRPCError`.
- На клиенте — перехват в `QueryClient` `onError` → AntD `message.error`.
- Никаких «проглатываний» — либо обработал, либо пробросил.

### 7.6. Файлы и загрузки
- Storage — `src/server/storage/local.ts` с интерфейсом `Storage { put, get, delete, exists }` (в Phase 2 — S3-имплементация без изменения вызовов).
- Имя на диске: `<uuid>.<ext>`; `originalName` — в БД.
- Лимит 100 МБ/файл, 10 файлов на ревизию.
- Разрешённые расширения (настраивается в `Setting`): `zip, rar, 7z, tar, gz, tgz, pdf, png, jpg, jpeg, gif, webp, xlsx, xls, docx, doc, md, txt, cf, epf, erf, cfe`.
- MIME-проверка + проверка «magic bytes» для zip/pdf.
- Скачивание — только после проверки доступа к задаче (`/api/files/[id]`).
- ClamAV — опциональный сервис в compose (profile `full`), в MVP не обязателен для запуска.

### 7.7. Секреты
- Ничего не коммитить в `.env`. Только `.env.example` с плейсхолдерами.
- `.gitignore`: `.env`, `node_modules`, `.next`, `dist`, `backups/`, `uploads/`, `*.log`.

---

## 8. Git и отчётность

- Remote: `origin` → `https://github.com/luxeivan/1c-dev.git` (единственный).
  Пуш разрешён владельцем: `main` — после merge через скрипт; feature-ветки остаются локальными.
- Ветки: `main` (защищённая, только merge), `feature/<stage>-<short-name>`, `fix/<...>`.
- **Прямой коммит в `main` запрещён**. Merge — через `scripts/merge-to-main.sh` (утилита делает `git merge --no-ff` из feature-ветки после проверки что тесты/линт прошли).
- Conventional Commits: `feat:`, `fix:`, `chore:`, `docs:`, `test:`, `refactor:`, `perf:`.
- Один этап = 1 feature-ветка = 1 PR-эквивалент (merge в main) = 1 запись в `CHANGELOG.md`.
- `CHANGELOG.md` — формат Keep a Changelog, разделы `Added/Changed/Fixed/Removed`.
- `TODO.md` — чек-лист по этапам, обновляется в конце каждой итерации.

---

## 9. Тесты и качество

- **Unit (Vitest)**: сервисы (нумерация ревизий, checksum-дедуп, diff, RBAC-гарды, валидаторы Zod). Покрытие критичных сервисов — ≥ 70%.
- **Smoke e2e (Playwright)**: регистрация → логин → создание задачи → добавление промта → загрузка файла → создание версии → публикация → выход → проверка гостевого просмотра.
- Перед merge в `main`: `pnpm lint && pnpm typecheck && pnpm test` — зелёные. E2E — опционально на этапе 10, потом обязательно.
- Никаких `eslint-disable` без комментария-обоснования.

---

## 10. Docker / инфраструктура

### 10.1. `docker-compose.yml` (prod)
- `db` — PostgreSQL 16, volume `pgdata`, healthcheck.
- `web` — Next.js prod (multi-stage Dockerfile), `depends_on: db (service_healthy)`, entrypoint запускает `prisma migrate deploy` и `node server.js`.
- `nginx` — reverse proxy, HTTPS через certbot. Проксирует `web`. Порт 80/443.
- `certbot` — сервис обновления сертификатов.
- `backup` — cron-контейнер, `pg_dump` раз в сутки в `./backups`.
- `clamav` — profile `full`, не поднимается по умолчанию.

### 10.2. `docker-compose.dev.yml`
- `db`, `adminer` (для отладки), `web` с hot-reload (`Dockerfile.dev`).

### 10.3. Env-переменные (`.env.example`)
```
NODE_ENV=production
DATABASE_URL=postgresql://app:app@db:5432/app
NEXTAUTH_URL=https://localhost
NEXTAUTH_SECRET=change-me
UPLOAD_DIR=/data/uploads
MAX_UPLOAD_SIZE_MB=100
ALLOWED_EXTENSIONS=zip,rar,7z,pdf,png,jpg,md,txt,cf,epf,erf,cfe
GIT_DOMAIN_WHITELIST=github.com,gitlab.com,bitbucket.org
LOG_LEVEL=info
```

---

## 11. Definition of Done (для любой итерации)

- [ ] Все пункты этапа из `TODO.md` закрыты.
- [ ] `pnpm lint && pnpm typecheck && pnpm test` — зелёные.
- [ ] Миграции созданы и применены (не отредактированы вручную после).
- [ ] Обновлены `CHANGELOG.md` и `TODO.md`.
- [ ] README/docs обновлены, если менялись публичные контракты/схема.
- [ ] Ветка `feature/*` смержена в `main` через скрипт.
- [ ] Отчёт агента: список коммитов, что сделано, что не сделано, что требует решения владельца.

---

## 12. Что агенту запрещено

- Менять стек, добавлять зависимости вне whitelist без одобрения.
- Коммитить напрямую в `main`.
- Удалять/править существующие миграции.
- `git push` в любой remote, кроме `origin` (единственный разрешённый).
- Писать секреты/пароли/токены в код и коммиты.
- `console.log` в коммитах.
- `any` без обоснования в комментарии.
- Игнорировать провалившиеся тесты — «закомментировать» тест = нарушение.
- Изменять публичные API/схему БД без явного шага миграции и записи в CHANGELOG.

---

## 13. Ограничения итераций

- MVP за ~10 этапов (см. `TODO.md`).
- Один этап = один диалог/сессия с агентом. По завершении — стоп, отчёт, ждём следующего промта.
- Если появляется блокер — останавливайся и спрашивай, не додумывай бизнес-правила.

---

## 14. Приёмочные сценарии (финальные)

1. **Гость** открывает `/developments`, видит только публичные задачи, ищет по названию, открывает карточку, скачивает файл результата, видит историю ревизий и версий.
2. **Пользователь** регистрируется, создаёт задачу, заполняет идею/промты/результат, загружает архив, добавляет Git-ссылку, помечает публичной, создаёт релиз-версию с выбором элементов, откатывается на предыдущую версию.
3. **Пользователь** редактирует идею 3 раза — видит 3 ревизии с diff и авторами.
4. **Админ** заходит в `/admin`, назначает роль, добавляет категорию/тег/область, настраивает расширения файлов, смотрит audit log, восстанавливает soft-deleted задачу.
5. **Система**: `docker compose up -d` на VPS поднимает весь стек, миграции применяются, HTTPS работает, бэкап-контейнер делает дамп БД.
---

## 15. План по этапам (рабочий чек-лист агента)

Ведётся по ходу проекта. После выполнения каждого этапа — отметить здесь, в `TODO.md`
и `CHANGELOG.md`, затем деплой на сервер и стоп до команды «этап N».

### Целевая инфраструктура

| Параметр | Значение |
| --- | --- |
| Сервер | `werstakoff@192.168.1.65`, ключ `~/.ssh/bitrix_deploy` |
| Каталог | `/srv/1c-dev` |
| Compose-проект | `1c-dev` (web `127.0.0.1:3600`, db `127.0.0.1:5435`) |
| Домен | `1c-dev.luxeivan.ru` (A → 94.29.41.10) |
| Web-сервер | системный nginx (`/etc/nginx/sites-available/1c-dev.luxeivan.ru`) |
| Сертификат | Let's Encrypt, `/etc/letsencrypt/live/1c-dev.luxeivan.ru` |
| Деплой | `./scripts/deploy.sh` (tar | ssh → build → up → nginx → health) |
| Ограничения | не трогать чужие контейнеры/nginx-сайты; не занимать 80/443 |

### Этапы

- [x] **Этап 1 — Скелет и инфраструктура.** Next.js + AntD + темы, strict TS/ESLint, Prisma-схема
  и первая миграция, сид, Docker (prod/dev), nginx, healthcheck, Vitest, deploy на сервер,
  HTTPS для `1c-dev.luxeivan.ru`, favicon + логотип.
- [x] **Этап 2 — Аутентификация и RBAC.** Auth.js Credentials + argon2id, JWT-сессия,
  регистрация/логин/выход, rate-limit 5/мин/IP, роли USER/ADMIN, RBAC-правила, tRPC-гарды,
  аудит LOGIN/LOGOUT, Playwright smoke, деплой на прод.
- [x] **Этап 3 — Задачи.** tRPC task-роутер, список с серверной пагинацией/фильтрами,
  создание/редактирование/soft-delete, публичность, публичная read-only часть.
- [x] **Этап 4 — Элементы и ревизии.** Сервис ревизий (MAX+1, checksum-дедуп), Markdown-редактор
  с предпросмотром, история и diff ревизий.
- [x] **Этап 5 — Вложения.** `Storage`-интерфейс + local, загрузка/скачивание, magic bytes,
  лимиты, дедуп по checksum.
- [x] **Этап 6 — Справочники, кастомные поля, комментарии.** Ссылки, теги, категории,
  области применения, custom fields, комментарии.
- [x] **Этап 7 — Версии.** Ручные релизы, черновик/публикация, diff версий, откат.
- [x] **Этап 8 — Админка и аудит.** Пользователи/роли, справочники, настройки, audit log,
  модерация публичности, восстановление soft-deleted, уведомления.
- [x] **Этап 9 — Поиск и экспорт.** ILIKE-поиск с debounce, экспорт в Excel с учётом фильтров.
- [x] **Этап 10 — E2E, CI, прод.** Playwright smoke, GitHub Actions, автообновление сертификата,
  бэкапы, приёмочные сценарии §14.

### Пост-MVP (по `task.md` от 2026-01-10, см. `docs/SPEC-new-sections.md`)

- [x] **Этап 11 — «Идеи».** Сущность `Idea` (+ справочник «Вид идеи»), связь `Task.ideaId` (1:N,
  опционально), миграция существующих текстовых идей, список/карточка/фильтры.
- [x] **Этап 12 — «Настройки компьютера с агентом».** Сущность `AgentSetup` (ОС, модель ИИ,
  адрес интегратора, вложенные списки, PDF), список/карточка/фильтры.
- [ ] **Этап 13 — Область применения в разработках.** Мультиселект в карточке, фильтр списка,
  полный CRUD областей в админке.
- [ ] **Этап 14 — Лайки и просмотры.** Полиморфные `Like`/`View` для трёх разделов, счётчики,
  «глаз» с журналом «кто и когда».
- [ ] **Этап 15 — Комментарии и картинки.** Комментарии для «Идей» и «Настроек компьютера» с
  лайками, вставка изображений в описания и комментарии, доп. поля для новых разделов.

### Отклонения/дополнения whitelist (требуют подтверждения владельца)

| Пакет | Зачем | Статус |
| --- | --- | --- |
| `tsx` (devDep) | запуск `prisma/seed.ts` без отдельной компиляции | одобрен владельцем (этап 2) |
| `@ant-design/nextjs-registry` | SSR-инъекция стилей AntD, убирает «вспышку» нестилизованного контента | одобрен и добавлен (этап 2) |
| `@playwright/test` (devDep) | smoke e2e (AGENTS §9), установлен раньше этапа 10 | одобрен владельцем (этап 2) |
