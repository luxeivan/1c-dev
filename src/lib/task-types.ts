import type { TaskStatus } from '@prisma/client';

/** Минимальная форма задачи для RBAC-проверок (без Prisma-зависимостей). */
export type TaskLike = {
  authorId: string;
  isPublic: boolean;
  status: TaskStatus;
  deletedAt: Date | null;
};
