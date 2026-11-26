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
