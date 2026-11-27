import { describe, expect, it } from 'vitest';

import { parseTaskListParams, taskExportSchema, taskListSchema } from '@/lib/validators/task';
import { buildTaskOrderBy, buildTaskWhere } from '@/server/services/task.mapper';

const guest = null;
const user = { id: 'user-1', role: 'USER' as const };
const admin = { id: 'admin-1', role: 'ADMIN' as const };

const defaults = taskListSchema.parse({});

describe('buildTaskWhere — видимость (§5.1)', () => {
  it('гость видит только публичные, не-черновики, не удалённые', () => {
    expect(buildTaskWhere(guest, defaults)).toEqual({
      deletedAt: null,
      isPublic: true,
      status: { not: 'DRAFT' },
    });
  });

  it('пользователь видит всё, кроме удалённых', () => {
    expect(buildTaskWhere(user, defaults)).toEqual({ deletedAt: null });
  });

  it('админ видит всё, включая удалённые', () => {
    expect(buildTaskWhere(admin, defaults)).toEqual({});
  });
});

describe('buildTaskWhere — фильтр по области применения', () => {
  it('ищет разработки с элементом APP_AREA указанной области', () => {
    const where = buildTaskWhere(user, { ...defaults, areaId: 'area-1' });

    expect(where.elements).toEqual({
      some: {
        deletedAt: null,
        kind: 'APP_AREA',
        revisions: {
          some: { payload: { path: ['applicationAreaId'], equals: 'area-1' } },
        },
      },
    });
  });

  it('без фильтра область не влияет на запрос', () => {
    expect(buildTaskWhere(user, defaults).elements).toBeUndefined();
  });
});

describe('buildTaskWhere — фильтры', () => {
  it('статус, категория, тег и автор складываются вместе', () => {
    const where = buildTaskWhere(
      user,
      taskListSchema.parse({
        status: 'IN_PROGRESS',
        categoryId: 'cat-1',
        tagId: 'tag-1',
        authorId: 'user-9',
      }),
    );

    expect(where).toMatchObject({
      deletedAt: null,
      status: 'IN_PROGRESS',
      categoryId: 'cat-1',
      tags: { some: { tagId: 'tag-1' } },
      authorId: 'user-9',
    });
  });

  it('фильтр приватных разработок у пользователя', () => {
    expect(buildTaskWhere(user, taskListSchema.parse({ publicity: 'private' }))).toMatchObject({
      isPublic: false,
    });
  });

  it('публичные разработки', () => {
    expect(buildTaskWhere(user, taskListSchema.parse({ publicity: 'public' }))).toMatchObject({
      isPublic: true,
    });
  });
});

describe('buildTaskWhere — поиск (этап 9)', () => {
  it('ищет по названию и тексту активных элементов', () => {
    const where = buildTaskWhere(user, taskListSchema.parse({ search: '  обмен  ' }));

    expect(where).toMatchObject({ deletedAt: null });
    expect(where.OR).toEqual([
      { title: { contains: 'обмен', mode: 'insensitive' } },
      {
        elements: {
          some: {
            deletedAt: null,
            kind: { in: ['IDEA', 'EXTRA_DESC', 'PROMPT'] },
            revisions: { some: { payload: { path: ['text'], string_contains: 'обмен' } } },
          },
        },
      },
    ]);
  });

  it('пустая строка поиска не добавляет OR', () => {
    expect(buildTaskWhere(user, taskListSchema.parse({ search: '   ' })).OR).toBeUndefined();
  });

  it('поиск складывается с фильтрами видимости гостя', () => {
    const where = buildTaskWhere(guest, taskListSchema.parse({ search: 'отчёт' }));

    expect(where).toMatchObject({ isPublic: true, status: { not: 'DRAFT' }, deletedAt: null });
    expect(where.OR).toHaveLength(2);
  });
});

describe('buildTaskWhere — фильтр по автору (UI)', () => {
  it('authorId попадает в where и складывается с поиском', () => {
    const where = buildTaskWhere(
      user,
      taskListSchema.parse({ authorId: 'user-7', search: 'отчёт' }),
    );

    expect(where.authorId).toBe('user-7');
    expect(where.OR).toHaveLength(2);
  });

  it('parseTaskListParams прокидывает authorId из URL', () => {
    expect(parseTaskListParams({ authorId: 'user-7' }).authorId).toBe('user-7');
  });
});

describe('taskExportSchema', () => {
  it('не содержит пагинации, но сохраняет фильтры', () => {
    const parsed = taskExportSchema.parse({ status: 'DONE', search: 'отчёт' });

    expect(parsed).toMatchObject({ status: 'DONE', search: 'отчёт', publicity: 'all' });
    expect('page' in parsed).toBe(false);
    expect('pageSize' in parsed).toBe(false);
  });
});

describe('buildTaskOrderBy', () => {
  it('по дате обновления — с tie-breaker по id', () => {
    expect(buildTaskOrderBy('updatedAt', 'desc')).toEqual([{ updatedAt: 'desc' }, { id: 'asc' }]);
  });

  it('по названию — стабильный порядок', () => {
    expect(buildTaskOrderBy('title', 'asc')).toEqual([{ title: 'asc' }, { updatedAt: 'desc' }]);
  });

  it('по статусу — стабильный порядок', () => {
    expect(buildTaskOrderBy('status', 'desc')).toEqual([{ status: 'desc' }, { updatedAt: 'desc' }]);
  });

  it('по дате создания', () => {
    expect(buildTaskOrderBy('createdAt', 'asc')).toEqual([{ createdAt: 'asc' }, { id: 'asc' }]);
  });
});
