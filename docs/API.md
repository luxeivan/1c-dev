# API

Внутренний слой — tRPC (`/api/trpc`), публичные healthcheck'и — обычные Route Handlers.

## Healthcheck

| Метод | Путь | Ответ |
| --- | --- | --- |
| GET | `/api/health` | `200 { status: "ok", service, version, uptimeSeconds, timestamp }` |
| GET | `/api/health/db` | `200 { status: "ok", latencyMs }` / `503 { status: "error", error }` |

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
| `task.list` | public | `{ page?, pageSize?, status?, publicity?, categoryId?, tagId?, authorId?, sort?, order? }` | `{ items: TaskListItem[], total, page, pageSize }` |
| `task.bySlug` | public | `{ slug }` | `TaskDetail` (то же + `elements[]`), `NOT_FOUND`/`FORBIDDEN` если нет доступа |
| `task.create` | protected | `{ title, status?, isPublic?, categoryId?, tagIds? }` | `{ slug }` |
| `task.update` | protected | `{ slug, title?, status?, isPublic?, categoryId?, tagIds? }` | `{ id, slug, status, isPublic }` |
| `task.remove` | protected | `{ slug }` | `{ slug }` (soft-delete, аудит `DELETE`) |
| `task.restore` | admin | `{ slug }` | `{ slug }` (снятие `deletedAt`, аудит `RESTORE`) |

`TaskListItem`: `id, slug, title, status, isPublic, categoryId, categoryName, authorName, tags[], elementCount, createdAt, updatedAt, canEdit`.
Смена публичности другим пользователем (админ) пишет `AuditLog` (`PUBLISH`/`UNPUBLISH`) и `Notification` автору.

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

### `tag`, `category`, `applicationArea`

| Процедура | Доступ | Выход |
| --- | --- | --- |
| `tag.list` | public | `{ id, name, slug, tasksCount }[]` |
| `category.list` | public | `{ id, name, slug }[]` |
| `applicationArea.list` | public | `{ id, name, slug, isApproved }[]` (гостю — только approved) |

Коды ошибок tRPC: `UNAUTHORIZED` (нет сессии), `FORBIDDEN` (роль), `CONFLICT` (email занят),
`TOO_MANY_REQUESTS` (rate-limit), `BAD_REQUEST` (валидация Zod).

### Примитивы для следующих этапов

- `publicProcedure` — доступно всем (гость);
- `protectedProcedure` — требует сессию, в контексте появляется `ctx.user`;
- `adminProcedure` — требует роль `ADMIN`.
