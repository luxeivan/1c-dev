import { describe, expect, it } from 'vitest';

import { slugify, uniqueSlug } from '@/lib/utils/slug';

describe('slugify', () => {
  it('транслитерирует кириллицу', () => {
    expect(slugify('Обработки')).toBe('obrabotki');
  });

  it('приводит пробелы и спецсимволы к дефисам', () => {
    expect(slugify('Загрузка файлов / через агента!')).toBe('zagruzka-faylov-cherez-agenta');
  });

  it('убирает ведущие и хвостовые дефисы', () => {
    expect(slugify('  --Привет--  ')).toBe('privet');
  });

  it('обрезает по maxLength и не оставляет дефис на конце', () => {
    expect(slugify('abcdefghij klmno', { maxLength: 10 })).toBe('abcdefghij');
    expect(slugify('abcdefghi klmno', { maxLength: 10 })).toBe('abcdefghi');
  });

  it('возвращает fallback для пустой строки', () => {
    expect(slugify('!!!')).toBe('item');
  });

  it('сохраняет числа и латиницу', () => {
    expect(slugify('Release 2.0 beta')).toBe('release-2-0-beta');
  });
});

describe('uniqueSlug', () => {
  it('возвращает базовый slug, если он свободен', () => {
    expect(uniqueSlug('Тест', () => false)).toBe('test');
  });

  it('добавляет числовой суффикс при коллизии', () => {
    const taken = new Set(['test', 'test-2']);

    expect(uniqueSlug('Тест', (candidate) => taken.has(candidate))).toBe('test-3');
  });
});
