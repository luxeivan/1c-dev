import type { TaskStatus } from '@prisma/client';

import { prisma } from '@/server/db';
import { AppError } from '@/server/errors';
import { isAdmin } from '@/server/middleware/rbac';
import type { ActionUser } from '@/server/services/task.service';

/**
 * Общий слой доступа к «каталожным» сущностям (разработка, идея, настройки компьютера).
 * Позволяет вложениям, комментариям, лайкам и доп. полям работать с любой из них.
 */

export const ENTITY_KINDS = ['TASK', 'IDEA', 'AGENT_SETUP'] as const;
export type EntityKindValue = (typeof ENTITY_KINDS)[number];

export const ENTITY_KIND_LABELS: Record<EntityKindValue, string> = {
  TASK: 'Разработка',
  IDEA: 'Идея',
  AGENT_SETUP: 'Настройки компьютера',
};

export type EntityRecord = {
  id: string;
  slug: string;
  title: string;
  authorId: string;
  isPublic: boolean;
  status?: TaskStatus;
  deletedAt: Date | null;
};

const TASK_SELECT = {
  id: true,
  slug: true,
  title: true,
  authorId: true,
  isPublic: true,
  status: true,
  deletedAt: true,
} as const;

const IDEA_SELECT = {
  id: true,
  slug: true,
  title: true,
  authorId: true,
  isPublic: true,
  deletedAt: true,
} as const;

const AGENT_SETUP_SELECT = {
  id: true,
  slug: true,
  title: true,
  authorId: true,
  isPublic: true,
  deletedAt: true,
} as const;

/** Видимость по §5.1, расширенная на идеи: у идеи нет статуса «Черновик». */
function isVisible(viewer: ActionUser | null, record: EntityRecord): boolean {
  if (record.deletedAt !== null) {
    return viewer !== null && isAdmin(viewer);
  }

  if (viewer === null) {
    return record.isPublic && record.status !== 'DRAFT';
  }

  return true;
}

export async function findEntityBySlug(
  kind: EntityKindValue,
  slug: string,
): Promise<EntityRecord | null> {
  if (kind === 'TASK') {
    return prisma.task.findUnique({ where: { slug }, select: TASK_SELECT });
  }

  if (kind === 'IDEA') {
    return prisma.idea.findUnique({ where: { slug }, select: IDEA_SELECT });
  }

  if (kind === 'AGENT_SETUP') {
    return prisma.agentSetup.findUnique({ where: { slug }, select: AGENT_SETUP_SELECT });
  }

  return null;
}

export async function findEntityById(
  kind: EntityKindValue,
  id: string,
): Promise<EntityRecord | null> {
  if (kind === 'TASK') {
    return prisma.task.findUnique({ where: { id }, select: TASK_SELECT });
  }

  if (kind === 'IDEA') {
    return prisma.idea.findUnique({ where: { id }, select: IDEA_SELECT });
  }

  if (kind === 'AGENT_SETUP') {
    return prisma.agentSetup.findUnique({ where: { id }, select: AGENT_SETUP_SELECT });
  }

  return null;
}

function notFound(kind: EntityKindValue): AppError {
  return new AppError('NOT_FOUND', `${ENTITY_KIND_LABELS[kind]} не найдена`);
}

/** Сущность, доступная на просмотр указанному зрителю (гость — `null`). */
export async function requireEntityForView(
  kind: EntityKindValue,
  slug: string,
  viewer: ActionUser | null,
): Promise<EntityRecord> {
  const entity = await findEntityBySlug(kind, slug);

  if (entity === null) {
    throw notFound(kind);
  }

  if (!isVisible(viewer, entity)) {
    throw new AppError('FORBIDDEN', `${ENTITY_KIND_LABELS[kind]} недоступна`);
  }

  return entity;
}

/** Сущность, которую пользователь может менять: автор или админ. */
export async function requireEntityForEdit(
  kind: EntityKindValue,
  slug: string,
  user: ActionUser,
): Promise<EntityRecord> {
  const entity = await requireEntityForView(kind, slug, user);

  if (!isAdmin(user) && entity.authorId !== user.id) {
    throw new AppError('FORBIDDEN', `Нет прав на изменение: ${ENTITY_KIND_LABELS[kind]}`);
  }

  return entity;
}

/** Проверка, что зритель видит сущность, найденную по id (используется для файлов). */
export function canViewEntity(viewer: ActionUser | null, entity: EntityRecord): boolean {
  return isVisible(viewer, entity);
}
