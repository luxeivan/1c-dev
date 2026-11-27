# API

Внутренний слой — tRPC (`/api/trpc`), публичные healthcheck'и — обычные Route Handlers.

## Healthcheck

| Метод | Путь | Ответ |
| --- | --- | --- |
| GET | `/api/health` | `200 { status: "ok", service, version, uptimeSeconds, timestamp }` |
| GET | `/api/health/db` | `200 { status: "ok", latencyMs }` / `503 { status: "error", error }` |

## Файлы

| Метод | Путь | Назначение |
| --- | --- | --- |
| POST | `/api/files/upload` | загрузка файла (`multipart/form-data`: `taskSlug`, `file`), требуется сессия и права на задачу |
| GET | `/api/files/<attachmentId>` | скачивание с проверкой видимости задачи (§5.1); гость — только для публичных задач |

Проверки при загрузке: расширение из `Setting`/env (`ALLOWED_EXTENSIONS`), размер
(`MAX_UPLOAD_SIZE_MB`), «magic bytes» для zip/pdf/rar/7z/gz/png/jpg/gif/webp/tar.
Дедупликация: файл с тем же sha256 в задаче переиспользуется (`deduplicated: true`).
Имя на диске — `<uuid>.<ext>`, `originalName` — в БД, хранение — `UPLOAD_DIR` (local storage).

## Auth.js

| Метод | Путь | Назначение |
| --- | --- | --- |
| GET/POST | `/api/auth/*` | стандартные роуты NextAuth (session, csrf, callback/credentials, signout) |
| GET | `/api/auth/session` | текущая JWT-сессия (`user.id`, `user.role`) |

Стратегия — `jwt` (maxAge 7 дней), провайдер `credentials` (email + пароль, argon2id).
Rate-limit: 5 попыток/мин на IP (in-memory token bucket).

## tRPC

Endpoint: `POST /api/trpc/<router>.<procedure>` (batching — `GET /api/trpc/...` для запросов).

### `auth`

| Процедура | Доступ | Вход | Выход |
| --- | --- | --- | --- |
| `auth.me` | public | — | `null` или `{ id, email, name, role }` |
| `auth.register` | public | `{ name, email, password }` | `{ id, email, name, role }` |
| `auth.sessionInfo` | protected | — | `{ user, maxAgeSeconds }` |

### `task`

Видимость (`buildTaskWhere`, §5.1): гость — `deletedAt IS NULL AND isPublic AND status != DRAFT`;
`USER` — все неудалённые; `ADMIN` — все, включая soft-deleted.

| Процедура | Доступ | Вход | Выход |
| --- | --- | --- | --- |
| `task.list` | public | `{ page?, pageSize?, status?, publicity?, categoryId?, tagId?, authorId?, search?, sort?, order? }` | `{ items: TaskListItem[], total, page, pageSize }` |
| `task.bySlug` | public | `{ slug }` | `TaskDetail` (то же + `elements[]`), `NOT_FOUND`/`FORBIDDEN` если нет доступа |
| `task.create` | protected | `{ title, status?, isPublic?, categoryId?, tagIds? }` | `{ slug }` |
| `task.update` | protected | `{ slug, title?, status?, isPublic?, categoryId?, tagIds? }` | `{ id, slug, status, isPublic }` |
| `task.remove` | protected | `{ slug }` | `{ slug }` (soft-delete, аудит `DELETE`) |
| `task.restore` | admin | `{ slug }` | `{ slug }` (снятие `deletedAt`, аудит `RESTORE`) |

`TaskListItem`: `id, slug, title, status, isPublic, categoryId, categoryName, authorName, tags[], elementCount, createdAt, updatedAt, canEdit`.
Смена публичности другим пользователем (админ) пишет `AuditLog` (`PUBLISH`/`UNPUBLISH`) и `Notification` автору.

`task.authors` (public) — `{ id, name, tasksCount }[]`: авторы видимых разработок для фильтра.

### `element`

| Процедура | Доступ | Вход | Выход |
| --- | --- | --- | --- |
| `element.list` | public | `{ taskSlug }` | `ElementListItem[]` (последняя ревизия + `revisionCount`) |
| `element.save` | protected | `{ taskSlug, kind, elementId?, payload, comment? }` | `{ elementId, revisionId, revisionNumber, changed }` |
| `element.history` | public | `{ elementId }` | `{ elementId, kind, revisions[] }` (новые → старые) |
| `element.diff` | public | `{ elementId, from, to }` | `{ from, to, lines[], summary }` |

`payload` по виду элемента: `IDEA`/`PROMPT`/`EXTRA_DESC` — `{ text }` (Markdown), `RESULT` —
`{ attachmentIds: string[] }`, `APP_AREA` — `{ applicationAreaId }`. Если payload не изменился
(sha256 канонического JSON совпал с последней ревизией), новая ревизия не создаётся —
`changed: false`. Нумерация ревизий — MAX+1 в транзакции. Diff — построчный LCS.

