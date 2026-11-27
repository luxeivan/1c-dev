import type { Prisma, TaskStatus } from '@prisma/client';

import { slugify, uniqueSlug } from '@/lib/utils/slug';
import type {
  IdeaExportInput,
  IdeaInput,
  IdeaListInput,
  IdeaTypeInput,
  IdeaUpdateInput,
} from '@/lib/validators/idea';
import { prisma } from '@/server/db';
import { AppError } from '@/server/errors';
import { isAdmin } from '@/server/middleware/rbac';
import { writeAuditLog } from '@/server/services/audit.service';
import type { ActionUser } from '@/server/services/task.service';

function toPdfInfo(row: {
  id: string;
  originalName: string;
  size: number;
  deletedAt: Date | null;
}): { id: string; originalName: string; size: number } | null {
  return row.deletedAt === null
    ? { id: row.id, originalName: row.originalName, size: row.size }
    : null;
}

export type IdeaTypeInfo = { id: string; name: string; slug: string; sortOrder: number };

export type IdeaListItem = {
  id: string;
  slug: string;
  title: string;
  description: string;
  status: TaskStatus;
  isPublic: boolean;
  ideaTypeName: string | null;
  authorId: string;
  authorName: string;
  tasksCount: number;
  createdAt: Date;
  updatedAt: Date;
};

export type IdeaDetail = IdeaListItem & {
  ideaTypeId: string | null;
  pdfAttachment: { id: string; originalName: string; size: number } | null;
  tasks: { slug: string; title: string; isPublic: boolean }[];
  canEdit: boolean;
};

const IDEA_LIST_SELECT = {
  id: true,
  slug: true,
  title: true,
  description: true,
  status: true,
  isPublic: true,
  ideaTypeId: true,
  authorId: true,
  createdAt: true,
  updatedAt: true,
  ideaType: { select: { name: true } },
  author: { select: { name: true } },
  _count: { select: { tasks: true } },
} as const;

type IdeaListRow = {
  id: string;
  slug: string;
  title: string;
  description: string;
  status: TaskStatus;
  isPublic: boolean;
  ideaTypeId: string | null;
  authorId: string;
  createdAt: Date;
  updatedAt: Date;
  ideaType: { name: string } | null;
  author: { name: string };
  _count: { tasks: number };
};

