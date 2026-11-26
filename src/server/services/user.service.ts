import type { Role } from '@prisma/client';

import type { RegisterInput } from '@/lib/validators/auth';
import { hashPassword } from '@/server/auth/password';
import { prisma } from '@/server/db';
import { AppError } from '@/server/errors';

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
