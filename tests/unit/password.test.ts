import { describe, expect, it } from 'vitest';

import { PASSWORD_HASH_OPTIONS, hashPassword, verifyPassword } from '@/server/auth/password';

describe('hashPassword / verifyPassword', () => {
  it('хеш не совпадает с паролем и стабильно проверяется', async () => {
    const passwordHash = await hashPassword('S3cret-pass');

    expect(passwordHash).not.toBe('S3cret-pass');
    expect(passwordHash.startsWith('$argon2id$')).toBe(true);
    expect(await verifyPassword(passwordHash, 'S3cret-pass')).toBe(true);
  });

  it('два хеша одного пароля различаются (соль)', async () => {
    const first = await hashPassword('same-password');
    const second = await hashPassword('same-password');

    expect(first).not.toBe(second);
    expect(await verifyPassword(second, 'same-password')).toBe(true);
  });

  it('неверный пароль не проходит', async () => {
    const passwordHash = await hashPassword('correct-horse');

    expect(await verifyPassword(passwordHash, 'wrong-horse')).toBe(false);
  });

  it('битый хеш не бросает исключение', async () => {
    expect(await verifyPassword('not-a-hash', 'whatever')).toBe(false);
  });

  it('использует argon2id', () => {
    expect(PASSWORD_HASH_OPTIONS.type).toBe(2);
    expect(PASSWORD_HASH_OPTIONS.memoryCost).toBeGreaterThanOrEqual(19_456);
  });
});