function toListItem(row: IdeaListRow): IdeaListItem {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    description: row.description,
    status: row.status,
    isPublic: row.isPublic,
    ideaTypeName: row.ideaType?.name ?? null,
    authorId: row.authorId,
    authorName: row.author.name,
    tasksCount: row._count.tasks,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

/** Видимость идей по §5.1: гость — только публичные, пользователь — все не удалённые. */
function buildIdeaWhere(viewer: ActionUser | null, filters: IdeaListInput): Prisma.IdeaWhereInput {
  const where: Prisma.IdeaWhereInput = { deletedAt: null };

  if (viewer === null) {
    where.isPublic = true;
    where.status = { not: 'DRAFT' };
  }

  if (filters.status !== undefined) {
    where.status = filters.status;
  }

  if (filters.ideaTypeId !== undefined) {
    where.ideaTypeId = filters.ideaTypeId;
  }

  if (filters.authorId !== undefined) {
    where.authorId = filters.authorId;
  }

  const search = filters.search?.trim();

  if (search !== undefined && search !== '') {
    where.OR = [
      { title: { contains: search, mode: 'insensitive' } },
      { description: { contains: search, mode: 'insensitive' } },
    ];
  }

  return where;
}

function buildIdeaOrderBy(
  sort: IdeaListInput['sort'],
  order: IdeaListInput['order'],
): Prisma.IdeaOrderByWithRelationInput[] {
  return [{ [sort]: order }, { id: 'asc' }] as Prisma.IdeaOrderByWithRelationInput[];
}

export async function listIdeas(
  viewer: ActionUser | null,
  filters: IdeaListInput,
): Promise<{ rows: IdeaListItem[]; total: number; page: number; pageSize: number }> {
  const where = buildIdeaWhere(viewer, filters);

  const [rows, total] = await Promise.all([
    prisma.idea.findMany({
      where,
      orderBy: buildIdeaOrderBy(filters.sort, filters.order),
      skip: (filters.page - 1) * filters.pageSize,
      take: filters.pageSize,
      select: IDEA_LIST_SELECT,
    }),
    prisma.idea.count({ where }),
  ]);

  return {
    rows: rows.map(toListItem),
    total,
    page: filters.page,
    pageSize: filters.pageSize,
  };
}

export async function listIdeasForExport(
  viewer: ActionUser | null,
  filters: IdeaExportInput,
): Promise<IdeaListItem[]> {
  const rows = await prisma.idea.findMany({
    where: buildIdeaWhere(viewer, { ...filters, page: 1, pageSize: 100 }),
    orderBy: buildIdeaOrderBy(filters.sort, filters.order),
    take: 5000,
    select: IDEA_LIST_SELECT,
  });

  return rows.map(toListItem);
}

/** Идеи, доступные для выбора в карточке разработки (все не удалённые). */
export async function listIdeaOptions(): Promise<{ id: string; slug: string; title: string }[]> {
  return prisma.idea.findMany({
    where: { deletedAt: null },
    orderBy: { title: 'asc' },
    take: 500,
    select: { id: true, slug: true, title: true },
  });
}

export async function getIdeaBySlug(slug: string, viewer: ActionUser | null): Promise<IdeaDetail> {
  const row = await prisma.idea.findUnique({
    where: { slug },
    select: {
      ...IDEA_LIST_SELECT,
      deletedAt: true,
      pdfAttachment: { select: { id: true, originalName: true, size: true, deletedAt: true } },
      tasks: {
        where: { deletedAt: null },
        orderBy: { updatedAt: 'desc' },
        select: { slug: true, title: true, isPublic: true },
      },
    },
  });

  if (row === null) {
    throw new AppError('NOT_FOUND', 'Идея не найдена');
  }

  if (row.deletedAt !== null) {
    throw new AppError('NOT_FOUND', 'Идея не найдена');
  }

  if (viewer === null && !row.isPublic) {
    throw new AppError('FORBIDDEN', 'Идея недоступна');
  }

  return {
    ...toListItem(row),
    ideaTypeId: row.ideaTypeId,
    pdfAttachment: row.pdfAttachment === null ? null : toPdfInfo(row.pdfAttachment),
    tasks: viewer === null ? row.tasks.filter((task) => task.isPublic) : row.tasks,
    canEdit: viewer !== null && (isAdmin(viewer) || viewer.id === row.authorId),
  };
}

async function generateIdeaSlug(title: string): Promise<string> {
  const existing = await prisma.idea.findMany({ select: { slug: true } });

  return uniqueSlug(`${slugify(title) || 'idea'}`, (candidate) =>
    existing.some((row) => row.slug === candidate),
  );
}

export async function createIdea(input: IdeaInput, author: ActionUser): Promise<IdeaDetail> {
  if (input.ideaTypeId !== null) {
    const type = await prisma.ideaType.findUnique({
      where: { id: input.ideaTypeId },
      select: { id: true },
    });

    if (type === null) {
      throw new AppError('VALIDATION', 'Вид идеи не найден');
    }
  }

  const idea = await prisma.idea.create({
    data: {
      slug: await generateIdeaSlug(input.title),
      title: input.title,
      description: input.description,
      status: input.status,
      ideaTypeId: input.ideaTypeId,
      isPublic: input.isPublic,
      authorId: author.id,
    },
    select: { id: true, slug: true },
  });

  await writeAuditLog({
    userId: author.id,
    entityType: 'Idea',
    entityId: idea.id,
    action: 'CREATE',
    payload: { slug: idea.slug, isPublic: input.isPublic },
  });

  return getIdeaBySlug(idea.slug, author);
}

async function loadIdeaForEdit(slug: string, user: ActionUser) {
  const idea = await prisma.idea.findUnique({
    where: { slug },
    select: { id: true, slug: true, authorId: true, isPublic: true, deletedAt: true },
  });

  if (idea === null) {
    throw new AppError('NOT_FOUND', 'Идея не найдена');
  }

  if (idea.deletedAt !== null) {
    throw new AppError('NOT_FOUND', 'Идея не найдена');
  }

  if (!isAdmin(user) && idea.authorId !== user.id) {
    throw new AppError('FORBIDDEN', 'Нет прав на изменение идеи');
  }

  return idea;
}

export async function updateIdea(input: IdeaUpdateInput, user: ActionUser): Promise<IdeaDetail> {
  const idea = await loadIdeaForEdit(input.slug, user);

  if (input.pdfAttachmentId !== undefined && input.pdfAttachmentId !== null) {
    const attachment = await prisma.attachment.findFirst({
      where: {
        id: input.pdfAttachmentId,
        entityType: 'IDEA',
        entityId: idea.id,
        deletedAt: null,
      },
      select: { id: true },
    });

    if (attachment === null) {
      throw new AppError('VALIDATION', 'Файл не найден среди вложений идеи');
    }
  }

  const updated = await prisma.idea.update({
    where: { id: idea.id },
    data: {
      title: input.title,
      description: input.description,
      status: input.status,
      ideaTypeId: input.ideaTypeId,
      isPublic: input.isPublic,
      pdfAttachmentId: input.pdfAttachmentId,
    },
    select: { id: true, slug: true },
  });

  await writeAuditLog({
    userId: user.id,
    entityType: 'Idea',
    entityId: updated.id,
    action: 'UPDATE',
    payload: { slug: updated.slug },
  });

  return getIdeaBySlug(updated.slug, user);
}

export async function deleteIdea(slug: string, user: ActionUser): Promise<{ id: string }> {
  const idea = await loadIdeaForEdit(slug, user);

  await prisma.idea.update({ where: { id: idea.id }, data: { deletedAt: new Date() } });

  await writeAuditLog({
    userId: user.id,
    entityType: 'Idea',
    entityId: idea.id,
    action: 'DELETE',
    payload: { slug: idea.slug },
  });

  return { id: idea.id };
}

/** Авторы идей — для фильтра списка. */
export async function listIdeaAuthors(
  viewer: ActionUser | null,
): Promise<{ id: string; name: string; ideasCount: number }[]> {
  const grouped = await prisma.idea.groupBy({
    by: ['authorId'],
    where: viewer === null ? { deletedAt: null, isPublic: true } : { deletedAt: null },
    _count: { _all: true },
  });

  const users = await prisma.user.findMany({
    where: { id: { in: grouped.map((row) => row.authorId) } },
    select: { id: true, name: true },
  });

  const names = new Map(users.map((user) => [user.id, user.name]));

  return grouped
    .map((row) => ({
      id: row.authorId,
      name: names.get(row.authorId) ?? 'Без имени',
      ideasCount: row._count._all,
    }))
    .sort((a, b) => a.name.localeCompare(b.name, 'ru'));
}

/** Справочник «Вид идеи» (публичный). */
export async function listIdeaTypes(): Promise<IdeaTypeInfo[]> {
  return prisma.ideaType.findMany({
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    select: { id: true, name: true, slug: true, sortOrder: true },
  });
}

export async function saveIdeaType(input: IdeaTypeInput): Promise<IdeaTypeInfo> {
  const all = await prisma.ideaType.findMany({ select: { id: true, slug: true, name: true } });
  const existing = input.id === undefined ? null : (all.find((row) => row.id === input.id) ?? null);

  if (input.id !== undefined && existing === null) {
    throw new AppError('NOT_FOUND', 'Вид идеи не найден');
  }

  const slug =
    existing !== null && existing.name === input.name
      ? existing.slug
      : uniqueSlug(slugify(input.name) || 'idea-type', (candidate) =>
          all.some((row) => row.slug === candidate && row.id !== input.id),
        );

  const data = { name: input.name, slug, sortOrder: input.sortOrder };

  if (existing === null) {
    return prisma.ideaType.create({
      data,
      select: { id: true, name: true, slug: true, sortOrder: true },
    });
  }

  return prisma.ideaType.update({
    where: { id: existing.id },
    data,
    select: { id: true, name: true, slug: true, sortOrder: true },
  });
}

export async function deleteIdeaType(id: string): Promise<{ id: string }> {
  const type = await prisma.ideaType.findUnique({
    where: { id },
    select: { id: true, _count: { select: { ideas: true } } },
  });

  if (type === null) {
    throw new AppError('NOT_FOUND', 'Вид идеи не найден');
  }

  if (type._count.ideas > 0) {
    throw new AppError('VALIDATION', `Вид идеи используется в ${String(type._count.ideas)} идеях`);
  }

  await prisma.ideaType.delete({ where: { id: type.id } });

  return { id: type.id };
}