Проверка видимости — как у задачи (§5.1): гость видит ревизии только публичных задач,
правка (`element.save`) требует прав на редактирование задачи (§5.4).

### `link`, `comment`, `customField`

| Процедура | Доступ | Вход | Выход |
| --- | --- | --- | --- |
| `link.list` | public | `{ taskSlug }` | `{ id, url, label, type, createdAt }[]` |
| `link.create` | protected | `{ taskSlug, url, type?, label? }` | `LinkInfo` (для `GIT` — домен из `GIT_DOMAIN_WHITELIST`) |
| `link.update` | protected | `{ id, url?, type?, label? }` | `LinkInfo` |
| `link.remove` | protected | `{ id }` | `{ id }` |
| `comment.list` | public | `{ taskSlug }` | `{ id, body, authorName, createdAt, canEdit }[]` |
| `comment.create` | protected | `{ taskSlug, body }` | `CommentInfo` |
| `comment.update` | protected | `{ id, body }` | `{ id }` (свой комментарий или админ) |
| `comment.remove` | protected | `{ id }` | `{ id }` (soft-delete) |
| `customField.fields` | public | — | `{ id, name, slug, type, options, isRequired, sortOrder }[]` |
| `customField.values` | public | `{ taskSlug }` | `{ customFieldId, value }[]` |
| `customField.setValues` | protected | `{ taskSlug, values: [{ customFieldId, value }] }` | актуальные значения |

`value` валидируется по типу поля: `TEXT` (строка), `NUMBER`, `DATE` (`ГГГГ-ММ-ДД`),
`SELECT` (значение из `options`), `BOOLEAN`. Пустое значение удаляет запись,
обязательное поле пустым быть не может.

### `version`

| Процедура | Доступ | Вход | Выход |
| --- | --- | --- | --- |
| `version.list` | public | `{ taskSlug }` | `{ id, versionNumber, label, isDraft, isCurrent, authorName, itemCount }[]` |
| `version.byId` | public | `{ versionId }` | версия + `items[]` (элемент, ревизия, payload, автор) |
| `version.create` | protected | `{ taskSlug, label?, comment?, isDraft, items: [{ elementId, revisionNumber }] }` | `VersionDetail` |
| `version.update` | protected | `{ versionId, label?, comment?, items? }` | только черновик |
| `version.publish` | protected | `{ versionId }` | черновик → опубликована, `Task.currentVersionId` |
| `version.rollback` | protected | `{ versionId }` | создаёт новые ревизии из снимка, `{ createdRevisions }` |
| `version.diff` | public | `{ fromVersionId, toVersionId }` | `{ from, to, entries: added/removed/changed/unchanged }` |

`items` валидируются: элемент и его ревизия должны принадлежать задаче. Опубликованная версия
неизменяема; откат допускается только для опубликованной версии и не перезаписывает историю.

### `applicationArea` / `element.remove`

| Процедура | Доступ | Вход | Выход |
| --- | --- | --- | --- |
| `applicationArea.list` | public | — | подтверждённые области + свои pending |
| `applicationArea.create` | protected | `{ name }` | `{ id, name, slug, isApproved: false }` |
| `element.remove` | protected | `{ elementId }` | `{ id }` — soft-delete (кроме `IDEA`/`EXTRA_DESC`) |

### `attachment`

| Процедура | Доступ | Вход | Выход |
| --- | --- | --- | --- |
| `attachment.list` | public | `{ taskSlug }` | `{ id, originalName, mimeType, size, checksum, uploadedByName, createdAt }[]` |

Загрузка — только через `POST /api/files/upload` (multipart).

### Экспорт задач

`GET /api/developments/export?search=&status=&publicity=&categoryId=&tagId=&sort=&order=`

Отдаёт `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet` (файл
`tasks-YYYY-MM-DD-HH-mm.xlsx`). Фильтры — те же, что у `task.list` (без `page`/`pageSize`),
видимость — по §5.1 (гость получает только публичные незавершённые черновики не попадают),
лимит — 5000 строк.

### `tag`, `category`, `applicationArea`

| Процедура | Доступ | Выход |
| --- | --- | --- |
| `tag.list` | public | `{ id, name, slug, tasksCount }[]` |
| `category.list` | public | `{ id, name, slug }[]` |
| `applicationArea.list` | public | `{ id, name, slug, isApproved }[]` (гостю — только approved) |

### Админка (этап 8, только `ADMIN`)

