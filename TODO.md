# TODO — этапы MVP

Обновляется в конце каждой итерации. Один этап = одна feature-ветка = один merge в `main`.

## Этап 1 — Скелет проекта и инфраструктура ✅ (ветка `feature/01-scaffold`)

- [x] `package.json` (pnpm) + скрипты dev/build/start/lint/typecheck/test/test:e2e/prisma:*
- [x] TypeScript strict, ESLint strict, Prettier, husky + lint-staged
- [x] Next.js App Router: layout/page, AntD ConfigProvider, светлая/тёмная тема (localStorage)
- [x] Логотип для хедера + favicon в тематике проекта
- [x] `.env.example` (AGENTS.md §10.3)
- [x] `Dockerfile` (multi-stage, prod), `Dockerfile.dev`
- [x] `docker-compose.yml` (web + db + nginx(profile edge) + backup, healthchecks)
- [x] `docker-compose.dev.yml` (db + adminer + web hot-reload)
- [x] Nginx-конфиг (HTTP на этапе 1) + host-конфиг для 1c-dev.luxeivan.ru
- [x] `prisma/schema.prisma` — вся модель §4 + Auth.js таблицы + enum
- [x] Первая миграция `20260101000000_init`
- [x] `prisma/seed.ts` — админ, 3 категории, 3 тега, 5 областей, демо-задача
- [x] `src/server/db.ts`, `src/lib/logger.ts`, `src/lib/constants.ts`
- [x] Vitest: healthcheck + утилиты
- [x] `README.md`, `CHANGELOG.md`, `docs/ER.md`
- [x] Деплой на `werstakoff@192.168.1.65:/srv/1c-dev`
- [x] HTTPS-сертификат для `1c-dev.luxeivan.ru` + nginx
- [x] Решение владельца: whitelist-дополнения (`tsx`, `@ant-design/nextjs-registry`, `@playwright/test`) — одобрены

## Этап 2 — Аутентификация и RBAC ✅ (ветка `feature/02-auth-rbac`)

- [x] Auth.js Credentials provider (argon2id), регистрация/логин/логаут
- [x] Rate-limit на `/register`, `/login` (5 попыток/мин/IP)
- [x] Роли USER/ADMIN, middleware-гарды, редиректы
- [x] `AuditLog` для LOGIN/LOGOUT (+ CREATE при регистрации)
- [x] tRPC-каркас: контекст, `protectedProcedure`, `adminProcedure`, роутер `auth`
- [x] Тесты: хеширование, RBAC-правила, rate-limit, валидаторы, регистрация, tRPC-гарды (67 unit)
- [x] Playwright smoke (6 сценариев)
- [x] Деплой на прод и проверка https://1c-dev.luxeivan.ru

## Этап 3 — Задачи (CRUD) и публичность ✅ (ветка `feature/03-tasks`)

- [x] tRPC-роутеры task/tag/category/applicationArea
- [x] Список задач (AntD Table, серверная пагинация/сортировка/фильтры)
- [x] Создание/редактирование/soft-delete, смена `isPublic`
- [x] Публичная и авторизованная части
- [x] Категория у задачи (`Task.categoryId`, миграция `20260103000000_task_category`)
- [x] Юнит-тесты валидаторов и построителей where/orderBy, e2e-сценарии задач (7)

## Этап 4 — Элементы и ревизии ✅ (ветка `feature/04-elements`)

- [x] Element/ElementRevision сервис (нумерация MAX+1, checksum-сравнение)
- [x] Markdown-редактор с предпросмотром (react-markdown + remark-gfm + rehype-sanitize)
- [x] История ревизий, diff (построчный LCS, `src/lib/utils/diff.ts`)
- [x] Идея и доп. описание — на странице редактирования, промты — `/tasks/[slug]/prompts`
- [x] Юнит-тесты diff и валидаторов payload (104 unit), e2e-сценарии ревизий (8)

## Этап 5 — Вложения ✅ (ветка `feature/05-attachments`)

- [x] Storage-интерфейс + local-реализация (`src/server/storage/local.ts`, защита от path traversal)
- [x] Загрузка/скачивание через `/api/files/upload` и `/api/files/[...path]`, проверка magic bytes
- [x] Дедуп по checksum, лимиты размера/расширений из `Setting`/env
- [x] Страница `/tasks/[slug]/results`: загрузка, дедуп, фиксация файлов в ревизии RESULT
- [x] Юнит-тесты magic bytes и local storage (112 unit), e2e-сценарии вложений (7)

## Этап 6 — Ссылки, теги, категории, области, кастомные поля, комментарии ✅ (ветка `feature/06-directories`)

