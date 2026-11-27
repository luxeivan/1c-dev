# ER — доменная модель

Источник схемы — `prisma/schema.prisma`. Все таблицы и колонки в БД в `snake_case` (`@@map`/`@map`),
модели и поля в Prisma — `PascalCase`/`camelCase`.

## Схема связей

```
User 1─* Task                 (Task.authorId, soft-delete через Task.deletedAt)
Task 1─* Element              (kind: IDEA | PROMPT | RESULT | EXTRA_DESC | APP_AREA)
Element 1─* ElementRevision   (uniq elementId+revisionNumber, payload Json, checksum)
Task 1─* Attachment           (storagePath, checksum, soft-delete)
Task 1─* Link                 (type: GIT | DEMO | DOC | OTHER)
Task *─* Tag                  (M2M через TaskTag)
Category 1─* Category         (self-relation, parentId)
ApplicationArea               (isApproved, createdById)
Task 1─* Comment              (soft-delete)
CustomField 1─* CustomFieldValue *─1 Task   (uniq customFieldId+taskId)
Task 1─* TaskVersion 1─* TaskVersionItem    (uniq taskId+versionNumber)
Task.currentVersionId → TaskVersion.id      (uniq, onDelete: SetNull)
User 1─* AuditLog             (userId nullable, onDelete: SetNull)
Setting                       (key unique, value Json)
Notification                  (userId, kind, payload, isRead)
Session / Account / VerificationToken — стандартные таблицы Auth.js
```

## Правила и инварианты

1. **Task** — центральная сущность. Удаление — soft (`deletedAt`), восстановление — админ.
2. **Элементы**: ровно один активный `IDEA`, ровно один `EXTRA_DESC`, любое количество
   `PROMPT` / `RESULT` / `APP_AREA`. Инвариант обеспечивается сервисным слоем
   (`element.service.ts`: при сохранении `IDEA`/`EXTRA_DESC` элемент переиспользуется,
   остальные виды создают новый элемент, если не передан `elementId`).
3. **ElementRevision** — единственный источник содержимого и неизменяем после создания:
   - `IDEA` / `PROMPT` / `EXTRA_DESC`: `payload.text` (Markdown);
   - `RESULT`: `payload.attachmentIds: string[]`;
   - `APP_AREA`: `payload.applicationAreaId: string`.
   `revisionNumber` = MAX+1 внутри транзакции; `checksum` — sha256 канонического JSON payload
   (`stableJson`), при совпадении с последней ревизией новая не создаётся (реализовано на этапе 4).
   Diff ревизий — построчный LCS (`src/lib/utils/diff.ts`), без внешних зависимостей.
4. **Attachment** дедуплицируется по `checksum` в рамках задачи (`attachment.service.ts`:
   при совпадении существующий файл переиспользуется, `deduplicated: true`); имя на диске
   `<uuid>.<ext>` в `UPLOAD_DIR`, `originalName` — в БД. Лимиты и расширения — из `Setting`
   (`uploads.allowedExtensions`, `uploads.maxSizeMb`) с фолбэком на env/дефолты.
5. **Справочники**: ссылки с типами `GIT/DEMO/DOC/OTHER` (для `GIT` проверяется домен из
   `GIT_DOMAIN_WHITELIST`); комментарии — soft-delete, правит автор или админ; кастомные поля —
   значения приводятся к типу поля (`coerceValue`), пустое значение удаляет строку;
   `ApplicationArea` — пользовательская область создаётся с `isApproved = false`.
6. **TaskVersion** — снимок выбранных ревизий (`TaskVersionItem`), неизменяем после публикации
   (`isDraft = false`). `label`/`comment` редактируются только у черновика.
7. **Task.currentVersionId** — указатель на «актуальную» версию задачи; ставится при создании
   версии/откате.
8. **AuditLog** полиморфен (`entityType`, `entityId`), внешнего ключа на сущность нет.
9. **Notification** — история toast-уведомлений; email — Phase 2.

## Открытые решения (фиксируются по мере реализации)

| Вопрос | Решение | Этап |
| --- | --- | --- |
| Откат версии: перезапись или новые ревизии | новые ревизии на основе снимка (с checksum из снимка), `currentVersionId = v.id`, soft-deleted элементы восстанавливаются | 7 ✅ |
| Diff версий | по элементам: added/removed/changed/unchanged; тексты — построчный diff, `RESULT` — состав файлов, `APP_AREA` — id области (`src/lib/utils/version-diff.ts`) | 7 ✅ |
| Хранение файлов | local volume (`Storage { put, get, delete, exists }`), Phase 2 — S3 | 5 |
| Инвариант «один IDEA/EXTRA_DESC» | реализовано в сервисе (`element.service.ts`): при сохранении IDEA/EXTRA_DESC ищется активный элемент задачи; частичный уникальный индекс в БД не заводили | 4 ✅ |
| Каскады | элементы/ревизии/ссылки/теги/версии — `onDelete: Cascade` от Task; `currentVersionId` — `SetNull` | 1 |
| Сессия Auth.js | `strategy: 'jwt'` (Credentials-провайдер) — adapter Prisma не подключён; таблицы `Session`/`Account`/`VerificationToken` ждут OAuth/магических ссылок | 2 |

## Миграции

- `20260101000000_init` — полная схема этапа 1.
- `20260102000000_snake_case_columns` + `20260102000200_snake_case_columns_rest` — переименование
  всех колонок в `snake_case` через `@map` (только `RENAME COLUMN`, без потери данных);
- `20260102000100_snake_case_indexes` + `20260102000300_snake_case_indexes_rest` — имена
  индексов/констрейнтов. Актуальность проверена `prisma migrate diff` (пусто).
- Правило: миграции не редактируются после применения; изменения — новой миграцией.

## Пост-MVP: идеи, настройки компьютера, полиморфные связи (этапы 11–12)

- `enum EntityKind { TASK, IDEA, AGENT_SETUP }` — тип владельца для вложений, комментариев,
  доп. полей, лайков и просмотров.
- `idea_types` (`IdeaType`) — справочник «Вид идеи» (админка).
- `ideas` (`Idea`): `slug` (unique), `title`, `status` (`task_status`, default `DRAFT`),
  `description` (Markdown), `pdf_attachment_id?`, `idea_type_id?`, `author_id`, `is_public`,
  `created_at`, `updated_at`, `deleted_at?`.
- `agent_setups` (`AgentSetup`): `slug` (unique), `title`, `os`, `ai_model`, `integrator_url`,
  `description`, `programs`/`skills`/`config_files` (JSONB, `[{ name, url }]`),
  `pdf_attachment_id?`, `author_id`, `is_public`, таймстемпы, `deleted_at?`.
- `tasks.idea_id?` → `ideas`, `tasks.agent_setup_id?` → `agent_setups` (ON DELETE SET NULL).
- `attachments`, `comments`, `custom_field_values`: `task_id` переименован в `entity_id`,
  добавлен `entity_type` (значения существующих строк — `TASK`).
- `custom_fields.entity_type` — область действия поля; уникальность значения:
  `(custom_field_id, entity_type, entity_id)`.
- `likes` / `views` — `unique(user_id, entity_type, entity_id)`; `comment_likes` —
  `unique(user_id, comment_id)`.

Миграции: `20260110000000_ideas_generic_entities`, `20260110120000_agent_setups`,
`20260110150000_idea_status`.
