import type { ApplicationArea } from '@prisma/client';

import { logger } from '@/lib/logger';
import { slugify, uniqueSlug } from '@/lib/utils/slug';
import { prisma } from '@/server/db';
import { AppError } from '@/server/errors';
import { writeAuditLog } from '@/server/services/audit.service';
import type { ActionUser } from '@/server/services/task.service';

export type ApplicationAreaInfo = {
  id: string;
  name: string;
  slug: string;
  isApproved: boolean;
};

function toInfo(area: ApplicationArea): ApplicationAreaInfo {
  return { id: area.id, name: area.name, slug: area.slug, isApproved: area.isApproved };
}

/** Подтверждённые области + собственные pending (§4.2). */
export async function listApplicationAreas(
  viewer: ActionUser | null,
): Promise<ApplicationAreaInfo[]> {
  const areas = await prisma.applicationArea.findMany({
    where:
      viewer === null
        ? { isApproved: true }
        : { OR: [{ isApproved: true }, { createdById: viewer.id }] },
    orderBy: [{ isApproved: 'desc' }, { name: 'asc' }],
  });

  return areas.map(toInfo);
}

/**
 * Пользователь создаёт свою область применения — она попадает в список как pending
 * и подтверждается администратором (этап 8).
 */
export async function createApplicationArea(
  name: string,
  user: ActionUser,
): Promise<ApplicationAreaInfo> {
  const trimmed = name.trim();

  if (trimmed.length < 2) {
    throw new AppError('VALIDATION', 'Название области слишком короткое');
  }

  const base = slugify(trimmed);
  const existing = await prisma.applicationArea.findMany({
    where: { slug: { startsWith: base } },
    select: { slug: true },
  });
  const taken = new Set(existing.map((area) => area.slug));
  const slug = uniqueSlug(trimmed, (candidate) => taken.has(candidate));

  if (taken.has(base) && slug === base) {
    throw new AppError('VALIDATION', 'Такая область уже есть');
  }

  const area = await prisma.applicationArea.create({
    data: { name: trimmed, slug, createdById: user.id, isApproved: false },
  });

  logger.info({ areaId: area.id, userId: user.id }, 'Создана область применения (pending)');

  await writeAuditLog({
    userId: user.id,
    entityType: 'ApplicationArea',
    entityId: area.id,
    action: 'CREATE',
    payload: { name: area.name, isApproved: area.isApproved },
  });

  return toInfo(area);
}

export type AdminApplicationAreaInfo = ApplicationAreaInfo & {
  createdById: string;
  createdAt: Date;
  /** Сколько разработок используют область (по последним ревизиям элементов APP_AREA). */
  usageCount: number;
};

/**
 * Использование областей в разработках: элемент APP_AREA + его последняя ревизия.
 * Возвращает карту «id области → количество разработок».
 */
async function countAreaUsage(): Promise<Map<string, number>> {
  const elements = await prisma.element.findMany({
    where: { kind: 'APP_AREA', deletedAt: null },
    select: {
      taskId: true,
      revisions: { orderBy: { revisionNumber: 'desc' }, take: 1, select: { payload: true } },
    },
  });

  const usage = new Map<string, number>();

  for (const element of elements) {
    const payload = element.revisions[0]?.payload;

    if (payload === null || typeof payload !== 'object' || Array.isArray(payload)) {
      continue;
    }

    const areaId = (payload as { applicationAreaId?: unknown }).applicationAreaId;

    if (typeof areaId !== 'string' || areaId === '') {
      continue;
    }

    usage.set(areaId, (usage.get(areaId) ?? 0) + 1);
  }

  return usage;
}

/** Все области (включая pending) — для админки. */
export async function listAreasForAdmin(): Promise<AdminApplicationAreaInfo[]> {
  const [areas, usage] = await Promise.all([
    prisma.applicationArea.findMany({ orderBy: [{ isApproved: 'asc' }, { name: 'asc' }] }),
    countAreaUsage(),
  ]);

  return areas.map((area) => ({
    id: area.id,
    name: area.name,
    slug: area.slug,
    isApproved: area.isApproved,
    createdAt: area.createdAt,
    createdById: area.createdById,
    usageCount: usage.get(area.id) ?? 0,
  }));
}

