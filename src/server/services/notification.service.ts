import { prisma } from '@/server/db';

export type NotificationInfo = {
  id: string;
  kind: string;
  payload: unknown;
  isRead: boolean;
  createdAt: Date;
};

export async function listNotifications(
  userId: string,
  limit = 20,
): Promise<{ items: NotificationInfo[]; unread: number }> {
  const [rows, unread] = await Promise.all([
    prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: limit,
      select: { id: true, kind: true, payload: true, isRead: true, createdAt: true },
    }),
    prisma.notification.count({ where: { userId, isRead: false } }),
  ]);

  return { items: rows, unread };
}

export async function markNotificationsRead(
  userId: string,
  ids?: string[],
): Promise<{ updated: number }> {
  const result = await prisma.notification.updateMany({
    where: { userId, isRead: false, ...(ids === undefined ? {} : { id: { in: ids } }) },
    data: { isRead: true },
  });

  return { updated: result.count };
}
