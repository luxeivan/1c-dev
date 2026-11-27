import type { ElementKind, Prisma } from '@prisma/client';
import { TRPCError } from '@trpc/server';

import { logger } from '@/lib/logger';
import { payloadChecksum } from '@/lib/utils/checksum';
import {
  attachmentIdsFrom,
  payloadSchemaFor,
  textFromPayload,
  type ElementSaveInput,
  type ResultPayload,
} from '@/lib/validators/element';
import { prisma } from '@/server/db';
import { AppError } from '@/server/errors';
import { canEditTask, canViewTask } from '@/server/middleware/rbac';
import type { AttachmentInfo } from '@/server/services/attachment.service';
import { loadAttachmentsByIds } from '@/server/services/attachment.service';
import { writeAuditLog } from '@/server/services/audit.service';
import type { ActionUser } from '@/server/services/task.service';

const TASK_ACCESS_SELECT = {
  id: true,
  slug: true,
  authorId: true,
  isPublic: true,
  status: true,
  deletedAt: true,
} satisfies Prisma.TaskSelect;

const REVISION_SELECT = {
  id: true,
  revisionNumber: true,
  payload: true,
  comment: true,
  createdAt: true,
  author: { select: { id: true, name: true } },
} satisfies Prisma.ElementRevisionSelect;

const ELEMENT_LIST_SELECT = {
  id: true,
  kind: true,
  sortOrder: true,
  createdAt: true,
  updatedAt: true,
  _count: { select: { revisions: true } },
  revisions: {
    orderBy: { revisionNumber: 'desc' },
    take: 1,
    select: REVISION_SELECT,
  },
} satisfies Prisma.ElementSelect;

type TaskAccess = Prisma.TaskGetPayload<{ select: typeof TASK_ACCESS_SELECT }>;

/** Элемент + последняя ревизия в том виде, в котором отдаём клиенту. */
export type ElementListItem = {
  id: string;
  kind: ElementKind;
  sortOrder: number;
  revisionCount: number;
  canEdit: boolean;
  /** Файлы результата (только для kind = RESULT). */
  attachments: AttachmentInfo[];
  latest: {
    id: string;
    revisionNumber: number;
    text: string | null;
    payload: unknown;
    comment: string | null;
    createdAt: Date;
    authorName: string;
  } | null;
  createdAt: Date;
  updatedAt: Date;
};

async function loadTask(slug: string): Promise<TaskAccess> {
  const task = await prisma.task.findUnique({ where: { slug }, select: TASK_ACCESS_SELECT });

  if (task === null) {
    throw new AppError('NOT_FOUND', 'Разработка не найдена');
  }

  return task;
}

async function loadTaskForViewer(slug: string, viewer: ActionUser | null): Promise<TaskAccess> {
  const task = await loadTask(slug);

  if (!canViewTask(viewer, task)) {
    throw new AppError('FORBIDDEN', 'Разработка недоступна');
  }

  return task;
}

async function loadElementForViewer(elementId: string, viewer: ActionUser | null) {
  const element = await prisma.element.findUnique({
    where: { id: elementId },
    select: {
      id: true,
      kind: true,
      deletedAt: true,
      task: { select: TASK_ACCESS_SELECT },
    },
  });

  if (element === null) {
    throw new AppError('NOT_FOUND', 'Элемент не найден');
  }

  if (element.deletedAt !== null) {
    throw new AppError('NOT_FOUND', 'Элемент не найден');
  }

  if (!canViewTask(viewer, element.task)) {
    throw new AppError('FORBIDDEN', 'Разработка недоступна');
  }

  return element;
}

function toListItem(
  element: Prisma.ElementGetPayload<{ select: typeof ELEMENT_LIST_SELECT }>,
  viewer: ActionUser | null,
  task: TaskAccess,
  attachments: AttachmentInfo[],
): ElementListItem {
  const latest = element.revisions[0] ?? null;

  return {
    id: element.id,
    kind: element.kind,
    sortOrder: element.sortOrder,
    revisionCount: element._count.revisions,
    canEdit: viewer !== null && canEditTask(viewer, task),
    attachments,
    latest:
      latest === null
        ? null
        : {
            id: latest.id,
            revisionNumber: latest.revisionNumber,
            text: textFromPayload(latest.payload),
            payload: latest.payload,
            comment: latest.comment,
            createdAt: latest.createdAt,
            authorName: latest.author.name,
          },
    createdAt: element.createdAt,
    updatedAt: element.updatedAt,
  };
}