/** Подтверждение/отклонение пользовательской области (§5.4). */
export async function reviewApplicationArea(
  id: string,
  isApproved: boolean,
  actor: ActionUser,
): Promise<ApplicationAreaInfo> {
  const area = await prisma.applicationArea.findUnique({ where: { id } });

  if (area === null) {
    throw new AppError('NOT_FOUND', 'Область применения не найдена');
  }

  const updated = await prisma.applicationArea.update({
    where: { id },
    data: { isApproved },
  });

  await writeAuditLog({
    userId: actor.id,
    entityType: 'ApplicationArea',
    entityId: updated.id,
    action: isApproved ? 'PUBLISH' : 'UNPUBLISH',
    payload: { name: updated.name, isApproved },
  });

  return toInfo(updated);
}

/**
 * Создание/переименование области администратором (§5.4).
 * Новая область сразу подтверждена; slug пересчитывается только при смене названия.
 */
export async function saveApplicationArea(
  input: { id?: string; name: string; isApproved?: boolean },
  actor: ActionUser,
): Promise<ApplicationAreaInfo> {
  const name = input.name.trim();

  if (name.length < 2) {
    throw new AppError('VALIDATION', 'Название области слишком короткое');
  }

  const existing =
    input.id === undefined
      ? null
      : await prisma.applicationArea.findUnique({ where: { id: input.id } });

  if (input.id !== undefined && existing === null) {
    throw new AppError('NOT_FOUND', 'Область применения не найдена');
  }

  const clash = await prisma.applicationArea.findUnique({ where: { name }, select: { id: true } });

  if (clash !== null && clash.id !== input.id) {
    throw new AppError('VALIDATION', 'Область с таким названием уже есть');
  }

  if (existing === null) {
    const all = await prisma.applicationArea.findMany({ select: { slug: true } });
    const taken = new Set(all.map((area) => area.slug));
    const slug = uniqueSlug(slugify(name) || 'area', (candidate) => taken.has(candidate));

    const created = await prisma.applicationArea.create({
      data: {
        name,
        slug,
        createdById: actor.id,
        isApproved: input.isApproved ?? true,
      },
    });

    await writeAuditLog({
      userId: actor.id,
      entityType: 'ApplicationArea',
      entityId: created.id,
      action: 'CREATE',
      payload: { name: created.name, byAdmin: true },
    });

    return toInfo(created);
  }

  const data: { name: string; slug?: string; isApproved?: boolean } = { name };

  if (existing.name !== name) {
    const all = await prisma.applicationArea.findMany({
      where: { id: { not: existing.id } },
      select: { slug: true },
    });
    const taken = new Set(all.map((area) => area.slug));

    data.slug = uniqueSlug(slugify(name) || 'area', (candidate) => taken.has(candidate));
  }

  if (input.isApproved !== undefined) {
    data.isApproved = input.isApproved;
  }

  const updated = await prisma.applicationArea.update({ where: { id: existing.id }, data });

  await writeAuditLog({
    userId: actor.id,
    entityType: 'ApplicationArea',
    entityId: updated.id,
    action: 'UPDATE',
    payload: { name: updated.name, slug: updated.slug, isApproved: updated.isApproved },
  });

  return toInfo(updated);
}

/** Удаление области: запрещено, если она используется в разработках (§5.4). */
export async function deleteApplicationArea(
  id: string,
  actor: ActionUser,
): Promise<{ id: string }> {
  const area = await prisma.applicationArea.findUnique({
    where: { id },
    select: { id: true, name: true },
  });

  if (area === null) {
    throw new AppError('NOT_FOUND', 'Область применения не найдена');
  }

  const usage = await countAreaUsage();
  const used = usage.get(area.id) ?? 0;

  if (used > 0) {
    throw new AppError(
      'VALIDATION',
      `Область используется в ${String(used)} разработках — удаление запрещено`,
    );
  }

  await prisma.applicationArea.delete({ where: { id: area.id } });

  await writeAuditLog({
    userId: actor.id,
    entityType: 'ApplicationArea',
    entityId: area.id,
    action: 'DELETE',
    payload: { name: area.name },
  });

  return { id: area.id };
}