| Процедура | Вход | Выход |
| --- | --- | --- |
| `user.list` | `{ page?, pageSize?, search?, role?, state?: 'all'\|'active'\|'inactive'\|'deleted' }` | `{ items: { id, name, email, role, isActive, taskCount, createdAt, deletedAt }[], total }` |
| `user.setRole` | `{ userId, role: 'USER'\|'ADMIN' }` | `{ id, role }` (нельзя снять роль с себя и с последнего админа) |
| `user.setActive` | `{ userId, isActive }` | `{ id, isActive }` (нельзя заблокировать себя) |
| `task.adminList` | `{ page?, pageSize?, deleted?: 'all'\|'only'\|'none', search? }` | `{ items: [...], total }` — включая soft-deleted |
| `category.adminList` | — | `{ id, name, slug, parentId, sortOrder, taskCount }[]` |
| `category.save` | `{ id?, name, parentId?, sortOrder? }` | `{ id, name, slug }` |
| `category.remove` | `{ id }` | `{ id }` (у задач категория становится пустой) |
| `tag.adminList` | — | `{ id, name, slug, taskCount }[]` |
| `tag.save` | `{ id?, name }` | `{ id, name, slug }` |
| `tag.remove` | `{ id }` | `{ id }` (снимается с задач) |
| `applicationArea.adminList` | — | `{ id, name, slug, isApproved, createdById, createdAt }[]` |
| `applicationArea.review` | `{ id, isApproved }` | `{ id, isApproved }` |
| `customField.save` | `{ id?, name, type, options?, isRequired?, sortOrder? }` | поле целиком |
| `customField.remove` | `{ id }` | `{ id }` (значения у задач удаляются) |
| `setting.get` | — | `{ maxUploadSizeMb, allowedExtensions }` |
| `setting.save` | `{ maxUploadSizeMb, allowedExtensions }` | `{ maxUploadSizeMb, allowedExtensions }` |
| `audit.list` | `{ page?, pageSize?, entityType?, action?, userId? }` | `{ items: { id, userName, userEmail, entityType, entityId, action, payload, ip, createdAt }[], total }` |
| `audit.entityTypes` | — | `string[]` |

### Уведомления и пароль

| Процедура | Доступ | Вход | Выход |
| --- | --- | --- | --- |
| `notification.list` | protected | — | `{ items: { id, kind, payload, isRead, createdAt }[], unread }` |
| `notification.markRead` | protected | `{ ids?: string[] }` | `{ updated }` (без `ids` — все) |
| `auth.changePassword` | protected | `{ currentPassword, newPassword, confirmPassword }` | `{ ok: true }` |

Коды ошибок tRPC: `UNAUTHORIZED` (нет сессии), `FORBIDDEN` (роль), `CONFLICT` (email занят),
`TOO_MANY_REQUESTS` (rate-limit), `BAD_REQUEST` (валидация Zod).

### Примитивы для следующих этапов

- `publicProcedure` — доступно всем (гость);
- `protectedProcedure` — требует сессию, в контексте появляется `ctx.user`;
- `adminProcedure` — требует роль `ADMIN`.

## Пост-MVP API (этапы 11–12)

### tRPC

- `idea.list` `{ page, pageSize, ideaTypeId?, authorId?, status?, search?, sort, order }`
- `idea.options` (авторизованные) — идеи для выбора в разработке
- `idea.authors` — авторы идей для фильтра
- `idea.bySlug` `{ slug }` — карточка (описание, PDF, связанные разработки, `canEdit`)
- `idea.create` / `idea.update` / `idea.remove` (`status`: `DRAFT|IN_PROGRESS|DONE|ARCHIVED`)
- `idea.types` / `idea.saveType` (админ) / `idea.removeType` (админ)
- `agentSetup.list` `{ page, pageSize, authorId?, os?, search?, sort, order }`
- `agentSetup.options`, `agentSetup.authors`, `agentSetup.bySlug`
- `agentSetup.create` / `agentSetup.update` / `agentSetup.remove`
- `comment.*` и `customField.values/setValues` — вход `{ entityType, entitySlug }`
- `comment.toggleLike` `{ id }` — лайк комментария
- `customField.adminList` — все доп. поля (админка)
- `applicationArea.adminList` — все области с `usageCount` (админка)
- `applicationArea.save` `{ id?, name }` (админ) — создание/переименование области
- `applicationArea.remove` `{ id }` (админ) — удаление (запрещено при использовании)
- `applicationArea.review` `{ id, isApproved }` (админ) — модерация
- `reaction.summary` / `reaction.like` / `reaction.view` / `reaction.viewers` —
  `{ entityType, entitySlug }`: счётчики, toggle-лайк, отметка просмотра, журнал
- `task.list` принимает фильтр `areaId` (область применения)

### REST

- `GET /api/ideas/export?...` — Excel по текущим фильтрам
- `GET /api/agent-setups/export?...` — Excel по «Настройкам компьютера» с вложенными списками
- `POST /api/files/upload` — поля `entityType` (`TASK|IDEA|AGENT_SETUP`), `entitySlug`, `file`
  (для совместимости принимается `taskSlug`)
