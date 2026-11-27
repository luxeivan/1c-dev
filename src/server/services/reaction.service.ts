import { prisma } from '@/server/db';
import { AppError } from '@/server/errors';
import { requireEntityForView, type EntityKindValue } from '@/server/services/entity-access';
import type { ActionUser } from '@/server/services/task.service';

/**
 * Лайки и просмотры объектов каталога (пост-MVP).
 * Лайк — только авторизованные, одна реакция на пользователя.
 * Просмотр — только авторизованные, одна запись на пользователя+объект,
 * повторный заход обновляет время просмотра.
 */

export type ReactionSummary = {
  likesCount: number;
  likedByMe: boolean;
  viewsCount: number;
};

export type ViewerInfo = {
  name: string;
  viewedAt: Date;
};

export async function getReactionSummary(
  entityType: EntityKindValue,
  entitySlug: string,
  viewer: ActionUser | null,
): Promise<ReactionSummary> {
  const entity = await requireEntityForView(entityType, entitySlug, viewer);

  const [likesCount, viewsCount, mine] = await Promise.all([
    prisma.like.count({ where: { entityType, entityId: entity.id } }),
    prisma.view.count({ where: { entityType, entityId: entity.id } }),
    viewer === null
      ? Promise.resolve(0)
      : prisma.like.count({
          where: { entityType, entityId: entity.id, userId: viewer.id },
        }),
  ]);

  return { likesCount, likedByMe: mine > 0, viewsCount };
}

/** Поставить/снять лайк (toggle). */
export async function toggleEntityLike(
  entityType: EntityKindValue,
  entitySlug: string,
  user: ActionUser,
): Promise<{ likesCount: number; liked: boolean }> {
  const entity = await requireEntityForView(entityType, entitySlug, user);

  const existing = await prisma.like.findUnique({
    where: {
      userId_entityType_entityId: { userId: user.id, entityType, entityId: entity.id },
    },
    select: { id: true },
  });

  if (existing === null) {
    await prisma.like.create({
      data: { userId: user.id, entityType, entityId: entity.id },
    });
  } else {
    await prisma.like.delete({ where: { id: existing.id } });
  }

  const likesCount = await prisma.like.count({ where: { entityType, entityId: entity.id } });

  return { likesCount, liked: existing === null };
}

/** Зафиксировать просмотр: одна запись на пользователя, повтор — обновление времени. */
export async function recordEntityView(
  entityType: EntityKindValue,
  entitySlug: string,
  user: ActionUser,
): Promise<{ viewsCount: number }> {
  const entity = await requireEntityForView(entityType, entitySlug, user);

  await prisma.view.upsert({
    where: {
      userId_entityType_entityId: { userId: user.id, entityType, entityId: entity.id },
    },
    create: { userId: user.id, entityType, entityId: entity.id },
    update: { viewedAt: new Date() },
  });

  const viewsCount = await prisma.view.count({ where: { entityType, entityId: entity.id } });

  return { viewsCount };
}

/** Кто и когда смотрел объект (журнал просмотров). */
export async function listEntityViewers(
  entityType: EntityKindValue,
  entitySlug: string,
  viewer: ActionUser,
): Promise<ViewerInfo[]> {
  const entity = await requireEntityForView(entityType, entitySlug, viewer);

  const rows = await prisma.view.findMany({
    where: { entityType, entityId: entity.id },
    orderBy: { viewedAt: 'desc' },
    take: 200,
    select: { viewedAt: true, user: { select: { name: true } } },
  });

  return rows.map((row) => ({ name: row.user.name, viewedAt: row.viewedAt }));
}

/** Резюме для списка (без проверки доступа — вызывающий уже отфильтровал строки). */
export async function getLikesCount(
  entityType: EntityKindValue,
  entityId: string,
): Promise<number> {
  return prisma.like.count({ where: { entityType, entityId } });
}

export function ensureKnownEntityType(value: string): EntityKindValue {
  if (value !== 'TASK' && value !== 'IDEA' && value !== 'AGENT_SETUP') {
    throw new AppError('VALIDATION', 'Неизвестный тип сущности');
  }

  return value;
}
