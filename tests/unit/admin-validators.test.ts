import { describe, expect, it } from 'vitest';

import {
  adminSetActiveSchema,
  adminSetRoleSchema,
  adminTaskListSchema,
  adminUserListSchema,
  auditListSchema,
  categoryInputSchema,
  customFieldInputSchema,
  settingsSchema,
  tagInputSchema,
} from '@/lib/validators/admin';
import { passwordChangeSchema } from '@/lib/validators/auth';

describe('adminUserListSchema', () => {
  it('подставляет пагинацию и состояние', () => {
    expect(adminUserListSchema.parse({})).toEqual({ page: 1, pageSize: 20, state: 'all' });
  });

  it('не принимает неизвестный статус', () => {
    expect(adminUserListSchema.safeParse({ state: 'banned' }).success).toBe(false);
  });
});

describe('admin role/active schemas', () => {
  it('проверяет роль', () => {
    expect(adminSetRoleSchema.parse({ userId: 'u1', role: 'ADMIN' }).role).toBe('ADMIN');
    expect(adminSetRoleSchema.safeParse({ userId: 'u1', role: 'OWNER' }).success).toBe(false);
  });

  it('требует boolean для активности', () => {
    expect(adminSetActiveSchema.safeParse({ userId: 'u1', isActive: 'yes' }).success).toBe(false);
    expect(adminSetActiveSchema.parse({ userId: 'u1', isActive: false }).isActive).toBe(false);
  });
});

describe('adminTaskListSchema', () => {
  it('по умолчанию показывает все разработки', () => {
    expect(adminTaskListSchema.parse({}).deleted).toBe('all');
  });

  it('ограничивает поисковый запрос', () => {
    expect(adminTaskListSchema.safeParse({ search: 'x'.repeat(121) }).success).toBe(false);
  });
});

describe('справочники', () => {
  it('категория: имя, порядок и slug-совместимый родитель', () => {
    expect(categoryInputSchema.parse({ name: '  Отчёты  ', sortOrder: '5' })).toEqual({
      name: 'Отчёты',
      sortOrder: 5,
    });
    expect(categoryInputSchema.safeParse({ name: 'a' }).success).toBe(false);
  });

  it('тег: не длиннее 60 символов', () => {
    expect(tagInputSchema.safeParse({ name: 'x'.repeat(61) }).success).toBe(false);
  });
});

describe('customFieldInputSchema', () => {
  const base = { name: 'Платформа', type: 'TEXT' as const };

  it('запрещает варианты для не-SELECT типов', () => {
    const result = customFieldInputSchema.safeParse({ ...base, options: ['a'] });

    expect(result.success).toBe(false);
  });

  it('требует варианты для SELECT', () => {
    const result = customFieldInputSchema.safeParse({ name: 'Платформа', type: 'SELECT' });

    expect(result.success).toBe(false);
  });

  it('принимает SELECT с вариантами', () => {
    const parsed = customFieldInputSchema.parse({
      name: 'Платформа',
      type: 'SELECT',
      options: ['8.3', '8.3.24'],
      isRequired: true,
    });

    expect(parsed.options).toEqual(['8.3', '8.3.24']);
    expect(parsed.isRequired).toBe(true);
  });
});

describe('settingsSchema', () => {
  it('нормализует расширения', () => {
    const parsed = settingsSchema.parse({
      maxUploadSizeMb: '100',
      allowedExtensions: ['ZIP', 'pdf'],
    });

    expect(parsed.allowedExtensions).toEqual(['zip', 'pdf']);
  });

  it('не принимает расширение с точкой и пустой список', () => {
    expect(
      settingsSchema.safeParse({ maxUploadSizeMb: 100, allowedExtensions: ['.zip'] }).success,
    ).toBe(false);
    expect(settingsSchema.safeParse({ maxUploadSizeMb: 100, allowedExtensions: [] }).success).toBe(
      false,
    );
  });
});

describe('auditListSchema', () => {
  it('ограничивает действие списком AuditAction', () => {
    expect(auditListSchema.parse({ action: 'VERSION_ROLLBACK' }).action).toBe('VERSION_ROLLBACK');
    expect(auditListSchema.safeParse({ action: 'HACK' }).success).toBe(false);
  });
});

describe('passwordChangeSchema', () => {
  const valid = {
    currentPassword: 'old-password',
    newPassword: 'new-password-1',
    confirmPassword: 'new-password-1',
  };

  it('принимает корректную смену', () => {
    expect(passwordChangeSchema.safeParse(valid).success).toBe(true);
  });

  it('требует совпадения паролей', () => {
    expect(
      passwordChangeSchema.safeParse({ ...valid, confirmPassword: 'other-password' }).success,
    ).toBe(false);
  });

  it('требует отличия от текущего и минимальной длины', () => {
    expect(
      passwordChangeSchema.safeParse({
        ...valid,
        newPassword: 'old-password',
        confirmPassword: 'old-password',
      }).success,
    ).toBe(false);
    expect(
      passwordChangeSchema.safeParse({ ...valid, newPassword: 'short', confirmPassword: 'short' })
        .success,
    ).toBe(false);
  });
});
