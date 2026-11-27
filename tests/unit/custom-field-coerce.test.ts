import { describe, expect, it } from 'vitest';

import { coerceValue, type CustomFieldInfo } from '@/server/services/customField.service';

function field(overrides: Partial<CustomFieldInfo> = {}): CustomFieldInfo {
  return {
    entityType: 'TASK' as const,
    id: 'f1',
    name: 'Поле',
    slug: 'pole',
    type: 'TEXT',
    options: [],
    isRequired: false,
    sortOrder: 0,
    ...overrides,
  };
}

describe('coerceValue', () => {
  it('TEXT обрезает пробелы и пустую строку превращает в null', () => {
    expect(coerceValue(field(), '  привет  ')).toEqual({ ok: true, value: 'привет' });
    expect(coerceValue(field(), '   ')).toEqual({ ok: true, value: null });
  });

  it('NUMBER принимает число и строку с запятой', () => {
    expect(coerceValue(field({ type: 'NUMBER' }), 42)).toEqual({ ok: true, value: 42 });
    expect(coerceValue(field({ type: 'NUMBER' }), '3,5')).toEqual({ ok: true, value: 3.5 });
    expect(coerceValue(field({ type: 'NUMBER' }), 'abc')).toMatchObject({ ok: false });
    expect(coerceValue(field({ type: 'NUMBER' }), {})).toMatchObject({ ok: false });
  });

  it('DATE требует формат ГГГГ-ММ-ДД', () => {
    expect(coerceValue(field({ type: 'DATE' }), '2026-01-15')).toEqual({
      ok: true,
      value: '2026-01-15',
    });
    expect(coerceValue(field({ type: 'DATE' }), '15.01.2026')).toMatchObject({ ok: false });
    expect(coerceValue(field({ type: 'DATE' }), '2026-13-40')).toMatchObject({ ok: false });
  });

  it('SELECT проверяет значение по options', () => {
    const select = field({ type: 'SELECT', options: ['A', 'B'] });

    expect(coerceValue(select, 'A')).toEqual({ ok: true, value: 'A' });
    expect(coerceValue(select, 'C')).toMatchObject({ ok: false });
  });

  it('BOOLEAN принимает только булево', () => {
    expect(coerceValue(field({ type: 'BOOLEAN' }), true)).toEqual({ ok: true, value: true });
    expect(coerceValue(field({ type: 'BOOLEAN' }), 'true')).toMatchObject({ ok: false });
  });

  it('обязательное поле не может быть пустым', () => {
    expect(coerceValue(field({ isRequired: true }), '')).toMatchObject({ ok: false });
    expect(coerceValue(field({ isRequired: true, type: 'BOOLEAN' }), null)).toMatchObject({
      ok: false,
    });
  });

  it('необязательное пустое значение удаляется (null)', () => {
    expect(coerceValue(field({ type: 'SELECT', options: ['A'] }), '')).toEqual({
      ok: true,
      value: null,
    });
  });
});
