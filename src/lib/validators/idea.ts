import { z } from 'zod';

import { DEFAULT_PAGE_SIZE, TASK_STATUSES } from '@/lib/validators/task';

export const IDEA_SORT_FIELDS = ['updatedAt', 'createdAt', 'title'] as const;
export type IdeaSortField = (typeof IDEA_SORT_FIELDS)[number];

const id = z.string().min(1, 'Некорректный идентификатор').max(40);

export const ideaListSchema = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(DEFAULT_PAGE_SIZE),
  ideaTypeId: id.optional(),
  authorId: id.optional(),
  status: z.enum(TASK_STATUSES).optional(),
  search: z.string().trim().max(200, 'Слишком длинный запрос').optional(),
  sort: z.enum(IDEA_SORT_FIELDS).default('updatedAt'),
  order: z.enum(['asc', 'desc']).default('desc'),
});

export type IdeaListInput = z.infer<typeof ideaListSchema>;

export const ideaExportSchema = ideaListSchema.omit({ page: true, pageSize: true });

export type IdeaExportInput = z.infer<typeof ideaExportSchema>;

export const ideaSlugSchema = z.object({
  slug: z
    .string()
    .min(1)
    .max(120)
    .regex(/^[a-z0-9-]+$/, 'Slug может содержать только латиницу, цифры и дефис'),
});

export const ideaInputSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, 'Наименование не короче 3 символов')
    .max(200, 'Наименование слишком длинное'),
  status: z.enum(TASK_STATUSES).default('DRAFT'),
  description: z.string().trim().max(100_000, 'Описание слишком длинное').default(''),
  ideaTypeId: id.nullable().default(null),
  isPublic: z.boolean().default(false),
});

export type IdeaInput = z.infer<typeof ideaInputSchema>;

export const ideaUpdateSchema = ideaInputSchema.partial().extend({
  slug: ideaSlugSchema.shape.slug,
  pdfAttachmentId: id.nullable().optional(),
});

export type IdeaUpdateInput = z.infer<typeof ideaUpdateSchema>;

export const ideaDeleteSchema = z.object({ slug: ideaSlugSchema.shape.slug });

export const ideaTypeInputSchema = z.object({
  id: id.optional(),
  name: z.string().trim().min(2, 'Название не короче 2 символов').max(100),
  sortOrder: z.coerce.number().int().min(0).max(10_000).default(0),
});

export type IdeaTypeInput = z.infer<typeof ideaTypeInputSchema>;

/** Парсинг фильтров списка идей из query-строки (каждое поле — отдельно). */
export function parseIdeaListParams(
  params: Record<string, string | string[] | undefined>,
): IdeaListInput {
  const single = (key: string): string | undefined => {
    const value = params[key];

    if (Array.isArray(value)) {
      return value[0] ?? undefined;
    }

    return value === '' ? undefined : value;
  };

  const shape = ideaListSchema.shape;

  return {
    page: shape.page.catch(1).parse(single('page')),
    pageSize: shape.pageSize.catch(DEFAULT_PAGE_SIZE).parse(single('pageSize')),
    ideaTypeId: shape.ideaTypeId.catch(undefined).parse(single('ideaTypeId')),
    authorId: shape.authorId.catch(undefined).parse(single('authorId')),
    status: shape.status.catch(undefined).parse(single('status')),
    search: shape.search.catch(undefined).parse(single('search')),
    sort: shape.sort.catch('updatedAt').parse(single('sort')),
    order: shape.order.catch('desc').parse(single('order')),
  };
}
