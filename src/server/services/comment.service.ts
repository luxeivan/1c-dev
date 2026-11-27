import { prisma } from '@/server/db';
import { AppError } from '@/server/errors';
import { canViewTask, isAdmin } from '@/server/middleware/rbac';
import { writeAuditLog } from '@/server/services/audit.service';
import type { ActionUser } from '@/server/services/task.service';

export type CommentInfo = {
  id: string;
  body: string;
  createdAt: Date;
  updatedAt: Date;
  authorId: string;
  authorName: string;
  canEdit: boolean;
};

const TASK_ACCESS_SELECT = {
  id: true,
  slug: true,
  authorId: true,
  isPublic: true,
  status: true,
  deletedAt: true,
} as const;

async function loadTask(slug: string) {
  const task = await prisma.task.findUnique({
    where: { slug },
    select: TASK_ACCESS_SELECT,
  });

  if (task === null) {
    throw new AppError('NOT_FOUND', 'Разработка не найдена');
  }

  return task;
}

/** Комментарии разработки (§4.2): видны всем, кто видит разработку. */
export async function listComments(
  taskSlug: string,
  viewer: ActionUser | null,
): Promise<CommentInfo[]> {
  const task = await loadTask(taskSlug);

  if (!canViewTask(viewer, task)) {
    throw new AppError('FORBIDDEN', 'Разработка недоступна');
  }

  const comments = await prisma.comment.findMany({
    where: { taskId: task.id, deletedAt: null },
    orderBy: { createdAt: 'asc' },
    select: {
      id: true,
      body: true,
      createdAt: true,
      updatedAt: true,
      authorId: true,
      author: { select: { name: true } },
    },
  });

  return comments.map((comment) => ({
    id: comment.id,
    body: comment.body,
    createdAt: comment.createdAt,
    updatedAt: comment.updatedAt,
    authorId: comment.authorId,
    authorName: comment.author.name,
    canEdit: viewer !== null && (isAdmin(viewer) || viewer.id === comment.authorId),
  }));
}

export async function createComment(
  taskSlug: string,
  body: string,
  user: ActionUser,
): Promise<CommentInfo> {
  const task = await loadTask(taskSlug);

  if (!canViewTask(user, task)) {
    throw new AppError('FORBIDDEN', 'Разработка недоступна');
  }

  const comment = await prisma.comment.create({
    data: { taskId: task.id, authorId: user.id, body },
    select: {
      id: true,
      body: true,
      createdAt: true,
      updatedAt: true,
      authorId: true,
      author: { select: { name: true } },
    },
  });

  await writeAuditLog({
    userId: user.id,
    entityType: 'Comment',
    entityId: comment.id,
    action: 'CREATE',
    payload: { taskSlug: task.slug },
  });

  return {
    id: comment.id,
    body: comment.body,
    createdAt: comment.createdAt,
    updatedAt: comment.updatedAt,
    authorId: comment.authorId,
    authorName: comment.author.name,
    canEdit: true,
  };
}

async function loadCommentForUser(id: string, user: ActionUser) {
  const comment = await prisma.comment.findUnique({
    where: { id },
    select: { id: true, authorId: true, deletedAt: true, taskId: true, body: true },
  });

  if (comment === null) {
    throw new AppError('NOT_FOUND', 'Комментарий не найден');
  }

  if (comment.deletedAt !== null) {
    throw new AppError('NOT_FOUND', 'Комментарий не найден');
  }

  if (!isAdmin(user) && comment.authorId !== user.id) {
    throw new AppError('FORBIDDEN', 'Можно редактировать только свои комментарии');
  }

  return comment;
}

export async function updateComment(id: string, body: string, user: ActionUser) {
  const comment = await loadCommentForUser(id, user);

  await prisma.comment.update({ where: { id: comment.id }, data: { body } });

  await writeAuditLog({
    userId: user.id,
    entityType: 'Comment',
    entityId: comment.id,
    action: 'UPDATE',
    payload: {},
  });

  return { id: comment.id };
}

export async function deleteComment(id: string, user: ActionUser) {
  const comment = await loadCommentForUser(id, user);

  await prisma.comment.update({
    where: { id: comment.id },
    data: { deletedAt: new Date() },
  });

  await writeAuditLog({
    userId: user.id,
    entityType: 'Comment',
    entityId: comment.id,
    action: 'DELETE',
    payload: {},
  });

  return { id: comment.id };
}
