import type { Role } from '@prisma/client';

/**
 * Чистые RBAC-правила (AGENTS.md §5.4).
 * Не знают про Prisma/HTTP — поэтому легко покрываются тестами.
 */

export type AuthUser = { id: string; role: Role };

export type TaskAccessShape = {
  authorId: string;
  isPublic: boolean;
  status: string;
  deletedAt: Date | null;
};

export function isAdmin(user: AuthUser | null | undefined): boolean {
  return user?.role === 'ADMIN';
}

/** Гость видит только опубликованные, неудалённые и не-черновики. */
export function isPubliclyVisible(task: TaskAccessShape): boolean {
  return task.isPublic && task.deletedAt === null && task.status !== 'DRAFT';
}

export function canViewTask(user: AuthUser | null | undefined, task: TaskAccessShape): boolean {
  if (user === null || user === undefined) {
    return isPubliclyVisible(task);
  }

  if (isAdmin(user)) {
    return true;
  }

  return task.deletedAt === null;
}

/** Смотреть soft-deleted задачу может только админ. */
export function canRestoreTask(user: AuthUser | null | undefined): boolean {
  return isAdmin(user);
}

export function canCreateTask(user: AuthUser | null | undefined): boolean {
  return user !== null && user !== undefined;
}

export function canEditTask(user: AuthUser | null | undefined, task: TaskAccessShape): boolean {
  if (user === null || user === undefined || task.deletedAt !== null) {
    return false;
  }

  return isAdmin(user) || task.authorId === user.id;
}

export function canDeleteTask(user: AuthUser | null | undefined, task: TaskAccessShape): boolean {
  return canEditTask(user, task);
}

export function canPublishTask(user: AuthUser | null | undefined, task: TaskAccessShape): boolean {
  return canEditTask(user, task);
}

export function canManageUsers(user: AuthUser | null | undefined): boolean {
  return isAdmin(user);
}

export function canManageDirectories(user: AuthUser | null | undefined): boolean {
  return isAdmin(user);
}

/** Пользователь может завести свою область применения (isApproved = false). */
export function canProposeApplicationArea(user: AuthUser | null | undefined): boolean {
  return user !== null && user !== undefined;
}

export function canApproveApplicationArea(user: AuthUser | null | undefined): boolean {
  return isAdmin(user);
}

export function canManageSettings(user: AuthUser | null | undefined): boolean {
  return isAdmin(user);
}

export function canViewAuditLog(user: AuthUser | null | undefined): boolean {
  return isAdmin(user);
}
