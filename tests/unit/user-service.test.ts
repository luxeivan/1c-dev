import { describe, expect, it, vi } from 'vitest';

import { AppError } from '@/server/errors';
import { registerUser, type RegisterDeps } from '@/server/services/user.service';

type Deps = {
  [K in keyof RegisterDeps]: ReturnType<typeof vi.fn<RegisterDeps[K]>>;
};

function createDeps(overrides: Partial<RegisterDeps> = {}): Deps {
  const deps: Deps = {
    findUserByEmail: vi.fn<RegisterDeps['findUserByEmail']>(() => Promise.resolve(null)),
    createUser: vi.fn<RegisterDeps['createUser']>((data) =>
      Promise.resolve({
        id: 'user-1',
        email: data.email,
        name: data.name,
        role: 'USER' as const,
      }),
    ),
    hash: vi.fn<RegisterDeps['hash']>((password) => Promise.resolve(`hashed:${password}`)),
  };

  return { ...deps, ...overrides } as Deps;
}

describe('registerUser', () => {
  it('создаёт пользователя с хешем пароля и ролью USER', async () => {
    const deps = createDeps();

    const user = await registerUser(
      { name: ' Иван ', email: 'IVAN@Example.com ', password: 'password123' },
      deps,
    );

    expect(user.role).toBe('USER');
    expect(deps.findUserByEmail).toHaveBeenCalledWith('ivan@example.com');
    expect(deps.hash).toHaveBeenCalledWith('password123');
    expect(deps.createUser).toHaveBeenCalledWith({
      name: 'Иван',
      email: 'ivan@example.com',
      passwordHash: 'hashed:password123',
    });
  });

  it('падает с EMAIL_TAKEN, если email занят, и не хеширует пароль', async () => {
    const deps = createDeps({ findUserByEmail: vi.fn(() => Promise.resolve({ id: 'existing' })) });

    await expect(
      registerUser({ name: 'Иван', email: 'ivan@example.com', password: 'password123' }, deps),
    ).rejects.toBeInstanceOf(AppError);

    expect(deps.hash).not.toHaveBeenCalled();
    expect(deps.createUser).not.toHaveBeenCalled();
  });

  it('AppError несёт код EMAIL_TAKEN и http 409', async () => {
    const deps = createDeps({ findUserByEmail: vi.fn(() => Promise.resolve({ id: 'existing' })) });

    try {
      await registerUser({ name: 'Иван', email: 'a@b.ru', password: 'password123' }, deps);
      expect.unreachable('должна была быть ошибка');
    } catch (error) {
      expect(error).toBeInstanceOf(AppError);
      expect((error as AppError).code).toBe('EMAIL_TAKEN');
      expect((error as AppError).httpStatus).toBe(409);
    }
  });
});
