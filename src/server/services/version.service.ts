import type { Prisma } from '@prisma/client';

import {
  diffVersionItems,
  type VersionDiffEntry,
  type VersionItemSnapshot,
} from '@/lib/utils/version-diff';
import type { VersionCreateInput } from '@/lib/validators/version';
import { prisma } from '@/server/db';
import { AppError } from '@/server/errors';
import { canEditTask, canViewTask } from '@/server/middleware/rbac';
import { writeAuditLog } from '@/server/services/audit.service';
import type { ActionUser } from '@/server/services/task.service';

const TASK_ACCESS_SELECT = {
  id: true,
  slug: true,
  authorId: true,
  isPublic: true,
  status: true,
  deletedAt: true,
  currentVersionId: true,
} as const;

export type VersionListItem = {
  id: string;
  versionNumber: number;
  label: string | null;
  comment: string | null;
  isDraft: boolean;
  isCurrent: boolean;
  authorName: string;
  createdAt: Date;
  itemCount: number;
};

export type VersionItemInfo = VersionItemSnapshot & { revisionId: string };

export type VersionDetail = VersionListItem & {
  taskSlug: string;
  items: VersionItemInfo[];
};

const VERSION_ITEM_SELECT = {
  elementId: true,
  elementRevisionId: true,
  element: { select: { kind: true } },
  elementRevision: {
    select: {
      revisionNumber: true,
      payload: true,
      createdAt: true,
      author: { select: { name: true } },
    },
  },
} satisfies Prisma.TaskVersionItemSelect;

const VERSION_LIST_SELECT = {
  id: true,
  versionNumber: true,
  label: true,
  comment: true,
  isDraft: true,
  createdAt: true,
  author: { select: { name: true } },
  _count: { select: { items: true } },
} satisfies Prisma.TaskVersionSelect;

type VersionRow = Prisma.TaskVersionGetPayload<{ select: typeof VERSION_LIST_SELECT }>;

async function loadTask(slug: string) {
  const task = await prisma.task.findUnique({ where: { slug }, select: TASK_ACCESS_SELECT });

  if (task === null) {
    throw new AppError('NOT_FOUND', 'Разработка не найдена');
  }

  return task;
}

async function loadTaskForEdit(slug: string, user: ActionUser) {
  const task = await loadTask(slug);

  if (!canEditTask(user, task)) {
    throw new AppError('FORBIDDEN', 'Нет прав на изменение версий разработки');
  }

  return task;
}

function toListItem(row: VersionRow, currentVersionId: string | null): VersionListItem {
  return {
    id: row.id,
    versionNumber: row.versionNumber,
    label: row.label,
    comment: row.comment,
    isDraft: row.isDraft,
    isCurrent: row.id === currentVersionId,
    authorName: row.author.name,
    createdAt: row.createdAt,
    itemCount: row._count.items,
  };
}

export async function listVersions(
  taskSlug: string,
  viewer: ActionUser | null,
): Promise<VersionListItem[]> {
  const task = await loadTask(taskSlug);

  if (!canViewTask(viewer, task)) {
    throw new AppError('FORBIDDEN', 'Разработка недоступна');
  }

  const versions = await prisma.taskVersion.findMany({
    where: { taskId: task.id },
    orderBy: { versionNumber: 'desc' },
    select: VERSION_LIST_SELECT,
  });

  return versions.map((row) => toListItem(row, task.currentVersionId));
}

export async function versionById(
  versionId: string,
  viewer: ActionUser | null,
): Promise<VersionDetail> {
  const version = await prisma.taskVersion.findUnique({
    where: { id: versionId },
    select: {
      ...VERSION_LIST_SELECT,
      task: { select: TASK_ACCESS_SELECT },
      items: { select: VERSION_ITEM_SELECT },
    },
  });

  if (version === null) {
    throw new AppError('NOT_FOUND', 'Версия не найдена');
  }

  if (!canViewTask(viewer, version.task)) {
    throw new AppError('FORBIDDEN', 'Разработка недоступна');
  }

  return {
    ...toListItem(version, version.task.currentVersionId),
    taskSlug: version.task.slug,
    items: version.items.map((item) => ({
      elementId: item.elementId,
      revisionId: item.elementRevisionId,
      kind: item.element.kind,
      revisionNumber: item.elementRevision.revisionNumber,
      payload: item.elementRevision.payload,
      authorName: item.elementRevision.author.name,
      createdAt: item.elementRevision.createdAt.toISOString(),
    })),
  };
}

