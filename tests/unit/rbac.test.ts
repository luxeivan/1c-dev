import { describe, expect, it } from 'vitest';

import {
  canApproveApplicationArea,
  canCreateTask,
  canDeleteTask,
  canEditTask,
  canManageDirectories,
  canManageSettings,
  canManageUsers,
  canProposeApplicationArea,
  canPublishTask,
  canRestoreTask,
  canViewAuditLog,
  canViewTask,
  isPubliclyVisible,
  type AuthUser,
  type TaskAccessShape,
} from '@/server/middleware/rbac';

const author: AuthUser = { id: 'author-1', role: 'USER' };
const otherUser: AuthUser = { id: 'user-2', role: 'USER' };
const admin: AuthUser = { id: 'admin-1', role: 'ADMIN' };

function task(overrides: Partial<TaskAccessShape> = {}): TaskAccessShape {
  return {
    authorId: author.id,
    isPublic: true,
    status: 'DONE',
    deletedAt: null,
    ...overrides,
  };
}

describe('видимость разработок (§5.1)', () => {
  it('гость видит только public + не draft + не удалённые', () => {
    expect(isPubliclyVisible(task())).toBe(true);
    expect(isPubliclyVisible(task({ isPublic: false }))).toBe(false);
    expect(isPubliclyVisible(task({ status: 'DRAFT' }))).toBe(false);
    expect(isPubliclyVisible(task({ deletedAt: new Date() }))).toBe(false);
  });

  it('гость не видит приватные разработки', () => {
    expect(canViewTask(null, task({ isPublic: false }))).toBe(false);
  });

  it('пользователь видит приватные, но не удалённые', () => {
    expect(canViewTask(otherUser, task({ isPublic: false }))).toBe(true);
    expect(canViewTask(otherUser, task({ deletedAt: new Date() }))).toBe(false);
  });

  it('админ видит всё, включая soft-deleted', () => {
    expect(
      canViewTask(admin, task({ deletedAt: new Date(), isPublic: false, status: 'DRAFT' })),
    ).toBe(true);
  });
});

describe('права на изменение (§5.4)', () => {
  it('гость не может создавать разработки', () => {
    expect(canCreateTask(null)).toBe(false);
    expect(canCreateTask(otherUser)).toBe(true);
  });

  it('автор может редактировать/удалять/публиковать свою разработку', () => {
    expect(canEditTask(author, task())).toBe(true);
    expect(canDeleteTask(author, task())).toBe(true);
    expect(canPublishTask(author, task())).toBe(true);
  });

  it('чужой пользователь не может редактировать', () => {
    expect(canEditTask(otherUser, task())).toBe(false);
    expect(canDeleteTask(otherUser, task())).toBe(false);
    expect(canPublishTask(otherUser, task())).toBe(false);
  });

  it('админ может редактировать чужую разработку', () => {
    expect(canEditTask(admin, task())).toBe(true);
    expect(canDeleteTask(admin, task())).toBe(true);
  });

  it('удалённую разработку нельзя редактировать даже админу (только восстановить)', () => {
    expect(canEditTask(admin, task({ deletedAt: new Date() }))).toBe(false);
    expect(canRestoreTask(admin)).toBe(true);
    expect(canRestoreTask(author)).toBe(false);
  });
});

describe('административные права', () => {
  it('управление пользователями и справочниками — только админ', () => {
    expect(canManageUsers(admin)).toBe(true);
    expect(canManageUsers(otherUser)).toBe(false);
    expect(canManageDirectories(otherUser)).toBe(false);
    expect(canManageSettings(otherUser)).toBe(false);
    expect(canViewAuditLog(otherUser)).toBe(false);
    expect(canViewAuditLog(admin)).toBe(true);
  });

  it('области применения: пользователь предлагает, админ подтверждает', () => {
    expect(canProposeApplicationArea(otherUser)).toBe(true);
    expect(canProposeApplicationArea(null)).toBe(false);
    expect(canApproveApplicationArea(otherUser)).toBe(false);
    expect(canApproveApplicationArea(admin)).toBe(true);
  });
});
