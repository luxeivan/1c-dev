import { z } from 'zod';

import { DEFAULT_PAGE_SIZE } from '@/lib/validators/task';

export const AGENT_SETUP_SORT_FIELDS = ['updatedAt', 'createdAt', 'title'] as const;

const id = z.string().min(1, 'Некорректный идентификатор').max(40);

export const agentSetupListSchema = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(DEFAULT_PAGE_SIZE),
  authorId: id.optional(),
  os: z.string().trim().max(100).optional(),
  search: z.string().trim().max(200, 'Слишком длинный запрос').optional(),
  sort: z.enum(AGENT_SETUP_SORT_FIELDS).default('updatedAt'),
  order: z.enum(['asc', 'desc']).default('desc'),
});

export type AgentSetupListInput = z.infer<typeof agentSetupListSchema>;

export const agentSetupExportSchema = agentSetupListSchema.omit({ page: true, pageSize: true });

/** Элемент вложенного списка (программы, скилы, файлы настроек). */
export const agentSetupItemSchema = z.object({
  name: z.string().trim().min(1, 'Укажите наименование').max(200),
  url: z.string().trim().max(2000).default(''),
});

export type AgentSetupItem = z.infer<typeof agentSetupItemSchema>;

export const agentSetupSlugSchema = z.object({
  slug: z
    .string()
    .min(1)
    .max(120)
    .regex(/^[a-z0-9-]+$/, 'Slug может содержать только латиницу, цифры и дефис'),
});

export const agentSetupInputSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, 'Наименование не короче 3 символов')
    .max(200, 'Наименование слишком длинное'),
  os: z.string().trim().max(100).default(''),
  aiModel: z.string().trim().max(200).default(''),
  integratorUrl: z.string().trim().max(2000).default(''),
  description: z.string().trim().max(100_000, 'Описание слишком длинное').default(''),
  programs: z.array(agentSetupItemSchema).max(100).default([]),
  skills: z.array(agentSetupItemSchema).max(100).default([]),
  configFiles: z.array(agentSetupItemSchema).max(100).default([]),
  isPublic: z.boolean().default(false),
});

export type AgentSetupInput = z.infer<typeof agentSetupInputSchema>;

export const agentSetupUpdateSchema = agentSetupInputSchema.partial().extend({
  slug: agentSetupSlugSchema.shape.slug,
  pdfAttachmentId: id.nullable().optional(),
});

export type AgentSetupUpdateInput = z.infer<typeof agentSetupUpdateSchema>;

export const agentSetupDeleteSchema = z.object({ slug: agentSetupSlugSchema.shape.slug });

/** Парсинг фильтров списка «Настройки компьютера» (каждое поле — отдельно). */
export function parseAgentSetupListParams(
  params: Record<string, string | string[] | undefined>,
): AgentSetupListInput {
  const single = (key: string): string | undefined => {
    const value = params[key];

    if (Array.isArray(value)) {
      return value[0] ?? undefined;
    }

    return value === '' ? undefined : value;
  };

  const shape = agentSetupListSchema.shape;

  return {
    page: shape.page.catch(1).parse(single('page')),
    pageSize: shape.pageSize.catch(DEFAULT_PAGE_SIZE).parse(single('pageSize')),
    authorId: shape.authorId.catch(undefined).parse(single('authorId')),
    os: shape.os.catch(undefined).parse(single('os')),
    search: shape.search.catch(undefined).parse(single('search')),
    sort: shape.sort.catch('updatedAt').parse(single('sort')),
    order: shape.order.catch('desc').parse(single('order')),
  };
}