/** Проверяет, что элементы и их ревизии принадлежат разработке; возвращает id ревизий. */
async function resolveItems(taskId: string, items: VersionCreateInput['items']) {
  const rows = await prisma.element.findMany({
    where: { id: { in: items.map((item) => item.elementId) }, taskId },
    select: {
      id: true,
      revisions: { select: { id: true, revisionNumber: true } },
    },
  });

  const byElement = new Map(rows.map((row) => [row.id, row]));

  return items.map((item) => {
    const element = byElement.get(item.elementId);

    if (element === undefined) {
      throw new AppError('VALIDATION', 'Элемент не принадлежит разработке');
    }

    const revision = element.revisions.find((rev) => rev.revisionNumber === item.revisionNumber);

    if (revision === undefined) {
      throw new AppError('VALIDATION', `Ревизия v${String(item.revisionNumber)} не найдена`);
    }

    return { elementId: element.id, elementRevisionId: revision.id };
  });
}

/** Ручной релиз разработки (§5.3): снимок выбранных ревизий. */
export async function createVersion(
  input: VersionCreateInput,
  user: ActionUser,
): Promise<VersionDetail> {
  const task = await loadTaskForEdit(input.taskSlug, user);
  const items = await resolveItems(task.id, input.items);

  const version = await prisma.$transaction(async (tx) => {
    const latest = await tx.taskVersion.findFirst({
      where: { taskId: task.id },
      orderBy: { versionNumber: 'desc' },
      select: { versionNumber: true },
    });

    const created = await tx.taskVersion.create({
      data: {
        taskId: task.id,
        versionNumber: (latest?.versionNumber ?? 0) + 1,
        label: input.label ?? null,
        comment: input.comment ?? null,
        isDraft: input.isDraft,
        authorId: user.id,
        items: {
          create: items.map((item) => ({
            elementId: item.elementId,
            elementRevisionId: item.elementRevisionId,
          })),
        },
      },
      select: { id: true },
    });

    if (!input.isDraft) {
      await tx.task.update({
        where: { id: task.id },
        data: { currentVersionId: created.id, updatedAt: new Date() },
      });
    }

    return created;
  });

  await writeAuditLog({
    userId: user.id,
    entityType: 'TaskVersion',
    entityId: version.id,
    action: 'VERSION_CREATE',
    payload: { taskSlug: task.slug, isDraft: input.isDraft, items: items.length },
  });

  return versionById(version.id, user);
}

async function loadDraftVersion(versionId: string, user: ActionUser) {
  const version = await prisma.taskVersion.findUnique({
    where: { id: versionId },
    select: {
      id: true,
      isDraft: true,
      versionNumber: true,
      task: { select: TASK_ACCESS_SELECT },
    },
  });

  if (version === null) {
    throw new AppError('NOT_FOUND', 'Версия не найдена');
  }

  if (!canEditTask(user, version.task)) {
    throw new AppError('FORBIDDEN', 'Нет прав на изменение версии');
  }

  if (!version.isDraft) {
    throw new AppError('VALIDATION', 'Опубликованную версию изменить нельзя');
  }

  return version;
}

/** Правка черновика: label/comment/состав элементов. */
export async function updateVersion(
  input: {
    versionId: string;
    label?: string;
    comment?: string;
    items?: VersionCreateInput['items'];
  },
  user: ActionUser,
): Promise<VersionDetail> {
  const version = await loadDraftVersion(input.versionId, user);
  const items = input.items === undefined ? null : await resolveItems(version.task.id, input.items);

  await prisma.$transaction(async (tx) => {
    await tx.taskVersion.update({
      where: { id: version.id },
      data: {
        ...(input.label === undefined ? {} : { label: input.label === '' ? null : input.label }),
        ...(input.comment === undefined
          ? {}
          : { comment: input.comment === '' ? null : input.comment }),
      },
    });

    if (items !== null) {
      await tx.taskVersionItem.deleteMany({ where: { taskVersionId: version.id } });
      await tx.taskVersionItem.createMany({
        data: items.map((item) => ({
          taskVersionId: version.id,
          elementId: item.elementId,
          elementRevisionId: item.elementRevisionId,
        })),
      });
    }
  });

  await writeAuditLog({
    userId: user.id,
    entityType: 'TaskVersion',
    entityId: version.id,
    action: 'UPDATE',
    payload: { taskSlug: version.task.slug },
  });

  return versionById(version.id, user);
}

