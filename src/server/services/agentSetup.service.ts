import type { Prisma } from '@prisma/client';

import { readSetupItems } from '@/lib/utils/agent-setup';
import { slugify, uniqueSlug } from '@/lib/utils/slug';
import type {
  AgentSetupInput,
  AgentSetupItem,
  AgentSetupListInput,
  AgentSetupUpdateInput,
} from '@/lib/validators/agent-setup';
import { prisma } from '@/server/db';
import { AppError } from '@/server/errors';
import { isAdmin } from '@/server/middleware/rbac';
import { writeAuditLog } from '@/server/services/audit.service';
import type { ActionUser } from '@/server/services/task.service';

export type AgentSetupListItem = {
  id: string;
  slug: string;
  title: string;
  os: string;
  aiModel: string;
  integratorUrl: string;
  description: string;
  authorId: string;
  authorName: string;
  isPublic: boolean;
  tasksCount: number;
  createdAt: Date;
  updatedAt: Date;
};

export type AgentSetupDetail = AgentSetupListItem & {
  programs: AgentSetupItem[];
  skills: AgentSetupItem[];
  configFiles: AgentSetupItem[];
  pdfAttachment: { id: string; originalName: string; size: number } | null;
  tasks: { slug: string; title: string; isPublic: boolean }[];
  canEdit: boolean;
};

const LIST_SELECT = {
  id: true,
  slug: true,
  title: true,
  os: true,
  aiModel: true,
  integratorUrl: true,
  description: true,
  authorId: true,
  isPublic: true,
  createdAt: true,
  updatedAt: true,
  author: { select: { name: true } },
  _count: { select: { tasks: true } },
} as const;

type ListRow = {
  id: string;
  slug: string;
  title: string;
  os: string;
  aiModel: string;
  integratorUrl: string;
  description: string;
  authorId: string;
  isPublic: boolean;
  createdAt: Date;
  updatedAt: Date;
  author: { name: string };
  _count: { tasks: number };
};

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

function toListItem(row: ListRow): AgentSetupListItem {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    os: row.os,
    aiModel: row.aiModel,
    integratorUrl: row.integratorUrl,
    description: row.description,
    authorId: row.authorId,
    authorName: row.author.name,
    isPublic: row.isPublic,
    tasksCount: row._count.tasks,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function buildWhere(
  viewer: ActionUser | null,
  filters: AgentSetupListInput,
): Prisma.AgentSetupWhereInput {
  const where: Prisma.AgentSetupWhereInput = { deletedAt: null };

  if (viewer === null) {
    where.isPublic = true;
  }

  if (filters.authorId !== undefined) {
    where.authorId = filters.authorId;
  }

  if (filters.os !== undefined) {
    where.os = { equals: filters.os, mode: 'insensitive' };
  }

  const search = filters.search?.trim();

  if (search !== undefined && search !== '') {
    where.OR = [
      { title: { contains: search, mode: 'insensitive' } },
      { description: { contains: search, mode: 'insensitive' } },
      { os: { contains: search, mode: 'insensitive' } },
      { aiModel: { contains: search, mode: 'insensitive' } },
      { integratorUrl: { contains: search, mode: 'insensitive' } },
    ];
  }

  return where;
}

export async function listAgentSetups(
  viewer: ActionUser | null,
  filters: AgentSetupListInput,
): Promise<{
  rows: AgentSetupListItem[];
  total: number;
  page: number;
  pageSize: number;
}> {
  const where = buildWhere(viewer, filters);
  const orderBy = [
    { [filters.sort]: filters.order },
    { id: 'asc' },
  ] as Prisma.AgentSetupOrderByWithRelationInput[];

  const [rows, total] = await Promise.all([
    prisma.agentSetup.findMany({
      where,
      orderBy,
      skip: (filters.page - 1) * filters.pageSize,
      take: filters.pageSize,
      select: LIST_SELECT,
    }),
    prisma.agentSetup.count({ where }),
  ]);

  return { rows: rows.map(toListItem), total, page: filters.page, pageSize: filters.pageSize };
}

export type AgentSetupExportRow = AgentSetupListItem & {
  programsText: string;
  skillsText: string;
  configFilesText: string;
};

/** Экспорт списка (до 5000 строк) с учётом фильтров, включая вложенные списки. */
export async function listAgentSetupsForExport(
  viewer: ActionUser | null,
  filters: Omit<AgentSetupListInput, 'page' | 'pageSize'>,
): Promise<AgentSetupExportRow[]> {
  const rows = await prisma.agentSetup.findMany({
    where: buildWhere(viewer, { ...filters, page: 1, pageSize: 100 }),
    orderBy: [
      { [filters.sort]: filters.order },
      { id: 'asc' },
    ] as Prisma.AgentSetupOrderByWithRelationInput[],
    take: 5000,
    select: { ...LIST_SELECT, programs: true, skills: true, configFiles: true },
  });

  const join = (items: AgentSetupItem[]): string =>
    items.map((item) => (item.url === '' ? item.name : `${item.name} (${item.url})`)).join('; ');

  return rows.map((row) => ({
    ...toListItem(row),
    programsText: join(readSetupItems(row.programs)),
    skillsText: join(readSetupItems(row.skills)),
    configFilesText: join(readSetupItems(row.configFiles)),
  }));
}

/** Варианты для выбора в карточке разработки. */
export async function listAgentSetupOptions(): Promise<
  { id: string; slug: string; title: string }[]
> {
  return prisma.agentSetup.findMany({
    where: { deletedAt: null },
    orderBy: { title: 'asc' },
    take: 500,
    select: { id: true, slug: true, title: true },
  });
}

export async function listAgentSetupAuthors(
  viewer: ActionUser | null,
): Promise<{ id: string; name: string; setupsCount: number }[]> {
  const grouped = await prisma.agentSetup.groupBy({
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
      setupsCount: row._count._all,
    }))
    .sort((a, b) => a.name.localeCompare(b.name, 'ru'));
}

