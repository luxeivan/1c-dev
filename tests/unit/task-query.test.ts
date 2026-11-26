import { describe, expect, it } from 'vitest';

import { taskListSchema } from '@/lib/validators/task';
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

  it('фильтр приватных задач у пользователя', () => {
    expect(buildTaskWhere(user, taskListSchema.parse({ publicity: 'private' }))).toMatchObject({
      isPublic: false,
    });
  });

  it('публичные задачи', () => {
    expect(buildTaskWhere(user, taskListSchema.parse({ publicity: 'public' }))).toMatchObject({
      isPublic: true,
    });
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
