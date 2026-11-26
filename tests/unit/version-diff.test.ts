import { describe, expect, it } from 'vitest';

import { contentOf, diffVersionItems, type VersionItemSnapshot } from '@/lib/utils/version-diff';

function snap(overrides: Partial<VersionItemSnapshot> = {}): VersionItemSnapshot {
  return {
    elementId: 'e1',
    kind: 'IDEA',
    revisionNumber: 1,
    payload: { text: 'старый текст' },
    authorName: 'Автор',
    createdAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('contentOf', () => {
  it('для текстовых видов возвращает текст', () => {
    expect(contentOf('IDEA', { text: 'привет' })).toBe('привет');
    expect(contentOf('PROMPT', { text: '' })).toBe('');
  });

  it('для RESULT сравнивает состав файлов без учёта порядка', () => {
    const a = contentOf('RESULT', { attachmentIds: ['b', 'a'] });
    const b = contentOf('RESULT', { attachmentIds: ['a', 'b'] });

    expect(a).toBe(b);
  });

  it('для APP_AREA возвращает id области', () => {
    expect(contentOf('APP_AREA', { applicationAreaId: 'area-1' })).toBe('area-1');
    expect(contentOf('APP_AREA', {})).toBe('');
  });
});

describe('diffVersionItems', () => {
  it('определяет добавленные и удалённые элементы', () => {
    const entries = diffVersionItems(
      [snap({ elementId: 'e1' })],
      [snap({ elementId: 'e2', kind: 'PROMPT', payload: { text: 'новый' } })],
    );

    expect(entries.map((entry) => entry.type).sort()).toEqual(['added', 'removed']);
  });

  it('помечает изменённый текст и считает строки', () => {
    const entries = diffVersionItems(
      [snap({ payload: { text: 'строка 1\nстрока 2' } })],
      [snap({ revisionNumber: 2, payload: { text: 'строка 1\nстрока 2 изменена' } })],
    );

    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({ type: 'changed', kind: 'IDEA' });

    if (entries[0]?.type !== 'changed') {
      throw new Error('ожидался изменённый элемент');
    }

    expect(entries[0].summary.added).toBe(1);
    expect(entries[0].summary.removed).toBe(1);
    expect(entries[0].lines.length).toBeGreaterThan(0);
  });

  it('одинаковое содержимое — unchanged', () => {
    const entries = diffVersionItems([snap()], [snap({ revisionNumber: 3 })]);

    expect(entries[0]?.type).toBe('unchanged');
  });

  it('для RESULT строковый diff не строится, но изменение фиксируется', () => {
    const entries = diffVersionItems(
      [snap({ kind: 'RESULT', payload: { attachmentIds: ['a'] } })],
      [snap({ kind: 'RESULT', payload: { attachmentIds: ['a', 'b'] } })],
    );

    expect(entries[0]).toMatchObject({ type: 'changed', kind: 'RESULT' });

    if (entries[0]?.type !== 'changed') {
      throw new Error('ожидался изменённый элемент');
    }

    expect(entries[0].lines).toEqual([]);
  });

  it('элементы только во второй версии считаются добавленными', () => {
    const entries = diffVersionItems([], [snap(), snap({ elementId: 'e2', kind: 'EXTRA_DESC' })]);

    expect(entries.every((entry) => entry.type === 'added')).toBe(true);
    expect(entries).toHaveLength(2);
  });
});
