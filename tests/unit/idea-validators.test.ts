import { describe, expect, it } from 'vitest';

import {
  ideaExportSchema,
  ideaInputSchema,
  ideaListSchema,
  parseIdeaListParams,
} from '@/lib/validators/idea';

const defaults = ideaListSchema.parse({});

describe('ideaListSchema', () => {
  it('подставляет значения по умолчанию', () => {
    expect(defaults).toEqual({
      page: 1,
      pageSize: 20,
      sort: 'updatedAt',
      order: 'desc',
    });
  });

  it('ограничивает размер страницы', () => {
    expect(ideaListSchema.safeParse({ pageSize: 1000 }).success).toBe(false);
  });

  it('экспорт не содержит пагинации', () => {
    const parsed = ideaExportSchema.parse({ page: '3', pageSize: '5', search: '  отчёт  ' });

    expect(parsed).toEqual({ search: 'отчёт', sort: 'updatedAt', order: 'desc' });
  });
});

describe('parseIdeaListParams', () => {
  it('читает фильтры из query-строки', () => {
    expect(
      parseIdeaListParams({
        page: '2',
        ideaTypeId: 'type-1',
        authorId: 'user-1',
        search: 'отчёт',
        sort: 'title',
        order: 'asc',
      }),
    ).toEqual({
      page: 2,
      pageSize: 20,
      ideaTypeId: 'type-1',
      authorId: 'user-1',
      search: 'отчёт',
      sort: 'title',
      order: 'asc',
    });
  });

  it('неверное значение сбрасывает только своё поле', () => {
    const parsed = parseIdeaListParams({ page: '0', sort: 'unknown', authorId: 'user-1' });

    expect(parsed.page).toBe(1);
    expect(parsed.sort).toBe('updatedAt');
    expect(parsed.authorId).toBe('user-1');
  });

  it('пустая строка не становится фильтром', () => {
    expect(parseIdeaListParams({ search: '', authorId: '' })).toEqual({
      page: 1,
      pageSize: 20,
      sort: 'updatedAt',
      order: 'desc',
    });
  });
});

describe('ideaInputSchema', () => {
  it('требует наименование не короче 3 символов', () => {
    expect(ideaInputSchema.safeParse({ title: 'ab' }).success).toBe(false);
    expect(ideaInputSchema.safeParse({ title: 'Идея' }).success).toBe(true);
  });

  it('по умолчанию идея приватная, черновик, без описания', () => {
    expect(ideaInputSchema.parse({ title: 'Идея' })).toEqual({
      title: 'Идея',
      status: 'DRAFT',
      description: '',
      ideaTypeId: null,
      isPublic: false,
    });
  });

  it('статус проверяется по списку как у разработок', () => {
    expect(ideaInputSchema.safeParse({ title: 'Идея', status: 'DONE' }).success).toBe(true);
    expect(ideaInputSchema.safeParse({ title: 'Идея', status: 'UNKNOWN' }).success).toBe(false);
  });
});
