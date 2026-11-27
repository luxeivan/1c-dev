import { describe, expect, it } from 'vitest';

import { diffLines, summarize } from '@/lib/utils/diff';

describe('diffLines', () => {
  it('одинаковый текст — только equal-строки', () => {
    const result = diffLines('строка 1\nстрока 2', 'строка 1\nстрока 2');

    expect(result.summary).toEqual({ added: 0, removed: 0, unchanged: 2 });
    expect(result.lines.every((line) => line.type === 'equal')).toBe(true);
  });

  it('добавленная строка попадает между общими', () => {
    const result = diffLines('a\nc', 'a\nb\nc');

    expect(result.summary).toEqual({ added: 1, removed: 0, unchanged: 2 });
    expect(result.lines.map((line) => line.type)).toEqual(['equal', 'add', 'equal']);
    expect(result.lines[1]?.text).toBe('b');
    expect(result.lines[1]?.newLine).toBe(2);
    expect(result.lines[1]?.oldLine).toBeNull();
  });

  it('удалённая строка', () => {
    const result = diffLines('a\nb\nc', 'a\nc');

    expect(result.summary).toEqual({ added: 0, removed: 1, unchanged: 2 });
    expect(result.lines[1]).toMatchObject({ type: 'remove', text: 'b', oldLine: 2, newLine: null });
  });

  it('замена строки — remove + add', () => {
    const result = diffLines('Идея: старая', 'Идея: новая');

    expect(result.summary).toEqual({ added: 1, removed: 1, unchanged: 0 });
    expect(result.lines.map((line) => line.type)).toEqual(['remove', 'add']);
  });

  it('учитывает номера строк в обеих версиях', () => {
    const result = diffLines('1\n2', '1\n2\n3');
    const added = result.lines.find((line) => line.type === 'add');

    expect(added).toMatchObject({ newLine: 3, oldLine: null });
  });

  it('нормализует CRLF', () => {
    expect(diffLines('a\r\nb', 'a\nb').summary).toEqual({ added: 0, removed: 0, unchanged: 2 });
  });

  it('пустой текст сравнивается с непустым', () => {
    const result = diffLines('', 'разработка');

    expect(result.summary.added).toBe(1);
    expect(result.lines.at(-1)).toMatchObject({ type: 'add', text: 'разработка' });
  });

  it('большие документы не строят LCS (грубая замена)', () => {
    const before = Array.from({ length: 1600 }, (_v, i) => `old ${String(i)}`).join('\n');
    const after = Array.from({ length: 1600 }, (_v, i) => `new ${String(i)}`).join('\n');

    const result = diffLines(before, after);

    expect(result.summary.removed).toBe(1600);
    expect(result.summary.added).toBe(1600);
  });
});

describe('summarize', () => {
  it('считает типы строк', () => {
    expect(
      summarize([
        { type: 'equal', text: 'a', oldLine: 1, newLine: 1 },
        { type: 'add', text: 'b', oldLine: null, newLine: 2 },
        { type: 'remove', text: 'c', oldLine: 2, newLine: null },
      ]),
    ).toEqual({ added: 1, removed: 1, unchanged: 1 });
  });
});
