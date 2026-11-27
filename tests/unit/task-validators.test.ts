import { describe, expect, it } from 'vitest';

import {
  parseTaskListParams,
  taskCreateSchema,
  taskListSchema,
  taskUpdateSchema,
} from '@/lib/validators/task';

describe('taskListSchema', () => {
  it('подставляет значения по умолчанию', () => {
    expect(taskListSchema.parse({})).toEqual({
      page: 1,
      pageSize: 20,
      publicity: 'all',
      sort: 'updatedAt',
      order: 'desc',
    });
  });

  it('приводит строки из query к числам', () => {
    const parsed = taskListSchema.parse({ page: '3', pageSize: '50' });

    expect(parsed.page).toBe(3);
    expect(parsed.pageSize).toBe(50);
  });

  it('не пускает некорректные значения', () => {
    expect(taskListSchema.safeParse({ page: '0' }).success).toBe(false);
    expect(taskListSchema.safeParse({ pageSize: '1000' }).success).toBe(false);
    expect(taskListSchema.safeParse({ status: 'NOPE' }).success).toBe(false);
    expect(taskListSchema.safeParse({ sort: 'password' }).success).toBe(false);
  });
});

describe('parseTaskListParams', () => {
  it('разбирает корректные параметры', () => {
    const filters = parseTaskListParams({
      page: '2',
      status: 'DONE',
      publicity: 'public',
      tagId: 'tag-1',
      sort: 'title',
      order: 'asc',
    });

    expect(filters).toMatchObject({
      page: 2,
      status: 'DONE',
      publicity: 'public',
      tagId: 'tag-1',
      sort: 'title',
      order: 'asc',
    });
  });

  it('отбрасывает мусор и берёт первое значение массива', () => {
    const filters = parseTaskListParams({
      page: 'abc',
      status: ['DONE', 'DRAFT'],
      publicity: ['public'],
      categoryId: '',
    });

    expect(filters.page).toBe(1);
    expect(filters.status).toBe('DONE');
    expect(filters.publicity).toBe('public');
    expect(filters.categoryId).toBeUndefined();
  });
});

describe('taskCreateSchema', () => {
  it('обрезает название и задаёт дефолты', () => {
    const parsed = taskCreateSchema.parse({ title: '  Моя разработка  ' });

    expect(parsed).toEqual({
      title: 'Моя разработка',
      status: 'DRAFT',
      isPublic: false,
      categoryId: null,
      ideaId: null,
      agentSetupId: null,
      tagIds: [],
    });
  });

  it('отклоняет короткое название и слишком много тегов', () => {
    expect(taskCreateSchema.safeParse({ title: 'ok' }).success).toBe(false);

    const tagIds = Array.from({ length: 11 }, (_value, index) => `tag-${String(index)}`);

    expect(taskCreateSchema.safeParse({ title: 'Нормальное', tagIds }).success).toBe(false);
  });
});

describe('taskUpdateSchema', () => {
  it('требует корректный slug', () => {
    expect(taskUpdateSchema.safeParse({ slug: 'Bad Slug' }).success).toBe(false);
    expect(taskUpdateSchema.safeParse({ slug: 'good-slug' }).success).toBe(true);
  });

  it('принимает частичное обновление', () => {
    const parsed = taskUpdateSchema.parse({ slug: 'x-y', isPublic: true });

    expect(parsed).toEqual({ slug: 'x-y', isPublic: true });
  });
});

describe('search в фильтрах списка', () => {
  it('обрезает пробелы и ограничивает длину', () => {
    expect(taskListSchema.parse({ search: '  обмен  ' }).search).toBe('обмен');
    expect(taskListSchema.safeParse({ search: 'x'.repeat(201) }).success).toBe(false);
  });

  it('parseTaskListParams прокидывает search', () => {
    expect(parseTaskListParams({ search: 'отчёт' }).search).toBe('отчёт');
    // Пробелы схема обрезает до пустой строки, а buildTaskWhere такую строку игнорирует.
    expect(parseTaskListParams({ search: '  ' }).search).toBe('');
  });
});