- [x] Ссылки задачи (Git/демо/доки/другое): CRUD + белый список доменов для Git
- [x] Области применения: element `APP_AREA` + создание своей pending-области
- [x] Кастомные поля: значения по типам enum, валидация на сервере (CRUD полей — этап 8)
- [x] Комментарии (Markdown): создание, просмотр, удаление своих, админ — любые
- [x] Теги/категории: выбор в задаче (админский CRUD — этап 8)
- [x] Юнит-тесты валидаторов и приведения типов (129 unit), e2e-сценарии (5)

## Этап 7 — Версии (ручные релизы) ✅ (ветка `feature/07-versions`)

- [x] Создание `TaskVersion` (черновик → публикация), снимок выбранных ревизий
- [x] Diff двух версий (построчный diff текста, файлы по составу, области применения)
- [x] Откат на версию (новые ревизии + `currentVersionId`, восстановление soft-deleted элементов)
- [x] UI `/tasks/[slug]/versions`: создание, публикация, состав, diff, откат
- [x] Юнит-тесты version-diff (137 unit), e2e-сценарии версий (5)

## Этап 8 — Админка и аудит ✅ (ветка `feature/08-admin`)

- [x] Пользователи/роли (`user.list`/`setRole`/`setActive`, защита последнего админа и себя)
- [x] Справочники: категории, теги, области применения (модерация `isApproved`), кастомные поля
- [x] Настройки загрузок (`setting.get`/`save`: расширения и лимит размера)
- [x] Audit log: пагинация, фильтры по сущности/действию/пользователю
- [x] Модерация публичности, восстановление soft-deleted задач (`task.adminList`, `task.restore`)
- [x] `Notification` (toast-история): `notification.list`/`markRead` + колокольчик в шапке
- [x] Смена собственного пароля и редактирование комментариев в UI
- [x] Админка `/admin/*` с ролевым гардом и ссылкой в меню пользователя
- [x] Юнит-тесты валидаторов админки (154 unit), e2e-сценарии админки (5)

## Этап 9 — Экспорт и поиск ✅ (ветка `feature/09-search-export`)

- [x] Поиск ILIKE по title/idea/extra_desc (+prompt) с debounce 300 мс и синхронизацией URL
- [x] Экспорт в Excel (`exceljs`) с учётом фильтров и правил видимости
- [x] Юнит-тесты поиска/экспортной схемы (160 unit), e2e-сценарии поиска и экспорта (5)

## Этап 10 — E2E, CI и прод ✅ (ветка `feature/10-e2e-ci-prod`)

- [x] Playwright: 58 сценариев, включая приёмочный `acceptance.spec.ts` (§14 п.1–2)
- [x] GitHub Actions: `quality` (lint/typecheck/unit), `e2e` (Postgres + prod-сборка), `docker`
- [x] Playwright в CI на prod-сборке (`pnpm start`), быстрее и без флейков dev-режима
- [x] HTTPS: `certbot renew --dry-run` — success, автообновление + deploy-hook nginx
- [x] Бэкапы: ежедневный дамп контейнером, ручной `scripts/backup-db.sh`, проверка `pg_restore -l`
- [x] Гостевой просмотр версий публичной задачи (read-only)
- [x] Финальные приёмочные сценарии §14 (п.1–3 и 4 — через админку, п.5 — прод-стек)

## Пост-MVP

### Этап 11 — «Идеи» ✅ (ветка `feature/11-ideas`)

- [x] Сущность `Idea` + справочник `IdeaType`, связь `Task.ideaId` (1:N, опционально)
- [x] Полиморфные `Attachment` / `Comment` / `CustomFieldValue` (`EntityKind`)
- [x] Список/карточка/создание/правка идей, поиск, фильтры, экспорт в Excel
- [x] Админка «Виды идей», область применения доп. полей
- [x] Лайки комментариев, таблицы `Like`/`View` под лайки/просмотры
- [x] Перенос существующих текстовых идей (`pnpm migrate:ideas`)

### Этап 12 — «Настройки компьютера с агентом» ✅ (ветка `feature/11-ideas`)

- [x] Сущность `AgentSetup` (ОС, модель ИИ, адрес интегратора, описание, PDF)
- [x] Вложенные списки: программные продукты, скилы, файлы настроек
- [x] Список/карточка/создание/правка, поиск, фильтр по автору
- [x] Необязательное поле «Настройки компьютера» в разработке + ссылка в карточке

### Осталось (следующие шаги)

- [x] Области применения: добавление/переименование/удаление в админке (этап 15)
- [x] Лайки и просмотры объектов (`Like`/`View`), «глаз» с журналом (этап 16)
- [x] Вставка изображений в описания и комментарии (этап 17)
- [x] Область применения в разработках: мультиселект + фильтр списка (этап 18)
- [x] Экспорт в Excel для «Настроек компьютера» (этап 19)
- [x] Статусы идей как у разработок (этап 20)