/** Активные элементы разработки с последней ревизией (§4.2). */
export async function listTaskElements(
  slug: string,
  viewer: ActionUser | null,
): Promise<ElementListItem[]> {
  const task = await loadTaskForViewer(slug, viewer);

  const elements = await prisma.element.findMany({
    where: { taskId: task.id, deletedAt: null },
    orderBy: [{ kind: 'asc' }, { sortOrder: 'asc' }, { createdAt: 'asc' }],
    select: ELEMENT_LIST_SELECT,
  });

  const attachmentIds = [
    ...new Set(
      elements
        .filter((element) => element.kind === 'RESULT')
        .flatMap((element) => attachmentIdsFrom(element.revisions[0]?.payload)),
    ),
  ];
  const attachments = await loadAttachmentsByIds('TASK', task.id, attachmentIds);
  const attachmentsById = new Map(attachments.map((item) => [item.id, item]));

  return elements.map((element) => {
    const ids = element.kind === 'RESULT' ? attachmentIdsFrom(element.revisions[0]?.payload) : [];

    return toListItem(
      element,
      viewer,
      task,
      ids
        .map((id) => attachmentsById.get(id))
        .filter((item): item is AttachmentInfo => item !== undefined),
    );
  });
}

export type SaveResult = {
  elementId: string;
  revisionId: string;
  revisionNumber: number;
  changed: boolean;
};

/**
 * Сохраняет новую ревизию элемента (§5.3):
 * - создаёт элемент, если его ещё нет (кроме повторных PROMPT/RESULT/APP_AREA);
 * - если payload не изменился (checksum совпал с последней ревизией) — новую ревизию не создаёт;
 * - номер ревизии = MAX+1 внутри транзакции.
 */
export async function saveElementRevision(
  input: ElementSaveInput,
  user: ActionUser,
): Promise<SaveResult> {
  const task = await loadTask(input.taskSlug);

  if (!canEditTask(user, task)) {
    throw new AppError('FORBIDDEN', 'Нет прав на редактирование разработки');
  }

  const parsed = payloadSchemaFor(input.kind).safeParse(input.payload);

  if (!parsed.success) {
    throw new AppError('VALIDATION', parsed.error.issues[0]?.message ?? 'Некорректный payload');
  }

  if (input.kind === 'RESULT') {
    const ids = [...new Set((parsed.data as ResultPayload).attachmentIds)];

    if (ids.length > 0) {
      const attachments = await loadAttachmentsByIds('TASK', task.id, ids);

      if (attachments.length !== ids.length) {
        throw new AppError('VALIDATION', 'Файлы результата не найдены в этой разработке');
      }
    }
  }

  const payload = parsed.data as Prisma.InputJsonValue;
  const checksum = payloadChecksum(parsed.data);

  // IDEA и EXTRA_DESC — ровно один элемент на разработку (§4.2), остальные создаются заново,
  // если не передан elementId (редактирование существующего промта/результата).
  const existing = await prisma.element.findFirst({
    where:
      input.elementId !== undefined
        ? { id: input.elementId, taskId: task.id, deletedAt: null }
        : input.kind === 'IDEA' || input.kind === 'EXTRA_DESC'
          ? { taskId: task.id, kind: input.kind, deletedAt: null }
          : { id: '__absent__' },
    select: { id: true, kind: true },
  });

  if (input.elementId !== undefined && existing === null) {
    throw new AppError('NOT_FOUND', 'Элемент не найден в этой разработке');
  }

  if (existing !== null && existing.kind !== input.kind) {
    throw new AppError('VALIDATION', 'Вид элемента не совпадает с переданным kind');
  }

  const result = await prisma.$transaction(async (tx) => {
    const elementId =
      existing?.id ??
      (
        await tx.element.create({
          data: {
            taskId: task.id,
            kind: input.kind,
            sortOrder: await nextSortOrder(tx, task.id, input.kind),
          },
          select: { id: true },
        })
      ).id;

    const latest = await tx.elementRevision.findFirst({
      where: { elementId },
      orderBy: { revisionNumber: 'desc' },
      select: { id: true, revisionNumber: true, checksum: true },
    });

    if (latest !== null && latest.checksum === checksum) {
      return {
        elementId,
        revisionId: latest.id,
        revisionNumber: latest.revisionNumber,
        changed: false,
      };
    }

    const revision = await tx.elementRevision.create({
      data: {
        elementId,
        revisionNumber: (latest?.revisionNumber ?? 0) + 1,
        payload,
        checksum,
        comment: input.comment ?? null,
        authorId: user.id,
      },
      select: { id: true, revisionNumber: true },
    });

    await tx.task.update({ where: { id: task.id }, data: { updatedAt: new Date() } });

    return {
      elementId,
      revisionId: revision.id,
      revisionNumber: revision.revisionNumber,
      changed: true,
    };
  });

  if (result.changed) {
    await writeAuditLog({
      userId: user.id,
      entityType: 'ElementRevision',
      entityId: result.revisionId,
      action: existing === null ? 'CREATE' : 'UPDATE',
      payload: { taskSlug: task.slug, kind: input.kind, revisionNumber: result.revisionNumber },
    });
  } else {
    logger.debug(
      { taskSlug: task.slug, kind: input.kind, elementId: result.elementId },
      'Payload не изменился — ревизия не создана',
    );
  }

  return result;
}

