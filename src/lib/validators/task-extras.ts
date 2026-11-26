import { z } from 'zod';

export const LINK_TYPES = ['GIT', 'DEMO', 'DOC', 'OTHER'] as const;
export type LinkTypeValue = (typeof LINK_TYPES)[number];

export const LINK_TYPE_LABELS: Record<LinkTypeValue, string> = {
  GIT: 'Git',
  DEMO: 'Демо',
  DOC: 'Документация',
  OTHER: 'Другое',
};

const taskSlug = z.string().trim().min(1);
const url = z
  .string()
  .trim()
  .min(4)
  .max(2000)
  .refine((value) => /^https?:\/\/\S+$/i.test(value), 'Ссылка должна начинаться с http(s)://');

export const linkCreateSchema = z.object({
  taskSlug,
  url,
  label: z.string().trim().max(120).optional(),
  type: z.enum(LINK_TYPES).default('OTHER'),
});

export const linkUpdateSchema = z.object({
  id: z.string().min(1),
  url: url.optional(),
  label: z.string().trim().max(120).optional(),
  type: z.enum(LINK_TYPES).optional(),
});

export const linkDeleteSchema = z.object({ id: z.string().min(1) });

export type LinkCreateInput = z.infer<typeof linkCreateSchema>;
export type LinkUpdateInput = z.infer<typeof linkUpdateSchema>;

/** Git-ссылки ограничены белым списком доменов (§10.3 `GIT_DOMAIN_WHITELIST`). */
export function isAllowedGitUrl(value: string, whitelist: readonly string[]): boolean {
  try {
    const parsed = new URL(value);
    const host = parsed.hostname.toLowerCase();

    return whitelist.some((domain) => host === domain || host.endsWith(`.${domain}`));
  } catch {
    return false;
  }
}

export const COMMENT_MAX_LENGTH = 20_000;

export const commentCreateSchema = z.object({
  taskSlug,
  body: z.string().trim().min(1, 'Комментарий не может быть пустым').max(COMMENT_MAX_LENGTH),
});

export const commentUpdateSchema = z.object({
  id: z.string().min(1),
  body: z.string().trim().min(1).max(COMMENT_MAX_LENGTH),
});

export const commentDeleteSchema = z.object({ id: z.string().min(1) });

export const CUSTOM_FIELD_TYPES = ['TEXT', 'NUMBER', 'DATE', 'SELECT', 'BOOLEAN'] as const;
export type CustomFieldTypeValue = (typeof CUSTOM_FIELD_TYPES)[number];

export const CUSTOM_FIELD_TYPE_LABELS: Record<CustomFieldTypeValue, string> = {
  TEXT: 'Текст',
  NUMBER: 'Число',
  DATE: 'Дата',
  SELECT: 'Выбор',
  BOOLEAN: 'Да/Нет',
};

export const customFieldValuesSchema = z.object({
  taskSlug,
  values: z
    .array(
      z.object({
        customFieldId: z.string().min(1),
        value: z.unknown(),
      }),
    )
    .max(50),
});

export type CustomFieldValuesInput = z.infer<typeof customFieldValuesSchema>;
