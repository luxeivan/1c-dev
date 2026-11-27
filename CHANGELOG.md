# Changelog

Все заметные изменения проекта. Формат — [Keep a Changelog](https://keepachangelog.com/ru/1.1.0/),
версии — по этапам MVP.

## [1.3.1] — 2026-01-10 · Порядок пунктов меню

### Changed

- В шапке пункты меню поменяны местами: «Настройки компьютера» → «Идеи» → «Разработки».

## [1.3.0] — 2026-01-10 · Идеи, настройки компьютера, полиморфные связи

### Added

- Раздел **«Идеи»** (`/ideas`): список с поиском по названию/описанию, фильтрами по виду и
  автору, экспорт в Excel (`/api/ideas/export`), карточка с описанием (Markdown), PDF,
  комментариями, доп. полями и связанными разработками; создание/правка/soft-delete.
- Справочник **«Вид идеи»** (`/admin/idea-types`, CRUD) и поле «Вид идеи» у идеи.
- Раздел **«Настройки компьютера с агентом»** (`/agent-setups`): наименование, ОС, модель ИИ,
  адрес интегратора, описание (Markdown), PDF и вложенные списки «Программные продукты»,
  «Скилы», «Файлы настроек» (наименование + ссылка); список/карточка/создание/правка.
- В разработке — необязательные поля **«Идея»** и **«Настройки компьютера»** (ссылки на
  соответствующие записи), отображаются в карточке.
- Общая модель вложений/комментариев/доп. полей: `EntityKind` (`TASK | IDEA | AGENT_SETUP`),
  `Attachment`/`Comment`/`CustomFieldValue` переведены на `entityType + entityId`.
- Лайки комментариев (`CommentLike`) и таблицы под лайки/просмотры объектов (`Like`, `View`).
- Админка доп. полей: выбор области применения поля (разработки / идеи / настройки компьютера).
- Скрипт `pnpm migrate:ideas` — переносит текстовые идеи из элементов `IDEA` в сущность `Idea`
  (идемпотентно).

### Changed

- `CustomField` получил `entityType`; `Attachment`, `Comment`, `CustomFieldValue` — `entityType`
  (`task_id` переименован в `entity_id` без потери данных).
- Загрузка файлов: `POST /api/files/upload` принимает `entityType` + `entitySlug`
  (устаревшее `taskSlug` продолжает работать).
- `comment.*` и `customField.values/setValues` работают с `{ entityType, entitySlug }`.

### Fixed

- Compound-компоненты AntD (`Typography.Text`, `Descriptions.Item`) больше не используются в
  серверных компонентах — устранён RSC-падёж карточек идей и настроек.

## [1.2.0] — 2026-01-09 · Адреса разделов: /developments

### Changed

- Публичные адреса каталога: `/tasks` → **`/developments`** (карточка, промты, результаты,
  версии, создание, редактирование). Админ-раздел — `/admin/developments`.
- Экспорт: `GET /api/tasks/export` → **`GET /api/developments/export`**.
- Внутренние ссылки, редиректы после логина (`callbackUrl`), меню, навигация админки, e2e-тесты
  и документация (`AGENTS.md` §3/§14, `docs/API.md`) переведены на новые адреса.
- Главная страница вместо заглушки «Этап 1» — реальный вход в каталог: описание и кнопки
  «Открыть каталог» + «Войти»/«Мой профиль».

### Added

- Постоянные (308) редиректы со старых адресов — существующие ссылки и закладки продолжают
  работать: `/tasks`, `/tasks/*`, `/admin/tasks`, `/api/tasks/export`.

### Notes

- В коде и API сущность по-прежнему `Task`/`task` (роутеры, Prisma-модели, поля БД) —
  переименованы только URL. Миграций нет.

## [1.1.0] — 2026-01-08 · Терминология «разработки» и фильтр по автору

### Changed

- **Терминология UI**: пользовательские тексты теперь называют элементы каталога
  «разработками» (меню, заголовки, кнопки, тосты, тексты ошибок, лист Excel, админка).
  Доменная модель и код остаются `Task`/`task`; БД, API и миграции не менялись.
- Фильтры списка: добавлен выбор **автора**.

### Added

- `task.authors` — авторы видимых разработок (`{ id, name, tasksCount }[]`), с учётом правил
  видимости §5.1 (гость видит только авторов публичных разработок).
- Селект «Автор» (`#author-filter`) в панели фильтров: поиск по имени, синхронизация с
  URL-параметром `authorId`, учитывается в «Сбросить» и в экспорте Excel.
- e2e: сценарий «фильтр по автору показывает только его разработки».

### Fixed

- `createTask` в e2e больше не создаёт дубликаты: при неудачной попытке страница
  перезагружается вместо повторного клика по кнопке создания.
- Регистрация в e2e вынесена в общий helper `register()` с ретраем (флейк гидратации формы).

## [1.0.1] — 2026-01-07 · Навигация в шапке

### Fixed

- Шапка показывала единственный пункт «Задачи»: теперь «Главная», «Задачи», а для
  авторизованных — «Профиль», для админов — «Админка». Активный пункт подсвечивается
  (`aria-current="page"`, класс `.app-nav__link--active`).
- Проверка навигации добавлена в e2e `admin.spec.ts` (гость видит 2 пункта, админ — 4).

## [1.0.0] — 2026-01-06 · Этап 10: финальный e2e, CI и прод

### Added

- **Приёмочный e2e** `tests/e2e/acceptance.spec.ts` (10 шагов, AGENTS §14 п.1–2): регистрация →
  задача → идея → промт → файл результата (с фиксацией ревизии) → версия v1 с публикацией →
  публикация задачи → выход → гостевой поиск, карточка, скачивание файла, запрет приватных
  задач и `/admin`.
- **GitHub Actions** `.github/workflows/ci.yml`: джобы `quality` (lint, typecheck, unit),
  `e2e` (Postgres 16 service, миграции + сид, prod-сборка, Playwright, артефакт при падении)
  и `docker` (сборка prod-образа).
- Playwright в CI запускает **prod-сборку** (`pnpm start`) вместо `next dev` — набор из 58
  сценариев проходит за ~2 минуты без hydration-флейков.
- README: разделы про E2E (dev/prod, `E2E_PORT=3012`), CI, резервные копии и восстановление,
  проверку автопродления сертификата.

### Changed

- **Публичный просмотр версий**: страница `/tasks/[slug]/versions` перенесена в `(public)` —
  гость читает список версий, состав и diff публичной задачи; создание/публикация/откат
  остаются только автору и админу (предупреждение «Режим просмотра»).
- В карточке задачи вместо устаревшей подсказки про этапы 7–8 — кнопка «История версий»
  (гостю) / «Версии» (автору и админу).
- e2e `tasks.spec.ts`: демо-задача ищется через `?search=Демо`, а не по первой странице списка
  (на большом объёме тестовых задач она уезжала на вторую страницу).

### Verified

- Бэкапы: `scripts/backup-db.sh --remote` → 55 КБ custom-дамп, 152 объекта в TOC
  (`pg_restore -l`), ежедневный контейнер `backup`.
- Сертификат: `certbot renew --dry-run` для `1c-dev.luxeivan.ru` — success, срок 89 дней,
  автообновление через `/etc/cron.d/certbot` + deploy-hook `reload-nginx.sh`.

## [0.9.0] — 2026-01-05 · Этап 9: поиск и экспорт в Excel

### Added

- **Поиск** (`search` в `taskListSchema`/`parseTaskListParams`): ILIKE по названию задачи и по
  тексту активных элементов `IDEA`/`EXTRA_DESC`/`PROMPT` (`JSON payload->>'text'`), с учётом
  правил видимости §5.1. Пустой или пробельный запрос игнорируется.
- **Debounce 300 мс** в поле поиска списка задач (`#task-search`), состояние синхронизировано
  с query-параметром `search`, кнопка «Сбросить» очищает и поиск.
- **Экспорт в Excel** (`exceljs`, из whitelist §2.1): `GET /api/tasks/export?<те же фильтры>`
  отдаёт `.xlsx` c колонками «Название, Статус, Публичная, Автор, Категория, Теги, Идея (ТЗ),
  Доп. описание, Элементов, Создана, Обновлена, Ссылка», закреплённой шапкой и автофильтром.
  Видимость и фильтры совпадают со списком, лимит выгрузки — 5000 строк.
- `listTasksForExport` в `task.service.ts` (единый `buildTaskWhere`), `taskExportSchema`
  (фильтры без пагинации), кнопка «Экспорт в Excel» в панели фильтров.
- Юнит-тесты поиска и схемы экспорта (160 unit всего), e2e `tests/e2e/search-export.spec.ts`
  (5 сценариев: поиск по названию, пустая выдача, xlsx-скачивание с проверкой сигнатуры `PK`,
  гостевой поиск по публичным задачам).

### Changed

- Зависимость `exceljs` добавлена в `dependencies` (входит в whitelist AGENTS §2.1).

## [0.8.0] — 2026-01-04 · Этап 8: админка, справочники и аудит

### Added

- **Пользователи и роли** (`user.service.ts` + `user` роутер, только `adminProcedure`): список
  с пагинацией, поиском и фильтром состояния, смена роли и блокировка. Защита от
  саморазжалования и от снятия последнего администратора, от блокировки самого себя; каждое
  изменение пишется в `AuditLog`.
- **Смена собственного пароля**: `auth.changePassword` (проверка текущего пароля, argon2id,
  валидатор `passwordChangeSchema`), форма в `/profile`.
- **Справочники**: `category.service.ts` и `tag.service.ts` (список с количеством задач,
  создание/правка/удаление, автогенерация уникального slug, каскадное снятие тегов с задач).
- **Области применения**: `applicationArea.adminList` и `applicationArea.review` — модерация
  `isApproved` (pending → approved) с аудитом.
- **Кастомные поля**: `customField.save` / `customField.remove` — тип, обязательность, порядок,
  варианты `SELECT` (проверка «варианты только для SELECT»).
- **Настройки загрузок** (`setting.service.ts`): `setting.get` / `setting.save`, транзакционный
  upsert `Setting.uploads.allowedExtensions` и `uploads.maxSizeMb` + аудит.
- **Журнал аудита**: `audit.list` (пагинация, фильтры по сущности/действию/пользователю) и
  `audit.entityTypes`.
- **Модерация задач**: `task.adminList` (включая soft-deleted), переключение публичности и
  восстановление удалённых задач из админки.
- **Уведомления**: `notification.list` / `notification.markRead` + колокольчик в шапке
  с историей toast-сообщений.
- **Редактирование комментариев** в UI (инлайн-правка своих, админ — любых).
- Админка `/admin`: layout с ролевым гардом, обзорные счётчики и разделы «Пользователи»,
  «Роли», «Задачи», «Категории», «Теги», «Области применения», «Кастомные поля», «Аудит»,
  «Настройки»; ссылка «Админка» в меню пользователя.
- Валидаторы `src/lib/validators/admin.ts` (пользователи, задачи, справочники, кастомные поля,
  настройки, аудит).
- Юнит-тесты `tests/unit/admin-validators.test.ts` (154 unit всего), e2e
  `tests/e2e/admin.spec.ts` (5 сценариев: гард `/admin`, разделы, создание тега, аудит, настройки).

### Changed

- `ApplicationArea` в админке отдаётся без имени создателя: у модели нет связи `createdBy`
  (только `createdById`).

### Notes

- Роли остаются фиксированными (`USER`/`ADMIN`); страница `/admin/roles` — справочная матрица
  прав со ссылкой на управление пользователями.
- `/admin/users` показывает и soft-deleted пользователей только для чтения (восстановление
  пользователей не входит в MVP этапа).

## [0.7.0] — 2026-01-03 · Этап 7: ручные версии-релизы

### Added

- Сервис версий `src/server/services/version.service.ts`: список, карточка, создание снимка
  выбранных ревизий (нумерация MAX+1 в транзакции), правка черновика, публикация, откат, diff.
- tRPC-роутер `version` (`list`, `byId`, `create`, `update`, `publish`, `rollback`, `diff`);
  валидация «элемент и ревизия принадлежат задаче».
- **Публикация**: `isDraft = false` + `Task.currentVersionId`; опубликованная версия неизменяема.
- **Откат** (`VERSION_ROLLBACK`): для каждой ревизии снимка создаётся новая ревизия с тем же
  payload/checksum и комментарием «Откат к версии vN», soft-deleted элементы восстанавливаются,
  `currentVersionId` переключается на версию.
- **Diff версий** (`src/lib/utils/version-diff.ts`): по элементам added/removed/changed/unchanged;
  тексты — построчный LCS-diff, `RESULT` — состав файлов (без учёта порядка), `APP_AREA` — id области.
- UI `/tasks/[slug]/versions`: таблица версий (черновик/текущая), создание версии с выбором ревизий
  каждого элемента, публикация, модалка состава, diff двух соседних версий, откат с подтверждением.
- Кнопка «Версии» в карточке задачи; ссылка на версии из шапки страницы редактирования.
- Юнит-тесты `version-diff` (137 unit всего), e2e `tests/e2e/versions.spec.ts` (5 сценариев:
  v1 с публикацией, v2, diff, откат с проверкой текста).

### Changed

- Ширина контейнера приложения — **1600px** (`.app-main` и `.app-header__inner`), шапка
  выровнена по контенту.

### Notes

- Отдельной страницы `/tasks/[slug]/versions/[v]` нет: состав и diff открываются модалками
  на общей странице версий (структура каталога в §3 остаётся ориентиром).
- Версии доступны авторизованным пользователям; гостевой просмотр версий — в рамках этапа 10.

## [0.6.0] — 2026-01-03 · Этап 6: ссылки, области, кастомные поля, комментарии

### Added

- tRPC-роутеры `link`, `comment`, `customField`; у `applicationArea` появился `create`,
  у `element` — `remove` (soft-delete).
- Ссылки задачи: CRUD, типы `GIT/DEMO/DOC/OTHER`, для `GIT` проверяется домен из
  `GIT_DOMAIN_WHITELIST` (env/дефолт github/gitlab/bitbucket), аудит CREATE/UPDATE/DELETE.
- Области применения: привязка через элементы `APP_AREA`, пользователь может предложить
  свою область (`isApproved = false`, модерация — этап 8), отсоединение — soft-delete элемента.
- Кастомные поля: значения приводятся к типу enum (`TEXT`, `NUMBER`, `DATE`, `SELECT`, `BOOLEAN`),
  обязательность проверяется на сервере, пустое значение удаляет строку; в сид добавлены три поля.
- Комментарии (Markdown): создание, список, удаление (свой — автор, любой — админ), soft-delete.
- UI: карточки «Ссылки», «Области применения», «Дополнительные поля» на странице редактирования;
  на карточке задачи — области, ссылки, кастомные поля (read-only) и комментарии с формой.
- Юнит-тесты валидаторов ссылок/комментариев и приведения значений (129 unit всего),
  e2e `tests/e2e/extras.spec.ts` (5 сценариев).
- E2E-хелпер `createTask` с ретраем отправки формы (флейк до гидратации React в dev).

### Changed

- `ApplicationArea.list` использует сервис (`applicationArea.service.ts`) вместо запроса в роутере.
- Тесты этапа 3–5 уточнили селекторы (`switch` по имени «Публичная задача», тексты статусов).

### Notes

- CRUD справочников (теги, категории, кастомные поля, подтверждение областей) — админка, этап 8.
- Редактирование собственных комментариев пока только через API (`comment.update`), UI — этап 8.

## [0.5.0] — 2026-01-03 · Этап 5: вложения

### Added

- `Storage`-интерфейс и локальная реализация (`src/server/storage/local.ts`) с защитой от path
  traversal; каталог — `UPLOAD_DIR` (Phase 2 — S3 без изменения вызовов).
- Загрузка `POST /api/files/upload` (multipart: `taskSlug`, `file`) и скачивание
  `GET /api/files/<attachmentId>` с проверкой видимости задачи (§7.6).
- Проверки загрузки: расширение и размер из `Setting` (`uploads.allowedExtensions`,
  `uploads.maxSizeMb`) с фолбэком на env/дефолты, «magic bytes» для zip/pdf/rar/7z/gz/png/jpg/gif/webp/tar.
- Дедупликация файлов по sha256 в рамках задачи (`deduplicated: true`), запись в `attachments`,
  аудит `CREATE`.
- Страница `/tasks/[slug]/results`: загрузка файлов, список с размерами и автором, выбор файлов
  и фиксация состава в новой ревизии `RESULT` (`payload.attachmentIds`).
- В карточке задачи — блок «Результаты» со ссылками на скачивание (доступно и гостям публичных задач).
- tRPC-роутер `attachment.list`; проверка, что `attachmentIds` ревизии принадлежат задаче.
- Юнит-тесты `magic-bytes`, `storage-local` (112 unit всего), e2e `tests/e2e/attachments.spec.ts`
  (7 сценариев: загрузка, дедуп, запрет `.exe`, фиксация ревизии, недоступность для гостя
  приватной задачи, скачивание гостем после публикации).

### Changed

- `element.list` для `RESULT` возвращает метаданные вложений (`attachments[]`).
- Playwright запускает dev-сервер с `UPLOAD_DIR=./.uploads-e2e` (каталог в `.gitignore`).

### Notes

- Удаление вложений (soft-delete) и антивирус (ClamAV, profile `full`) — позже.
- Резервное копирование каталога загрузок не автоматизировано (только `pg_dump`).

## [0.4.0] — 2026-01-03 · Этап 4: элементы и ревизии

### Added

- Сервис элементов `src/server/services/element.service.ts`: список элементов задачи с последней
  ревизией, сохранение ревизии (нумерация MAX+1 внутри транзакции), история, выборка ревизий для diff.
- **Checksum-дедуп**: если sha256 канонического JSON payload совпадает с последней ревизией,
  новая ревизия не создаётся (`changed: false`) — сравнение по колонке `element_revisions.checksum`.
- Инвариант «один IDEA и один EXTRA_DESC на задачу»: элемент переиспользуется, промты/результаты
  создаются заново; проверка вида элемента при правке по `elementId`.
- tRPC-роутер `element` (`list`, `save`, `history`, `diff`); общий `viewerOf` для роутеров.
- Markdown-редактор с вкладками «Редактирование»/«Предпросмотр» (`react-markdown` + `remark-gfm`
  + `rehype-sanitize`), рендер Markdown в карточке задачи и в предпросмотре.
- Построчный diff ревизий (LCS, `src/lib/utils/diff.ts`) без внешних зависимостей; в истории
  ревизий можно выбрать любые две версии, показываются номера строк, маркеры `+`/`−` и сводка.
- UI: редакторы «Идея (ТЗ)» и «Дополнительное описание» на странице редактирования задачи,
  страница `/tasks/[slug]/prompts` (добавление, новая ревизия, история с diff), ссылки «Промты».
- Юнит-тесты `diff`, валидаторов payload (104 unit всего), e2e `tests/e2e/elements.spec.ts`
  (8 сценариев: ревизия №1, дедуп повторного сохранения, ревизия №2, предпросмотр Markdown,
  добавление промта, история + diff, гостевой просмотр идеи и промта).

### Changed

- Карточка задачи рендерит текст элементов через Markdown (вместо `pre-wrap`).
- `Task.updatedAt` обновляется при сохранении ревизии — список задач сортируется по «Обновлено».
- Зависимости `react-markdown`, `remark-gfm`, `rehype-sanitize` добавлены (в whitelist §2.1).
- Тесты этапа 3: кнопка «Сохранить» на странице редактирования уточнена до `form` (появились
  кнопки сохранения элементов).

### Notes

- Удаление отдельных промтов/элементов и загрузка файлов результатов — этапы 5 и 7.
- `TaskVersion` (ручные релизы) и откат по-прежнему не реализованы (этап 7).

## [0.3.0] — 2026-01-03 · Этап 3: задачи (CRUD) и публичность

### Added

- tRPC-роутеры `task` (`list`, `bySlug`, `create`, `update`, `remove`, `restore`),
  `tag.list`, `category.list`, `applicationArea.list`; серверный caller для RSC (`src/server/trpc/caller.ts`).
- Список задач `/tasks`: AntD Table с серверной пагинацией, сортировкой
  (`updatedAt`, `createdAt`, `title`, `status`) и фильтрами (статус, публичность, категория, тег, автор);
  состояние фильтров синхронизировано с query-строкой, есть сброс фильтров.
- Страницы `/tasks/[slug]` (карточка), `/tasks/new`, `/tasks/[slug]/edit`; ссылка «Задачи» в шапке.
- Создание/редактирование задач (название, статус, публичность, категория, теги), soft-delete
  с подтверждением, восстановление — только для админа (`task.restore`).
- Видимость по §5.1 (`buildTaskWhere`): гость — только `isPublic && status != DRAFT && deletedAt IS NULL`,
  `USER` — все неудалённые, `ADMIN` — всё. Права на правку — через `canEditTask` (§5.4).
- Смена публичности: `AuditLog` (`PUBLISH`/`UNPUBLISH`) + `Notification` автору, если менял не он.
- Генерация уникального slug из названия, Zod-схемы `taskCreateSchema`/`taskUpdateSchema`/`taskListSchema`,
  `parseTaskListParams` (некорректные query-параметры отбрасываются по одному, не ломая остальные фильтры).
- Миграция `20260103000000_task_category`: `tasks.category_id` + индекс + FK `ON DELETE SET NULL`.
- Юнит-тесты `task-validators`, `task-query` (86 unit всего), e2e `tests/e2e/tasks.spec.ts` (7 сценариев:
  гостевой список, регистрация, создание, публикация, гостевой просмотр, приватность, фильтр по статусу).

### Changed

- `Task` получил связь с `Category` (§4.2, у категории — обратная связь `tasks`).
- Демо-задача в `prisma/seed.ts` привязывается к категории «Обработки».
- `TaskListItem` дополнен `categoryId`, `canEdit`; карточка `task.bySlug` возвращает элементы с последней ревизией.

### Fixed

- `Typography.Text` в серверном компоненте падал в рантайме (`Could not find the module ... antd/es/index.js@__barrel_optimize__`)
  — заменён на `<span class="text-secondary">`.

### Notes

- Элементы задачи (идея/промты/результаты) пока только отображаются: создание и история ревизий — этап 4.
- Полнотекстовый поиск (ILIKE с debounce) — этап 9, экспорт в Excel — тоже.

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