async function nextSortOrder(
  tx: Prisma.TransactionClient,
  taskId: string,
  kind: ElementKind,
): Promise<number> {
  const aggregate = await tx.element.aggregate({
    where: { taskId, kind },
    _max: { sortOrder: true },
  });

  return (aggregate._max.sortOrder ?? 0) + 1;
}

/**
 * Soft-delete элемента (§4.2). IDEA и EXTRA_DESC удалять нельзя — их правят ревизиями,
 * иначе нарушается инвариант «один активный элемент».
 */
export async function deleteElement(elementId: string, user: ActionUser): Promise<{ id: string }> {
  const element = await prisma.element.findUnique({
    where: { id: elementId },
    select: {
      id: true,
      kind: true,
      deletedAt: true,
      task: { select: TASK_ACCESS_SELECT },
    },
  });

  if (element === null) {
    throw new AppError('NOT_FOUND', 'Элемент не найден');
  }

  if (element.deletedAt !== null) {
    return { id: element.id };
  }

  if (!canEditTask(user, element.task)) {
    throw new AppError('FORBIDDEN', 'Нет прав на редактирование разработки');
  }

  if (element.kind === 'IDEA' || element.kind === 'EXTRA_DESC') {
    throw new AppError('VALIDATION', 'Идею и доп. описание нельзя удалить — измените их');
  }

  await prisma.element.update({ where: { id: element.id }, data: { deletedAt: new Date() } });

  await writeAuditLog({
    userId: user.id,
    entityType: 'Element',
    entityId: element.id,
    action: 'DELETE',
    payload: { taskSlug: element.task.slug, kind: element.kind },
  });

  return { id: element.id };
}

export type RevisionItem = {
  id: string;
  revisionNumber: number;
  text: string | null;
  payload: unknown;
  comment: string | null;
  createdAt: Date;
  authorId: string;
  authorName: string;
};

/** История ревизий элемента (§5.3) — от новых к старым. */
export async function elementHistory(
  elementId: string,
  viewer: ActionUser | null,
): Promise<{ elementId: string; kind: ElementKind; revisions: RevisionItem[] }> {
  const element = await loadElementForViewer(elementId, viewer);
  const revisions = await prisma.elementRevision.findMany({
    where: { elementId },
    orderBy: { revisionNumber: 'desc' },
    select: REVISION_SELECT,
  });

  return {
    elementId,
    kind: element.kind,
    revisions: revisions.map((revision) => ({
      id: revision.id,
      revisionNumber: revision.revisionNumber,
      text: textFromPayload(revision.payload),
      payload: revision.payload,
      comment: revision.comment,
      createdAt: revision.createdAt,
      authorId: revision.author.id,
      authorName: revision.author.name,
    })),
  };
}

/** Ревизии для diff: обе должны принадлежать элементу. */
export async function loadRevisionsForDiff(
  elementId: string,
  from: number,
  to: number,
  viewer: ActionUser | null,
): Promise<{ from: RevisionItem; to: RevisionItem }> {
  await loadElementForViewer(elementId, viewer);

  const revisions = await prisma.elementRevision.findMany({
    where: { elementId, revisionNumber: { in: [from, to] } },
    select: REVISION_SELECT,
  });

  const fromRevision = revisions.find((revision) => revision.revisionNumber === from);
  const toRevision = revisions.find((revision) => revision.revisionNumber === to);

  if (fromRevision === undefined || toRevision === undefined) {
    throw new TRPCError({ code: 'NOT_FOUND', message: 'Ревизия не найдена' });
  }

  const map = (revision: (typeof revisions)[number]): RevisionItem => ({
    id: revision.id,
    revisionNumber: revision.revisionNumber,
    text: textFromPayload(revision.payload),
    payload: revision.payload,
    comment: revision.comment,
    createdAt: revision.createdAt,
    authorId: revision.author.id,
    authorName: revision.author.name,
  });

  return { from: map(fromRevision), to: map(toRevision) };
}
