import type { Prisma } from '@prisma/client';
import { TRPCError } from '@trpc/server';

import { TASK_STATUS_LABELS } from '@/lib/constants';
import { slugify, uniqueSlug } from '@/lib/utils/slug';
import type { TaskCreateInput, TaskListInput, TaskUpdateInput } from '@/lib/validators/task';
import { prisma } from '@/server/db';
import { AppError } from '@/server/errors';
import { canEditTask, canViewTask, isAdmin } from '@/server/middleware/rbac';
import { writeAuditLog } from '@/server/services/audit.service';
import { buildTaskOrderBy, buildTaskWhere } from '@/server/services/task.mapper';

export type ActionUser = { id: string; role: 'USER' | 'ADMIN' };

const TASK_DETAIL_SELECT = {
  id: true,
  slug: true,
  title: true,
  status: true,
  isPublic: true,
  authorId: true,
  ideaId: true,
  agentSetupId: true,
  deletedAt: true,
  createdAt: true,
  updatedAt: true,
  author: { select: { id: true, name: true, email: true } },
  category: { select: { id: true, name: true } },
  idea: {
    select: {
      slug: true,
      title: true,
      isPublic: true,
      ideaType: { select: { name: true } },
    },
  },
  agentSetup: { select: { slug: true, title: true, isPublic: true } },
  tags: { select: { tag: { select: { id: true, name: true, slug: true } } } },
  _count: { select: { elements: true } },
  elements: {
    where: { deletedAt: null },
    orderBy: { sortOrder: 'asc' },
    select: {
      id: true,
      kind: true,
      revisions: {
        orderBy: { revisionNumber: 'desc' },
        take: 1,
        select: { payload: true },
      },
    },
  },
} satisfies Prisma.TaskSelect;

export async function findTaskBySlug(slug: string) {
  return prisma.task.findUnique({ where: { slug }, select: TASK_DETAIL_SELECT });
}

export type TaskRecord = NonNullable<Awaited<ReturnType<typeof findTaskBySlug>>>;

function payloadText(payload: Prisma.JsonValue): string | null {
  if (payload === null || typeof payload !== 'object' || Array.isArray(payload)) {
    return null;
  }

  const text = (payload as { text?: unknown }).text;

  return typeof text === 'string' ? text : null;
}

/** Детальная карточка разработки с проверкой видимости (§5.1). */
export async function getTaskForViewer(
  slug: string,
  viewer: ActionUser | null,
): Promise<TaskRecord> {
  const task = await findTaskBySlug(slug);

  if (task === null) {
    throw new TRPCError({ code: 'NOT_FOUND', message: 'Разработка не найдена' });
  }

  if (!canViewTask(viewer, task)) {
    throw new TRPCError({ code: 'FORBIDDEN', message: 'Разработка недоступна' });
  }

  return task;
}

/** Уникальный slug из названия: одна выборка кандидатов + суффикс при коллизии. */
export async function generateTaskSlug(title: string): Promise<string> {
  const base = slugify(title);
  const existing = await prisma.task.findMany({
    where: { slug: { startsWith: base } },
    select: { slug: true },
  });
  const taken = new Set(existing.map((item) => item.slug));

  return uniqueSlug(title, (candidate) => taken.has(candidate));
}

export async function createTask(input: TaskCreateInput, author: ActionUser) {
  const slug = await generateTaskSlug(input.title);

  const task = await prisma.task.create({
    data: {
      slug,
      title: input.title,
      status: input.status,
      isPublic: input.isPublic,
      authorId: author.id,
      categoryId: input.categoryId,
      ideaId: input.ideaId,
      agentSetupId: input.agentSetupId,
      tags: {
        create: input.tagIds.map((tagId) => ({ tag: { connect: { id: tagId } } })),
      },
    },
    select: { id: true, slug: true, title: true, isPublic: true, status: true },
  });

  await writeAuditLog({
    userId: author.id,
    entityType: 'Task',
    entityId: task.id,
    action: 'CREATE',
    payload: { slug: task.slug, isPublic: task.isPublic, status: task.status },
  });

  if (input.isPublic) {
    await writeAuditLog({
      userId: author.id,
      entityType: 'Task',
      entityId: task.id,
      action: 'PUBLISH',
      payload: { slug: task.slug },
    });
  }

  return task;
}

