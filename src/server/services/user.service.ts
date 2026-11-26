import type { Prisma, Role } from '@prisma/client';

import type { RegisterInput } from '@/lib/validators/auth';
import { hashPassword, verifyPassword } from '@/server/auth/password';
import { prisma } from '@/server/db';
import { AppError } from '@/server/errors';
import { writeAuditLog } from '@/server/services/audit.service';

export type RegisteredUser = {
  id: string;
  email: string;
  name: string;
  role: Role;
};

/** Минимальные зависимости — позволяют тестировать регистрацию без БД. */
export type RegisterDeps = {
  findUserByEmail: (email: string) => Promise<{ id: string } | null>;
  createUser: (data: {
    name: string;
    email: string;
    passwordHash: string;
  }) => Promise<RegisteredUser>;
  hash: (password: string) => Promise<string>;
};

export function createPrismaRegisterDeps(): RegisterDeps {
  return {
    findUserByEmail: (email) => prisma.user.findUnique({ where: { email }, select: { id: true } }),
    createUser: (data) =>
      prisma.user.create({
        data: { ...data, role: 'USER' },
        select: { id: true, email: true, name: true, role: true },
      }),
    hash: hashPassword,
  };
}

/**
 * Регистрация нового пользователя (роль USER).
 * Бросает AppError('EMAIL_TAKEN'), если email уже занят (включая soft-deleted).
 */
export async function registerUser(
  input: RegisterInput,
  deps: RegisterDeps = createPrismaRegisterDeps(),
): Promise<RegisteredUser> {
  const email = input.email.trim().toLowerCase();
  const existing = await deps.findUserByEmail(email);

  if (existing !== null) {
    throw new AppError('EMAIL_TAKEN', 'Пользователь с таким email уже существует');
  }

  const passwordHash = await deps.hash(input.password);

  return deps.createUser({
    name: input.name.trim(),
    email,
    passwordHash,
  });
}

export type AdminUserInfo = {
  id: string;
  email: string;
  name: string;
  role: Role;
  isActive: boolean;
  createdAt: Date;
  deletedAt: Date | null;
  taskCount: number;
};

export type AdminUserListResult = {
  items: AdminUserInfo[];
  total: number;
  page: number;
  pageSize: number;
};

/** Список пользователей для админки (§5.4). */
export async function listUsers(input: {
  page: number;
  pageSize: number;
  search?: string;
  role?: Role;
  state: 'all' | 'active' | 'inactive' | 'deleted';
}): Promise<AdminUserListResult> {
  const where: Prisma.UserWhereInput = {};

  if (input.role !== undefined) {
    where.role = input.role;
  }

  if (input.state === 'active') {
    where.isActive = true;
    where.deletedAt = null;
  } else if (input.state === 'inactive') {
    where.isActive = false;
    where.deletedAt = null;
  } else if (input.state === 'deleted') {
    where.deletedAt = { not: null };
  }

  if (input.search !== undefined && input.search !== '') {
    where.OR = [
      { email: { contains: input.search, mode: 'insensitive' } },
      { name: { contains: input.search, mode: 'insensitive' } },
    ];
  }

  const [rows, total] = await Promise.all([
    prisma.user.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (input.page - 1) * input.pageSize,
      take: input.pageSize,
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        isActive: true,
        createdAt: true,
        deletedAt: true,
        _count: { select: { tasks: true } },
      },
    }),
    prisma.user.count({ where }),
  ]);

  return {
    items: rows.map((row) => ({
      id: row.id,
      email: row.email,
      name: row.name,
      role: row.role,
      isActive: row.isActive,
      createdAt: row.createdAt,
      deletedAt: row.deletedAt,
      taskCount: row._count.tasks,
    })),
    total,
    page: input.page,
    pageSize: input.pageSize,
  };
}

/** Смена роли. Нельзя снять роль с самого себя и остаться без администраторов. */
export async function setUserRole(
  userId: string,
  role: Role,
  actor: { id: string; role: Role },
): Promise<{ id: string; role: Role }> {
  if (actor.id === userId && role !== 'ADMIN') {
    throw new AppError('VALIDATION', 'Нельзя снять роль администратора с себя');
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, role: true },
  });

  if (user === null) {
    throw new AppError('NOT_FOUND', 'Пользователь не найден');
  }

  if (user.role === 'ADMIN' && role === 'USER') {
    const admins = await prisma.user.count({
      where: { role: 'ADMIN', isActive: true, deletedAt: null },
    });

    if (admins <= 1) {
      throw new AppError('VALIDATION', 'Нельзя оставить систему без администраторов');
    }
  }

  const updated = await prisma.user.update({
    where: { id: userId },
    data: { role },
    select: { id: true, role: true },
  });

  await writeAuditLog({
    userId: actor.id,
    entityType: 'User',
    entityId: updated.id,
    action: 'UPDATE',
    payload: { field: 'role', from: user.role, to: role },
  });

  return updated;
}

/** Блокировка/разблокировка пользователя. */
export async function setUserActive(
  userId: string,
  isActive: boolean,
  actor: { id: string; role: Role },
): Promise<{ id: string; isActive: boolean }> {
  if (actor.id === userId && !isActive) {
    throw new AppError('VALIDATION', 'Нельзя заблокировать самого себя');
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, isActive: true },
  });

  if (user === null) {
    throw new AppError('NOT_FOUND', 'Пользователь не найден');
  }

  const updated = await prisma.user.update({
    where: { id: userId },
    data: { isActive },
    select: { id: true, isActive: true },
  });

  await writeAuditLog({
    userId: actor.id,
    entityType: 'User',
    entityId: updated.id,
    action: 'UPDATE',
    payload: { field: 'isActive', from: user.isActive, to: isActive },
  });

  return updated;
}

/** Смена собственного пароля (§5.2): проверяем текущий, пишем аудит. */
export async function changePassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
): Promise<{ ok: true }> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, passwordHash: true, deletedAt: true },
  });

  if (user === null) {
    throw new AppError('NOT_FOUND', 'Пользователь не найден');
  }

  if (user.deletedAt !== null) {
    throw new AppError('NOT_FOUND', 'Пользователь не найден');
  }

  const valid = await verifyPassword(user.passwordHash, currentPassword);

  if (!valid) {
    throw new AppError('INVALID_CREDENTIALS', 'Текущий пароль указан неверно');
  }

  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash: await hashPassword(newPassword) },
  });

  await writeAuditLog({
    userId,
    entityType: 'User',
    entityId: userId,
    action: 'UPDATE',
    payload: { field: 'passwordHash' },
  });

  return { ok: true };
}
