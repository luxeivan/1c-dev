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

Коды ошибок tRPC: `UNAUTHORIZED` (нет сессии), `FORBIDDEN` (роль), `CONFLICT` (email занят),
`TOO_MANY_REQUESTS` (rate-limit), `BAD_REQUEST` (валидация Zod).

### Примитивы для следующих этапов

- `publicProcedure` — доступно всем (гость);
- `protectedProcedure` — требует сессию, в контексте появляется `ctx.user`;
- `adminProcedure` — требует роль `ADMIN`.