export async function updateTask(input: TaskUpdateInput, user: ActionUser) {
  const task = await prisma.task.findUnique({
    where: { slug: input.slug },
    select: {
      id: true,
      slug: true,
      authorId: true,
      isPublic: true,
      status: true,
      deletedAt: true,
    },
  });

  if (task === null) {
    throw new AppError('NOT_FOUND', 'Разработка не найдена');
  }

  if (!canEditTask(user, task)) {
    throw new AppError('FORBIDDEN', 'Нет прав на редактирование разработки');
  }

  const data: Prisma.TaskUpdateInput = {};

  if (input.title !== undefined) {
    data.title = input.title;
  }

  if (input.status !== undefined) {
    data.status = input.status;
  }

  if (input.isPublic !== undefined) {
    data.isPublic = input.isPublic;
  }

  if (input.categoryId !== undefined) {
    data.category =
      input.categoryId === null ? { disconnect: true } : { connect: { id: input.categoryId } };
  }

  if (input.ideaId !== undefined) {
    data.idea = input.ideaId === null ? { disconnect: true } : { connect: { id: input.ideaId } };
  }

  if (input.agentSetupId !== undefined) {
    data.agentSetup =
      input.agentSetupId === null ? { disconnect: true } : { connect: { id: input.agentSetupId } };
  }

  if (input.tagIds !== undefined) {
    data.tags = {
      deleteMany: {},
      create: input.tagIds.map((tagId) => ({ tag: { connect: { id: tagId } } })),
    };
  }

  const updated = await prisma.task.update({
    where: { id: task.id },
    data,
    select: { id: true, slug: true, isPublic: true, status: true, authorId: true },
  });

  const changedFields = (
    ['title', 'status', 'isPublic', 'categoryId', 'ideaId', 'agentSetupId', 'tagIds'] as const
  ).filter((field) => input[field] !== undefined);

  await writeAuditLog({
    userId: user.id,
    entityType: 'Task',
    entityId: updated.id,
    action: 'UPDATE',
    payload: { slug: updated.slug, fields: changedFields },
  });

  if (input.isPublic !== undefined && input.isPublic !== task.isPublic) {
    await setPublicitySideEffects({ task: updated, actor: user, isPublic: input.isPublic });
  }

  return updated;
}

async function setPublicitySideEffects(params: {
  task: { id: string; slug: string; authorId: string };
  actor: ActionUser;
  isPublic: boolean;
}): Promise<void> {
  const { task, actor, isPublic } = params;

  await writeAuditLog({
    userId: actor.id,
    entityType: 'Task',
    entityId: task.id,
    action: isPublic ? 'PUBLISH' : 'UNPUBLISH',
    payload: { slug: task.slug, byAdmin: isAdmin(actor) },
  });

  // Автор узнаёт об изменении публичности, если действие сделал другой человек.
  if (actor.id !== task.authorId) {
    await prisma.notification.create({
      data: {
        userId: task.authorId,
        kind: isPublic ? 'TASK_PUBLISHED' : 'TASK_UNPUBLISHED',
        payload: { taskId: task.id, slug: task.slug, byUserId: actor.id },
      },
    });
  }
}

export async function softDeleteTask(slug: string, user: ActionUser) {
  const task = await prisma.task.findUnique({
    where: { slug },
    select: { id: true, slug: true, authorId: true, isPublic: true, status: true, deletedAt: true },
  });

  if (task === null) {
    throw new AppError('NOT_FOUND', 'Разработка не найдена');
  }

  if (task.deletedAt !== null) {
    return { id: task.id, slug: task.slug };
  }

  if (!canEditTask(user, task)) {
    throw new AppError('FORBIDDEN', 'Нет прав на удаление разработки');
  }

  const updated = await prisma.task.update({
    where: { id: task.id },
    data: { deletedAt: new Date() },
    select: { id: true, slug: true },
  });

  await writeAuditLog({
    userId: user.id,
    entityType: 'Task',
    entityId: updated.id,
    action: 'DELETE',
    payload: { slug: updated.slug },
  });

  return updated;
}

