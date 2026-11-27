import { z } from 'zod';

export const TASK_STATUSES = ['DRAFT', 'IN_PROGRESS', 'DONE', 'ARCHIVED'] as const;
export type TaskStatusValue = (typeof TASK_STATUSES)[number];

export const TASK_SORT_FIELDS = ['updatedAt', 'createdAt', 'title', 'status'] as const;
export type TaskSortField = (typeof TASK_SORT_FIELDS)[number];

export const PUBLICITY_FILTERS = ['all', 'public', 'private'] as const;
export type PublicityFilter = (typeof PUBLICITY_FILTERS)[number];

export const DEFAULT_PAGE_SIZE = 20;

const id = z.string().min(1, 'Некорректный идентификатор').max(40);

export const taskListSchema = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(DEFAULT_PAGE_SIZE),
  status: z.enum(TASK_STATUSES).optional(),
  publicity: z.enum(PUBLICITY_FILTERS).default('all'),
  categoryId: id.optional(),
  tagId: id.optional(),
  areaId: id.optional(),
  authorId: id.optional(),
  search: z.string().trim().max(200, 'Слишком длинный запрос').optional(),
  sort: z.enum(TASK_SORT_FIELDS).default('updatedAt'),
  order: z.enum(['asc', 'desc']).default('desc'),
});

export type TaskListInput = z.infer<typeof taskListSchema>;

/** Экспорт использует те же фильтры, но без пагинации/сортировки по странице. */
export const taskExportSchema = taskListSchema.omit({ page: true, pageSize: true });

export type TaskExportInput = z.infer<typeof taskExportSchema>;

export const taskSlugSchema = z.object({
  slug: z
    .string()
    .min(1)
    .max(120)
    .regex(/^[a-z0-9-]+$/, 'Slug может содержать только латиницу, цифры и дефис'),
});

export const taskCreateSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, 'Название не короче 3 символов')
    .max(200, 'Название слишком длинное'),
  status: z.enum(TASK_STATUSES).default('DRAFT'),
  isPublic: z.boolean().default(false),
  categoryId: id.nullable().default(null),
  ideaId: id.nullable().default(null),
  agentSetupId: id.nullable().default(null),
  tagIds: z.array(id).max(10, 'Не больше 10 тегов').default([]),
});

export type TaskCreateInput = z.infer<typeof taskCreateSchema>;

export const taskUpdateSchema = z.object({
  slug: taskSlugSchema.shape.slug,
  title: z
    .string()
    .trim()
    .min(3, 'Название не короче 3 символов')
    .max(200, 'Название слишком длинное')
    .optional(),
  status: z.enum(TASK_STATUSES).optional(),
  isPublic: z.boolean().optional(),
  categoryId: id.nullable().optional(),
  ideaId: id.nullable().optional(),
  agentSetupId: id.nullable().optional(),
  tagIds: z.array(id).max(10, 'Не больше 10 тегов').optional(),
});

export type TaskUpdateInput = z.infer<typeof taskUpdateSchema>;

export const taskDeleteSchema = z.object({ slug: taskSlugSchema.shape.slug });

/**
 * Парсинг фильтров из query-строки страницы: каждое поле валидируется отдельно,
 * поэтому одно неверное значение не сбрасывает остальные фильтры.
 */
export function parseTaskListParams(
  params: Record<string, string | string[] | undefined>,
): TaskListInput {
  const single = (key: string): string | undefined => {
    const value = params[key];

    if (Array.isArray(value)) {
      return value[0] ?? undefined;
    }

    return value === '' ? undefined : value;
  };

  const shape = taskListSchema.shape;

  return {
    page: shape.page.catch(1).parse(single('page')),
    pageSize: shape.pageSize.catch(DEFAULT_PAGE_SIZE).parse(single('pageSize')),
    status: shape.status.catch(undefined).parse(single('status')),
    publicity: shape.publicity.catch('all').parse(single('publicity')),
    categoryId: shape.categoryId.catch(undefined).parse(single('categoryId')),
    tagId: shape.tagId.catch(undefined).parse(single('tagId')),
    areaId: shape.areaId.catch(undefined).parse(single('areaId')),
    authorId: shape.authorId.catch(undefined).parse(single('authorId')),
    search: shape.search.catch(undefined).parse(single('search')),
    sort: shape.sort.catch('updatedAt').parse(single('sort')),
    order: shape.order.catch('desc').parse(single('order')),
  };
}
