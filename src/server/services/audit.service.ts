import type { AuditAction, Prisma } from '@prisma/client';

import { logger } from '@/lib/logger';
import { prisma } from '@/server/db';

type AuditEntry = {
  userId?: string | null;
  entityType: string;
  entityId: string;
  action: AuditAction;
  payload?: Prisma.InputJsonValue;
  ip?: string | null;
};

/**
 * Запись в аудит. Аудит не должен ломать бизнес-операцию:
 * ошибка записи логируется и проглатывается.
 */
export async function writeAuditLog(entry: AuditEntry): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        userId: entry.userId ?? null,
        entityType: entry.entityType,
        entityId: entry.entityId,
        action: entry.action,
        payload: entry.payload,
        ip: entry.ip ?? null,
      },
    });
  } catch (error) {
    logger.warn(
      { err: error, action: entry.action, entity: entry.entityType },
      'Не удалось записать аудит',
    );
  }
}