/** Публикация черновика: версия становится текущей. */
export async function publishVersion(versionId: string, user: ActionUser): Promise<VersionDetail> {
  const version = await loadDraftVersion(versionId, user);

  await prisma.$transaction([
    prisma.taskVersion.update({ where: { id: version.id }, data: { isDraft: false } }),
    prisma.task.update({
      where: { id: version.task.id },
      data: { currentVersionId: version.id, updatedAt: new Date() },
    }),
  ]);

  await writeAuditLog({
    userId: user.id,
    entityType: 'TaskVersion',
    entityId: version.id,
    action: 'VERSION_CREATE',
    payload: { taskSlug: version.task.slug, published: true },
  });

  return versionById(version.id, user);
}

/**
 * Откат на версию N (§5.3): создаются новые ревизии с содержимым из снимка,
 * `Task.currentVersionId` переключается на версию. История не перезаписывается.
 */
export async function rollbackToVersion(
  versionId: string,
  user: ActionUser,
): Promise<{ versionId: string; createdRevisions: number }> {
  const version = await prisma.taskVersion.findUnique({
    where: { id: versionId },
    select: {
      id: true,
      isDraft: true,
      versionNumber: true,
      task: { select: TASK_ACCESS_SELECT },
      items: {
        select: {
          elementId: true,
          elementRevision: { select: { payload: true, checksum: true } },
        },
      },
    },
  });

  if (version === null) {
    throw new AppError('NOT_FOUND', 'Версия не найдена');
  }

  if (!canEditTask(user, version.task)) {
    throw new AppError('FORBIDDEN', 'Нет прав на откат версии');
  }

  if (version.isDraft) {
    throw new AppError('VALIDATION', 'Сначала опубликуйте версию');
  }

  await prisma.$transaction(async (tx) => {
    for (const item of version.items) {
      const latest = await tx.elementRevision.findFirst({
        where: { elementId: item.elementId },
        orderBy: { revisionNumber: 'desc' },
        select: { revisionNumber: true },
      });

      await tx.elementRevision.create({
        data: {
          elementId: item.elementId,
          revisionNumber: (latest?.revisionNumber ?? 0) + 1,
          payload: item.elementRevision.payload as Prisma.InputJsonValue,
          checksum: item.elementRevision.checksum,
          comment: `Откат к версии v${String(version.versionNumber)}`,
          authorId: user.id,
        },
      });

      await tx.element.update({
        where: { id: item.elementId },
        data: { deletedAt: null },
      });
    }

    await tx.task.update({
      where: { id: version.task.id },
      data: { currentVersionId: version.id, updatedAt: new Date() },
    });
  });

  await writeAuditLog({
    userId: user.id,
    entityType: 'TaskVersion',
    entityId: version.id,
    action: 'VERSION_ROLLBACK',
    payload: {
      taskSlug: version.task.slug,
      versionNumber: version.versionNumber,
      items: version.items.length,
    },
  });

  return { versionId: version.id, createdRevisions: version.items.length };
}

/** Diff двух опубликованных версий (§4.3 п.6). */
export async function diffVersions(
  fromVersionId: string,
  toVersionId: string,
  viewer: ActionUser | null,
): Promise<{
  from: { id: string; versionNumber: number; label: string | null };
  to: { id: string; versionNumber: number; label: string | null };
  entries: VersionDiffEntry[];
}> {
  const from = await versionById(fromVersionId, viewer);
  const to = await versionById(toVersionId, viewer);

  if (from.taskSlug !== to.taskSlug) {
    throw new AppError('VALIDATION', 'Версии относятся к разным разработкам');
  }

  return {
    from: { id: from.id, versionNumber: from.versionNumber, label: from.label },
    to: { id: to.id, versionNumber: to.versionNumber, label: to.label },
    entries: diffVersionItems(from.items, to.items),
  };
}
