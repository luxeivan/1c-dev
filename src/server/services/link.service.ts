import type { Link, LinkType, Prisma } from '@prisma/client';

import { DEFAULT_GIT_DOMAIN_WHITELIST } from '@/lib/constants';
import {
  isAllowedGitUrl,
  type LinkCreateInput,
  type LinkUpdateInput,
} from '@/lib/validators/task-extras';
import { prisma } from '@/server/db';
import { AppError } from '@/server/errors';
import { canEditTask, canViewTask } from '@/server/middleware/rbac';
import { writeAuditLog } from '@/server/services/audit.service';
import type { ActionUser } from '@/server/services/task.service';

export type LinkInfo = {
  id: string;
  url: string;
  label: string | null;
  type: LinkType;
  createdAt: Date;
};

const TASK_ACCESS_SELECT = {
  id: true,
  slug: true,
  authorId: true,
  isPublic: true,
  status: true,
  deletedAt: true,
} as const;

function gitWhitelist(): string[] {
  const fromEnv = process.env.GIT_DOMAIN_WHITELIST?.split(',')
    .map((item) => item.trim().toLowerCase())
    .filter((item) => item !== '');

  return fromEnv !== undefined && fromEnv.length > 0 ? fromEnv : [...DEFAULT_GIT_DOMAIN_WHITELIST];
}

function toInfo(link: Link): LinkInfo {
  return {
    id: link.id,
    url: link.url,
    label: link.label,
    type: link.type,
    createdAt: link.createdAt,
  };
}

async function loadTaskForEdit(taskSlug: string, user: ActionUser) {
  const task = await prisma.task.findUnique({
    where: { slug: taskSlug },
    select: TASK_ACCESS_SELECT,
  });

  if (task === null) {
    throw new AppError('NOT_FOUND', 'Разработка не найдена');
  }

  if (!canEditTask(user, task)) {
    throw new AppError('FORBIDDEN', 'Нет прав на редактирование разработки');
  }

  return task;
}

function assertGitAllowed(url: string, type: LinkType): void {
  if (type === 'GIT' && !isAllowedGitUrl(url, gitWhitelist())) {
    throw new AppError('VALIDATION', `Git-ссылка должна вести на ${gitWhitelist().join(', ')}`);
  }
}

export async function listTaskLinks(
  taskSlug: string,
  viewer: ActionUser | null,
): Promise<LinkInfo[]> {
  const task = await prisma.task.findUnique({
    where: { slug: taskSlug },
    select: TASK_ACCESS_SELECT,
  });

  if (task === null) {
    throw new AppError('NOT_FOUND', 'Разработка не найдена');
  }

  if (!canViewTask(viewer, task)) {
    throw new AppError('FORBIDDEN', 'Разработка недоступна');
  }

  const links = await prisma.link.findMany({
    where: { taskId: task.id },
    orderBy: { createdAt: 'asc' },
  });

  return links.map(toInfo);
}

export async function createLink(input: LinkCreateInput, user: ActionUser): Promise<LinkInfo> {
  const task = await loadTaskForEdit(input.taskSlug, user);
  assertGitAllowed(input.url, input.type);

  const link = await prisma.link.create({
    data: {
      taskId: task.id,
      url: input.url,
      label: input.label ?? null,
      type: input.type,
    },
  });

  await writeAuditLog({
    userId: user.id,
    entityType: 'Link',
    entityId: link.id,
    action: 'CREATE',
    payload: { taskSlug: task.slug, url: link.url, type: link.type },
  });

  return toInfo(link);
}

export async function updateLink(input: LinkUpdateInput, user: ActionUser): Promise<LinkInfo> {
  const link = await prisma.link.findUnique({
    where: { id: input.id },
    include: { task: { select: TASK_ACCESS_SELECT } },
  });

  if (link === null) {
    throw new AppError('NOT_FOUND', 'Ссылка не найдена');
  }

  if (!canEditTask(user, link.task)) {
    throw new AppError('FORBIDDEN', 'Нет прав на редактирование разработки');
  }

  const type = input.type ?? link.type;

  if (input.url !== undefined) {
    assertGitAllowed(input.url, type);
  }

  const data: Prisma.LinkUpdateInput = {};

  if (input.url !== undefined) {
    data.url = input.url;
  }

  if (input.label !== undefined) {
    data.label = input.label === '' ? null : input.label;
  }

  if (input.type !== undefined) {
    data.type = input.type;
  }

  const updated = await prisma.link.update({ where: { id: link.id }, data });

  await writeAuditLog({
    userId: user.id,
    entityType: 'Link',
    entityId: updated.id,
    action: 'UPDATE',
    payload: { taskSlug: link.task.slug, url: updated.url },
  });

  return toInfo(updated);
}

export async function deleteLink(id: string, user: ActionUser): Promise<{ id: string }> {
  const link = await prisma.link.findUnique({
    where: { id },
    include: { task: { select: TASK_ACCESS_SELECT } },
  });

  if (link === null) {
    throw new AppError('NOT_FOUND', 'Ссылка не найдена');
  }

  if (!canEditTask(user, link.task)) {
    throw new AppError('FORBIDDEN', 'Нет прав на редактирование разработки');
  }

  await prisma.link.delete({ where: { id: link.id } });

  await writeAuditLog({
    userId: user.id,
    entityType: 'Link',
    entityId: link.id,
    action: 'DELETE',
    payload: { taskSlug: link.task.slug, url: link.url },
  });

  return { id: link.id };
}
