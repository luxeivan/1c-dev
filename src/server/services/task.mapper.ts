import type { Prisma, TaskStatus } from '@prisma/client';

import { TASK_STATUS_LABELS } from '@/lib/constants';
import type { TaskLike } from '@/lib/task-types';
import type { TaskListInput, TaskSortField } from '@/lib/validators/task';
import { canEditTask } from '@/server/middleware/rbac';

/**
 * Чистые построители Prisma-запросов для списка разработок.
 * Видимость (гость / пользователь / админ) — AGENTS.md §5.1.
 */

export type Viewer = { id: string; role: 'USER' | 'ADMIN' } | null;

export type TaskFilterInput = Omit<TaskListInput, 'page' | 'pageSize'>;

export function buildTaskWhere(viewer: Viewer, filters: TaskFilterInput): Prisma.TaskWhereInput {
  const where: Prisma.TaskWhereInput = {};

  if (viewer === null) {
    where.deletedAt = null;
    where.isPublic = true;
    where.status = { not: 'DRAFT' };
  } else if (viewer.role !== 'ADMIN') {
    where.deletedAt = null;
  }

  if (filters.status !== undefined) {
    where.status = filters.status;
  }

  if (filters.publicity === 'public') {
    where.isPublic = true;
  } else if (filters.publicity === 'private') {
    where.isPublic = false;
  }

  if (filters.categoryId !== undefined) {
    where.categoryId = filters.categoryId;
  }

  if (filters.tagId !== undefined) {
    where.tags = { some: { tagId: filters.tagId } };
  }

  if (filters.authorId !== undefined) {
    where.authorId = filters.authorId;
  }

  if (filters.areaId !== undefined) {
    // «Содержит выбранную область»: элемент APP_AREA, в последней ревизии которого эта область.
    where.elements = {
      some: {
        deletedAt: null,
        kind: 'APP_AREA',
        revisions: {
          some: { payload: { path: ['applicationAreaId'], equals: filters.areaId } },
        },
      },
    };
  }

  const search = filters.search?.trim();

  if (search !== undefined && search !== '') {
    // ILIKE по названию и тексту активных IDEA/EXTRA_DESC (§6, этап 9).
    where.OR = [
      { title: { contains: search, mode: 'insensitive' } },
      {
        elements: {
          some: {
            deletedAt: null,
            kind: { in: ['IDEA', 'EXTRA_DESC', 'PROMPT'] },
            revisions: {
              some: { payload: { path: ['text'], string_contains: search } },
            },
          },
        },
      },
    ];
  }

  return where;
}

export function buildTaskOrderBy(
  sort: TaskSortField,
  order: 'asc' | 'desc',
): Prisma.TaskOrderByWithRelationInput[] {
  if (sort === 'title') {
    return [{ title: order }, { updatedAt: 'desc' }];
  }

  if (sort === 'status') {
    return [{ status: order }, { updatedAt: 'desc' }];
  }

  return [{ [sort]: order }, { id: 'asc' }];
}

export const TASK_LIST_SELECT = {
  id: true,
  slug: true,
  title: true,
  status: true,
  isPublic: true,
  authorId: true,
  deletedAt: true,
  createdAt: true,
  updatedAt: true,
  author: { select: { id: true, name: true, email: true } },
  category: { select: { id: true, name: true } },
  tags: { select: { tag: { select: { id: true, name: true, slug: true } } } },
  _count: { select: { elements: true } },
} satisfies Prisma.TaskSelect;

export type TaskListRow = Prisma.TaskGetPayload<{ select: typeof TASK_LIST_SELECT }>;

/** Единый формат строки для UI (даты — ISO-строки). */
export type TaskListItem = {
  id: string;
  canEdit: boolean;
  slug: string;
  title: string;
  status: TaskStatus;
  statusLabel: string;
  isPublic: boolean;
  authorName: string;
  authorId: string;
  categoryId: string | null;
  categoryName: string | null;
  tags: { id: string; name: string; slug: string }[];
  elementsCount: number;
  createdAt: string;
  updatedAt: string;
};

export function toTaskListItem(row: TaskListRow, viewer: Viewer = null): TaskListItem {
  return {
    id: row.id,
    canEdit: viewer !== null && canEditTask(viewer, row),
    slug: row.slug,
    title: row.title,
    status: row.status,
    statusLabel: TASK_STATUS_LABELS[row.status],
    isPublic: row.isPublic,
    authorName: row.author.name,
    authorId: row.author.id,
    categoryId: row.category?.id ?? null,
    categoryName: row.category?.name ?? null,
    tags: row.tags.map((item) => item.tag),
    elementsCount: row._count.elements,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export type TaskDetail = TaskListItem & {
  canEdit: boolean;
  ideaId: string | null;
  idea: {
    slug: string;
    title: string;
    isPublic: boolean;
    ideaTypeName: string | null;
  } | null;
  agentSetupId: string | null;
  agentSetup: { slug: string; title: string; isPublic: boolean } | null;
  elements: {
    id: string;
    kind: 'IDEA' | 'PROMPT' | 'RESULT' | 'EXTRA_DESC' | 'APP_AREA';
    text: string | null;
  }[];
};

export function toTaskLike(task: {
  authorId: string;
  isPublic: boolean;
  status: TaskStatus;
  deletedAt: Date | null;
}): TaskLike {
  return {
    authorId: task.authorId,
    isPublic: task.isPublic,
    status: task.status,
    deletedAt: task.deletedAt,
  };
}
