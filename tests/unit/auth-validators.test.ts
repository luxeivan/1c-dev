import { describe, expect, it } from 'vitest';

import { loginSchema, registerSchema } from '@/lib/validators/auth';

describe('registerSchema', () => {
  it('принимает корректные данные и нормализует email', () => {
    const parsed = registerSchema.parse({
      name: '  Иван ',
      email: '  Ivan@Example.COM ',
      password: 'password123',
    });

    expect(parsed).toEqual({
      name: 'Иван',
      email: 'ivan@example.com',
      password: 'password123',
    });
  });

  it('отклоняет короткий пароль', () => {
    const result = registerSchema.safeParse({ name: 'Иван', email: 'a@b.ru', password: 'short' });

    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toContain('8');
  });

  it('отклоняет короткое имя и некорректный email', () => {
    expect(
      registerSchema.safeParse({ name: 'И', email: 'a@b.ru', password: 'password123' }).success,
    ).toBe(false);
    expect(
      registerSchema.safeParse({ name: 'Иван', email: 'not-an-email', password: 'password123' })
        .success,
    ).toBe(false);
  });
});

describe('loginSchema', () => {
  it('приводит email к нижнему регистру', () => {
    expect(loginSchema.parse({ email: ' USER@Mail.RU ', password: 'x' }).email).toBe(
      'user@mail.ru',
    );
  });

  it('требует пароль', () => {
    expect(loginSchema.safeParse({ email: 'a@b.ru', password: '' }).success).toBe(false);
  });
});
