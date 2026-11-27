import { randomUUID } from 'node:crypto';

import type { Attachment } from '@prisma/client';

import { logger } from '@/lib/logger';
import { checksum } from '@/lib/utils/checksum';
import { fileExtension, validateUpload } from '@/lib/utils/files';
import { checkMagicBytes } from '@/lib/utils/magic-bytes';
import { prisma } from '@/server/db';
import { AppError } from '@/server/errors';
import { canEditTask, canViewTask } from '@/server/middleware/rbac';
import { writeAuditLog } from '@/server/services/audit.service';
import { getUploadSettings } from '@/server/services/setting.service';
import type { ActionUser } from '@/server/services/task.service';
import { getStorage } from '@/server/storage/local';

export type AttachmentInfo = {
  id: string;
  originalName: string;
  mimeType: string;
  size: number;
  checksum: string;
  createdAt: Date;
  uploadedByName: string;
};

export type UploadResult = {
  attachment: AttachmentInfo;
  /** true, если такой же файл (по checksum) уже был в разработке и переиспользован. */
  deduplicated: boolean;
};

const ATTACHMENT_SELECT = {
  id: true,
  originalName: true,
  mimeType: true,
  size: true,
  checksum: true,
  createdAt: true,
  uploadedBy: { select: { name: true } },
} as const;

type AttachmentRow = {
  id: string;
  originalName: string;
  mimeType: string;
  size: number;
  checksum: string;
  createdAt: Date;
  uploadedBy: { name: string };
};

function toInfo(row: AttachmentRow): AttachmentInfo {
  return {
    id: row.id,
    originalName: row.originalName,
    mimeType: row.mimeType,
    size: row.size,
    checksum: row.checksum,
    createdAt: row.createdAt,
    uploadedByName: row.uploadedBy.name,
  };
}

async function loadTaskForAccess(taskSlug: string, user: ActionUser) {
  const task = await prisma.task.findUnique({
    where: { slug: taskSlug },
    select: { id: true, slug: true, authorId: true, isPublic: true, status: true, deletedAt: true },
  });

  if (task === null) {
    throw new AppError('NOT_FOUND', 'Разработка не найдена');
  }

  if (!canEditTask(user, task)) {
    throw new AppError('FORBIDDEN', 'Нет прав на изменение разработки');
  }

  return task;
}

/**
 * Загрузка файла (§7.6): проверка расширения/размера/magic bytes,
 * дедупликация по checksum в рамках разработки, запись в локальное хранилище.
 */
export async function uploadAttachment(
  input: {
    taskSlug: string;
    originalName: string;
    mimeType: string;
    data: Buffer;
  },
  user: ActionUser,
): Promise<UploadResult> {
  const task = await loadTaskForAccess(input.taskSlug, user);
  const settings = await getUploadSettings();

  const validation = validateUpload(
    { filename: input.originalName, sizeBytes: input.data.length },
    settings,
  );

  if (!validation.ok) {
    throw new AppError('VALIDATION', validation.reason);
  }

  const magic = checkMagicBytes(fileExtension(input.originalName), input.data);

  if (!magic.ok) {
    throw new AppError('VALIDATION', magic.reason);
  }

  const fileChecksum = checksum(input.data);
  const existing = await prisma.attachment.findFirst({
    where: { taskId: task.id, checksum: fileChecksum, deletedAt: null },
    select: ATTACHMENT_SELECT,
  });

  if (existing !== null) {
    logger.debug(
      { taskSlug: task.slug, attachmentId: existing.id },
      'Файл с таким checksum уже есть — переиспользуем',
    );

    return { attachment: toInfo(existing), deduplicated: true };
  }

  const extension = fileExtension(input.originalName);
  const storagePath = `${task.id}/${randomUUID()}.${extension}`;

  await getStorage().put(storagePath, input.data);

  const created = await prisma.attachment.create({
    data: {
      taskId: task.id,
      filename: storagePath.split('/').at(-1) ?? storagePath,
      originalName: input.originalName,
      mimeType: input.mimeType,
      size: input.data.length,
      checksum: fileChecksum,
      storagePath,
      uploadedById: user.id,
    },
    select: ATTACHMENT_SELECT,
  });

  await writeAuditLog({
    userId: user.id,
    entityType: 'Attachment',
    entityId: created.id,
    action: 'CREATE',
    payload: { taskSlug: task.slug, originalName: created.originalName, size: created.size },
  });

  return { attachment: toInfo(created), deduplicated: false };
}

/** Активные вложения разработки (для страницы результатов и карточки). */
export async function listTaskAttachments(
  taskSlug: string,
  viewer: ActionUser | null,
): Promise<AttachmentInfo[]> {
  const task = await prisma.task.findUnique({
    where: { slug: taskSlug },
    select: { id: true, authorId: true, isPublic: true, status: true, deletedAt: true },
  });

  if (task === null) {
    throw new AppError('NOT_FOUND', 'Разработка не найдена');
  }

  if (!canViewTask(viewer, task)) {
    throw new AppError('FORBIDDEN', 'Разработка недоступна');
  }

  const rows = await prisma.attachment.findMany({
    where: { taskId: task.id, deletedAt: null },
    orderBy: { createdAt: 'desc' },
    select: ATTACHMENT_SELECT,
  });

  return rows.map(toInfo);
}

/** Вложения из payload ревизии RESULT с проверкой, что они принадлежат разработке. */
export async function loadAttachmentsByIds(
  taskId: string,
  ids: readonly string[],
): Promise<AttachmentInfo[]> {
  if (ids.length === 0) {
    return [];
  }

  const rows = await prisma.attachment.findMany({
    where: { taskId, id: { in: [...ids] }, deletedAt: null },
    select: ATTACHMENT_SELECT,
  });

  const byId = new Map(rows.map((row) => [row.id, toInfo(row)]));

  return ids.map((id) => byId.get(id)).filter((item): item is AttachmentInfo => item !== undefined);
}

/** Файл для скачивания с проверкой видимости разработки (§7.6). */
export async function getAttachmentForDownload(
  id: string,
  viewer: ActionUser | null,
): Promise<{ attachment: Attachment; data: Buffer }> {
  const attachment = await prisma.attachment.findUnique({
    where: { id },
    include: {
      task: {
        select: { id: true, authorId: true, isPublic: true, status: true, deletedAt: true },
      },
    },
  });

  if (attachment === null) {
    throw new AppError('NOT_FOUND', 'Файл не найден');
  }

  if (attachment.deletedAt !== null) {
    throw new AppError('NOT_FOUND', 'Файл не найден');
  }

  if (!canViewTask(viewer, attachment.task)) {
    throw new AppError('FORBIDDEN', 'Файл недоступен');
  }

  const data = await getStorage().get(attachment.storagePath);

  return { attachment, data };
}