export async function getAgentSetupBySlug(
  slug: string,
  viewer: ActionUser | null,
): Promise<AgentSetupDetail> {
  const row = await prisma.agentSetup.findUnique({
    where: { slug },
    select: {
      ...LIST_SELECT,
      deletedAt: true,
      programs: true,
      skills: true,
      configFiles: true,
      pdfAttachment: { select: { id: true, originalName: true, size: true, deletedAt: true } },
      tasks: {
        where: { deletedAt: null },
        orderBy: { updatedAt: 'desc' },
        select: { slug: true, title: true, isPublic: true },
      },
    },
  });

  if (row === null) {
    throw new AppError('NOT_FOUND', 'Настройки компьютера не найдены');
  }

  if (row.deletedAt !== null) {
    throw new AppError('NOT_FOUND', 'Настройки компьютера не найдены');
  }

  if (viewer === null && !row.isPublic) {
    throw new AppError('FORBIDDEN', 'Настройки компьютера недоступны');
  }

  return {
    ...toListItem(row),
    programs: readSetupItems(row.programs),
    skills: readSetupItems(row.skills),
    configFiles: readSetupItems(row.configFiles),
    pdfAttachment: row.pdfAttachment === null ? null : toPdfInfo(row.pdfAttachment),
    tasks: viewer === null ? row.tasks.filter((task) => task.isPublic) : row.tasks,
    canEdit: viewer !== null && (isAdmin(viewer) || viewer.id === row.authorId),
  };
}

async function generateSlug(title: string): Promise<string> {
  const existing = await prisma.agentSetup.findMany({ select: { slug: true } });

  return uniqueSlug(slugify(title) || 'agent-setup', (candidate) =>
    existing.some((row) => row.slug === candidate),
  );
}

export async function createAgentSetup(
  input: AgentSetupInput,
  author: ActionUser,
): Promise<AgentSetupDetail> {
  const setup = await prisma.agentSetup.create({
    data: {
      slug: await generateSlug(input.title),
      title: input.title,
      os: input.os,
      aiModel: input.aiModel,
      integratorUrl: input.integratorUrl,
      description: input.description,
      programs: input.programs,
      skills: input.skills,
      configFiles: input.configFiles,
      isPublic: input.isPublic,
      authorId: author.id,
    },
    select: { id: true, slug: true },
  });

  await writeAuditLog({
    userId: author.id,
    entityType: 'AgentSetup',
    entityId: setup.id,
    action: 'CREATE',
    payload: { slug: setup.slug, isPublic: input.isPublic },
  });

  return getAgentSetupBySlug(setup.slug, author);
}

async function loadForEdit(slug: string, user: ActionUser) {
  const setup = await prisma.agentSetup.findUnique({
    where: { slug },
    select: { id: true, slug: true, authorId: true, deletedAt: true },
  });

  if (setup === null) {
    throw new AppError('NOT_FOUND', 'Настройки компьютера не найдены');
  }

  if (setup.deletedAt !== null) {
    throw new AppError('NOT_FOUND', 'Настройки компьютера не найдены');
  }

  if (!isAdmin(user) && setup.authorId !== user.id) {
    throw new AppError('FORBIDDEN', 'Нет прав на изменение настроек компьютера');
  }

  return setup;
}

export async function updateAgentSetup(
  input: AgentSetupUpdateInput,
  user: ActionUser,
): Promise<AgentSetupDetail> {
  const setup = await loadForEdit(input.slug, user);

  if (input.pdfAttachmentId !== undefined && input.pdfAttachmentId !== null) {
    const attachment = await prisma.attachment.findFirst({
      where: {
        id: input.pdfAttachmentId,
        entityType: 'AGENT_SETUP',
        entityId: setup.id,
        deletedAt: null,
      },
      select: { id: true },
    });

    if (attachment === null) {
      throw new AppError('VALIDATION', 'Файл не найден среди вложений настройки');
    }
  }

  const updated = await prisma.agentSetup.update({
    where: { id: setup.id },
    data: {
      title: input.title,
      os: input.os,
      aiModel: input.aiModel,
      integratorUrl: input.integratorUrl,
      description: input.description,
      programs: input.programs,
      skills: input.skills,
      configFiles: input.configFiles,
      isPublic: input.isPublic,
      pdfAttachmentId: input.pdfAttachmentId,
    },
    select: { id: true, slug: true },
  });

  await writeAuditLog({
    userId: user.id,
    entityType: 'AgentSetup',
    entityId: updated.id,
    action: 'UPDATE',
    payload: { slug: updated.slug },
  });

  return getAgentSetupBySlug(updated.slug, user);
}

export async function deleteAgentSetup(slug: string, user: ActionUser): Promise<{ id: string }> {
  const setup = await loadForEdit(slug, user);

  await prisma.agentSetup.update({
    where: { id: setup.id },
    data: { deletedAt: new Date() },
  });

  await writeAuditLog({
    userId: user.id,
    entityType: 'AgentSetup',
    entityId: setup.id,
    action: 'DELETE',
    payload: { slug: setup.slug },
  });

  return { id: setup.id };
}
