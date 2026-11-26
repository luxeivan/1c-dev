import { describe, expect, it } from 'vitest';

import {
  commentCreateSchema,
  commentUpdateSchema,
  customFieldValuesSchema,
  isAllowedGitUrl,
  linkCreateSchema,
  linkUpdateSchema,
} from '@/lib/validators/task-extras';

const GIT_WHITELIST = ['github.com', 'gitlab.com', 'bitbucket.org'];

describe('linkCreateSchema', () => {
  it('принимает http(s)-ссылку с типом по умолчанию', () => {
    const parsed = linkCreateSchema.parse({ taskSlug: 'task', url: 'https://github.com/a/b' });

    expect(parsed).toEqual({
      taskSlug: 'task',
      url: 'https://github.com/a/b',
      type: 'OTHER',
    });
  });

  it('отклоняет не-http ссылки', () => {
    expect(
      linkCreateSchema.safeParse({ taskSlug: 'task', url: 'javascript:alert(1)' }).success,
    ).toBe(false);
    expect(linkCreateSchema.safeParse({ taskSlug: 'task', url: 'ftp://x.y' }).success).toBe(false);
    expect(linkCreateSchema.safeParse({ taskSlug: 'task', url: 'github.com/a' }).success).toBe(
      false,
    );
  });

  it('ограничивает длину подписи', () => {
    expect(
      linkCreateSchema.safeParse({
        taskSlug: 'task',
        url: 'https://example.com',
        label: 'a'.repeat(121),
      }).success,
    ).toBe(false);
  });
});

describe('linkUpdateSchema', () => {
  it('требует id и разрешает частичное обновление', () => {
    expect(linkUpdateSchema.parse({ id: 'link-1' })).toEqual({ id: 'link-1' });
    expect(linkUpdateSchema.safeParse({ url: 'https://example.com' }).success).toBe(false);
  });
});

describe('isAllowedGitUrl', () => {
  it('разрешает домены из белого списка и поддомены', () => {
    expect(isAllowedGitUrl('https://github.com/a/b', GIT_WHITELIST)).toBe(true);
    expect(isAllowedGitUrl('https://gist.github.com/a', GIT_WHITELIST)).toBe(true);
    expect(isAllowedGitUrl('https://gitlab.com/a', GIT_WHITELIST)).toBe(true);
  });

  it('блокирует чужие домены и мусор', () => {
    expect(isAllowedGitUrl('https://evil.com/github.com', GIT_WHITELIST)).toBe(false);
    expect(isAllowedGitUrl('https://github.com.evil.com/a', GIT_WHITELIST)).toBe(false);
    expect(isAllowedGitUrl('не ссылка', GIT_WHITELIST)).toBe(false);
  });
});

describe('comment schemas', () => {
  it('не пускает пустой комментарий', () => {
    expect(commentCreateSchema.safeParse({ taskSlug: 'task', body: '   ' }).success).toBe(false);
    expect(commentCreateSchema.parse({ taskSlug: 'task', body: ' текст ' }).body).toBe('текст');
  });

  it('ограничивает длину', () => {
    expect(
      commentCreateSchema.safeParse({ taskSlug: 'task', body: 'a'.repeat(20_001) }).success,
    ).toBe(false);
    expect(commentUpdateSchema.safeParse({ id: 'c1', body: '' }).success).toBe(false);
  });
});

describe('customFieldValuesSchema', () => {
  it('принимает список значений', () => {
    const parsed = customFieldValuesSchema.parse({
      taskSlug: 'task',
      values: [{ customFieldId: 'f1', value: 'Простая' }],
    });

    expect(parsed.values).toHaveLength(1);
  });

  it('ограничивает количество полей', () => {
    const values = Array.from({ length: 51 }, () => ({ customFieldId: 'f', value: 1 }));

    expect(customFieldValuesSchema.safeParse({ taskSlug: 'task', values }).success).toBe(false);
  });
});
