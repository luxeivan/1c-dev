import { prisma } from '@/server/db';
import { AppError } from '@/server/errors';
import { isAdmin } from '@/server/middleware/rbac';
import { writeAuditLog } from '@/server/services/audit.service';
import { requireEntityForView, type EntityKindValue } from '@/server/services/entity-access';
import type { ActionUser } from '@/server/services/task.service';

export type CommentInfo = {
  id: string;
  body: string;
  createdAt: Date;
  updatedAt: Date;
  authorId: string;
  authorName: string;
  canEdit: boolean;
  likesCount: number;
  likedByMe: boolean;
};

const COMMENT_SELECT = {
  id: true,
  body: true,
  createdAt: true,
  updatedAt: true,
  authorId: true,
  author: { select: { name: true } },
  _count: { select: { likes: true } },
} as const;

type CommentRow = {
  id: string;
  body: string;
  createdAt: Date;
  updatedAt: Date;
  authorId: string;
  author: { name: string };
  _count: { likes: number };
};

function toInfo(row: CommentRow, viewer: ActionUser | null, likedIds: Set<string>): CommentInfo {
  return {
    id: row.id,
    body: row.body,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    authorId: row.authorId,
    authorName: row.author.name,
    canEdit: viewer !== null && (isAdmin(viewer) || viewer.id === row.authorId),
    likesCount: row._count.likes,
    likedByMe: likedIds.has(row.id),
  };
}

async function likedCommentIds(viewer: ActionUser | null, ids: string[]): Promise<Set<string>> {
  if (viewer === null || ids.length === 0) {
    return new Set<string>();
  }

  const rows = await prisma.commentLike.findMany({
    where: { userId: viewer.id, commentId: { in: ids } },
    select: { commentId: true },
  });

  return new Set(rows.map((row) => row.commentId));
}

/** Комментарии сущности (§4.2): видны всем, кто видит сущность. */
export async function listEntityComments(
  entityType: EntityKindValue,
  entitySlug: string,
  viewer: ActionUser | null,
): Promise<CommentInfo[]> {
  const entity = await requireEntityForView(entityType, entitySlug, viewer);

  const comments = await prisma.comment.findMany({
    where: { entityType, entityId: entity.id, deletedAt: null },
    orderBy: { createdAt: 'asc' },
    select: COMMENT_SELECT,
  });

  const liked = await likedCommentIds(
    viewer,
    comments.map((comment) => comment.id),
  );

  return comments.map((comment) => toInfo(comment, viewer, liked));
}

/** Комментарии разработки. */
export function listComments(taskSlug: string, viewer: ActionUser | null): Promise<CommentInfo[]> {
  return listEntityComments('TASK', taskSlug, viewer);
}

export async function createEntityComment(
  entityType: EntityKindValue,
  entitySlug: string,
  body: string,
  user: ActionUser,
): Promise<CommentInfo> {
  const entity = await requireEntityForView(entityType, entitySlug, user);

  const comment = await prisma.comment.create({
    data: { entityType, entityId: entity.id, authorId: user.id, body },
    select: COMMENT_SELECT,
  });

  await writeAuditLog({
    userId: user.id,
    entityType: 'Comment',
    entityId: comment.id,
    action: 'CREATE',
    payload: { entityType, entitySlug: entity.slug },
  });

  return toInfo(comment, user, new Set<string>());
}

/** Комментарий к разработке (совместимый вызов). */
export function createComment(
  taskSlug: string,
  body: string,
  user: ActionUser,
): Promise<CommentInfo> {
  return createEntityComment('TASK', taskSlug, body, user);
}

async function loadCommentForUser(id: string, user: ActionUser) {
  const comment = await prisma.comment.findUnique({
    where: { id },
    select: { id: true, authorId: true, deletedAt: true, entityId: true, body: true },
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

/** Лайк комментария: постановка/снятие (одна реакция на пользователя). */
export async function toggleCommentLike(
  commentId: string,
  user: ActionUser,
): Promise<{ likesCount: number; liked: boolean }> {
  const comment = await prisma.comment.findUnique({
    where: { id: commentId },
    select: { id: true, deletedAt: true },
  });

  if (comment === null) {
    throw new AppError('NOT_FOUND', 'Комментарий не найден');
  }

  if (comment.deletedAt !== null) {
    throw new AppError('NOT_FOUND', 'Комментарий не найден');
  }

  const existing = await prisma.commentLike.findUnique({
    where: { userId_commentId: { userId: user.id, commentId } },
    select: { id: true },
  });

  if (existing === null) {
    await prisma.commentLike.create({ data: { userId: user.id, commentId } });
  } else {
    await prisma.commentLike.delete({ where: { id: existing.id } });
  }

  const likesCount = await prisma.commentLike.count({ where: { commentId } });

  return { likesCount, liked: existing === null };
}
