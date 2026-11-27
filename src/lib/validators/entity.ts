import { z } from 'zod';

import { COMMENT_MAX_LENGTH } from '@/lib/validators/task-extras';

/** Общие схемы для сущностей каталога: разработка, идея, настройки компьютера. */

export const ENTITY_KINDS = ['TASK', 'IDEA', 'AGENT_SETUP'] as const;

export type EntityKindValue = (typeof ENTITY_KINDS)[number];

export const ENTITY_KIND_LABELS: Record<EntityKindValue, string> = {
  TASK: 'Разработка',
  IDEA: 'Идея',
  AGENT_SETUP: 'Настройки компьютера',
};

export const entityKindSchema = z.enum(ENTITY_KINDS);

/** Ссылка на сущность по slug (используется в API вложений, комментариев, лайков). */
export const entityRefSchema = z.object({
  entityType: entityKindSchema.default('TASK'),
  entitySlug: z.string().trim().min(1),
});

export const entityCommentCreateSchema = entityRefSchema.extend({
  body: z.string().trim().min(1, 'Комментарий не может быть пустым').max(COMMENT_MAX_LENGTH),
});
