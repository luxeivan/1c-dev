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

export type AuditLogInfo = {
  id: string;
  entityType: string;
  entityId: string;
  action: string;
  payload: unknown;
  ip: string | null;
  createdAt: Date;
  userName: string | null;
  userEmail: string | null;
};

/** Журнал аудита для админки (§5.4), с фильтрами и пагинацией. */
export async function listAuditLogs(input: {
  page: number;
  pageSize: number;
  entityType?: string;
  action?: string;
  userId?: string;
}): Promise<{ items: AuditLogInfo[]; total: number; page: number; pageSize: number }> {
  const where: Prisma.AuditLogWhereInput = {};

  if (input.entityType !== undefined && input.entityType !== '') {
    where.entityType = input.entityType;
  }

  if (input.action !== undefined) {
    where.action = input.action as AuditAction;
  }

  if (input.userId !== undefined) {
    where.userId = input.userId;
  }

  const [rows, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (input.page - 1) * input.pageSize,
      take: input.pageSize,
      select: {
        id: true,
        entityType: true,
        entityId: true,
        action: true,
        payload: true,
        ip: true,
        createdAt: true,
        user: { select: { name: true, email: true } },
      },
    }),
    prisma.auditLog.count({ where }),
  ]);

  return {
    items: rows.map((row) => ({
      id: row.id,
      entityType: row.entityType,
      entityId: row.entityId,
      action: row.action,
      payload: row.payload,
      ip: row.ip,
      createdAt: row.createdAt,
      userName: row.user?.name ?? null,
      userEmail: row.user?.email ?? null,
    })),
    total,
    page: input.page,
    pageSize: input.pageSize,
  };
}

/** Список типов сущностей в журнале — для фильтра. */
export async function listAuditEntityTypes(): Promise<string[]> {
  const rows = await prisma.auditLog.findMany({
    distinct: ['entityType'],
    select: { entityType: true },
    orderBy: { entityType: 'asc' },
  });

  return rows.map((row) => row.entityType);
}