export async function restoreTask(slug: string, user: ActionUser) {
  if (!isAdmin(user)) {
    throw new AppError('FORBIDDEN', 'Восстановление доступно только администратору');
  }

  const task = await prisma.task.findUnique({
    where: { slug },
    select: { id: true, slug: true, deletedAt: true },
  });

  if (task === null) {
    throw new AppError('NOT_FOUND', 'Разработка не найдена');
  }

  const updated = await prisma.task.update({
    where: { id: task.id },
    data: { deletedAt: null },
    select: { id: true, slug: true },
  });

  await writeAuditLog({
    userId: user.id,
    entityType: 'Task',
    entityId: updated.id,
    action: 'RESTORE',
    payload: { slug: updated.slug },
  });

  return updated;
}

export { payloadText };

/** Строка экспорта (§6, §5.1): те же фильтры и видимость, что у списка. */
export type TaskExportRow = {
  title: string;
  status: string;
  isPublic: boolean;
  authorName: string;
  categoryName: string;
  tags: string;
  idea: string;
  extraDesc: string;
  elementsCount: number;
  createdAt: Date;
  updatedAt: Date;
  url: string;
};

const TASK_EXPORT_SELECT = {
  title: true,
  status: true,
  isPublic: true,
  slug: true,
  createdAt: true,
  updatedAt: true,
  author: { select: { name: true } },
  category: { select: { name: true } },
  tags: { select: { tag: { select: { name: true } } } },
  _count: { select: { elements: true } },
  elements: {
    where: { deletedAt: null, kind: { in: ['IDEA', 'EXTRA_DESC'] } },
    select: {
      kind: true,
      revisions: {
        orderBy: { revisionNumber: 'desc' },
        take: 1,
        select: { payload: true },
      },
    },
  },
} satisfies Prisma.TaskSelect;

/** Данные для Excel-экспорта (лимит 5000 строк — защита от гигантских выгрузок). */
export async function listTasksForExport(
  viewer: { id: string; role: 'USER' | 'ADMIN' } | null,
  filters: TaskListInput,
  baseUrl: string,
): Promise<TaskExportRow[]> {
  const rows = await prisma.task.findMany({
    where: buildTaskWhere(viewer, filters),
    orderBy: buildTaskOrderBy(filters.sort, filters.order),
    take: 5000,
    select: TASK_EXPORT_SELECT,
  });

  return rows.map((row) => {
    const textOf = (kind: 'IDEA' | 'EXTRA_DESC'): string => {
      const element = row.elements.find((item) => item.kind === kind);

      return element === undefined
        ? ''
        : (payloadText(element.revisions[0]?.payload ?? null) ?? '');
    };

    return {
      title: row.title,
      status: TASK_STATUS_LABELS[row.status],
      isPublic: row.isPublic,
      authorName: row.author.name,
      categoryName: row.category?.name ?? '',
      tags: row.tags.map((item) => item.tag.name).join(', '),
      idea: textOf('IDEA'),
      extraDesc: textOf('EXTRA_DESC'),
      elementsCount: row._count.elements,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      url: `${baseUrl}/developments/${row.slug}`,
    };
  });
}

/** Авторы, у которых есть видимые разработки — для фильтра по автору (§6). */
export async function listTaskAuthors(
  viewer: { id: string; role: 'USER' | 'ADMIN' } | null,
): Promise<{ id: string; name: string; tasksCount: number }[]> {
  const grouped = await prisma.task.groupBy({
    by: ['authorId'],
    where: buildTaskWhere(viewer, { publicity: 'all', sort: 'updatedAt', order: 'desc' }),
    _count: { _all: true },
    orderBy: { _count: { authorId: 'desc' } },
  });

  if (grouped.length === 0) {
    return [];
  }

  const users = await prisma.user.findMany({
    where: { id: { in: grouped.map((row) => row.authorId) } },
    select: { id: true, name: true },
  });
  const nameById = new Map(users.map((user) => [user.id, user.name]));

  return grouped
    .map((row) => ({
      id: row.authorId,
      name: nameById.get(row.authorId) ?? 'Без имени',
      tasksCount: row._count._all,
    }))
    .sort((a, b) => a.name.localeCompare(b.name, 'ru'));
}
