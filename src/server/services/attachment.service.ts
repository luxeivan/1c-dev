import { randomUUID } from 'node:crypto';

import type { Attachment } from '@prisma/client';

import { logger } from '@/lib/logger';
import { checksum } from '@/lib/utils/checksum';
import { fileExtension, validateUpload } from '@/lib/utils/files';
import { checkMagicBytes } from '@/lib/utils/magic-bytes';
import { prisma } from '@/server/db';
import { AppError } from '@/server/errors';
import { writeAuditLog } from '@/server/services/audit.service';
import {
  canViewEntity,
  ENTITY_KIND_LABELS,
  findEntityById,
  requireEntityForEdit,
  requireEntityForView,
  type EntityKindValue,
} from '@/server/services/entity-access';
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
  /** true, если такой же файл (по checksum) уже был у сущности и переиспользован. */
  deduplicated: boolean;
};

export type UploadInput = {
  entityType: EntityKindValue;
  entitySlug: string;
  originalName: string;
  mimeType: string;
  data: Buffer;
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

/**
 * Загрузка файла (§7.6): проверка расширения/размера/magic bytes,
 * дедупликация по checksum в рамках сущности, запись в локальное хранилище.
 */
export async function uploadEntityAttachment(
  input: UploadInput,
  user: ActionUser,
): Promise<UploadResult> {
  const entity = await requireEntityForEdit(input.entityType, input.entitySlug, user);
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
    where: {
      entityType: input.entityType,
      entityId: entity.id,
      checksum: fileChecksum,
      deletedAt: null,
    },
    select: ATTACHMENT_SELECT,
  });

  if (existing !== null) {
    logger.debug(
      { entityType: input.entityType, entitySlug: entity.slug, attachmentId: existing.id },
      'Файл с таким checksum уже есть — переиспользуем',
    );

    return { attachment: toInfo(existing), deduplicated: true };
  }

  const extension = fileExtension(input.originalName);
  const storagePath = `${entity.id}/${randomUUID()}.${extension}`;

  await getStorage().put(storagePath, input.data);

  const created = await prisma.attachment.create({
    data: {
      entityType: input.entityType,
      entityId: entity.id,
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
    payload: {
      entityType: input.entityType,
      entitySlug: entity.slug,
      originalName: created.originalName,
      size: created.size,
    },
  });

  return { attachment: toInfo(created), deduplicated: false };
}

/** Загрузка вложения в разработку (совместимый вызов для существующих форм). */
export async function uploadAttachment(
  input: { taskSlug: string; originalName: string; mimeType: string; data: Buffer },
  user: ActionUser,
): Promise<UploadResult> {
  return uploadEntityAttachment({ ...input, entityType: 'TASK', entitySlug: input.taskSlug }, user);
}

/** Активные вложения сущности. */
export async function listEntityAttachments(
  entityType: EntityKindValue,
  entitySlug: string,
  viewer: ActionUser | null,
): Promise<AttachmentInfo[]> {
  const entity = await requireEntityForView(entityType, entitySlug, viewer);

  const rows = await prisma.attachment.findMany({
    where: { entityType, entityId: entity.id, deletedAt: null },
    orderBy: { createdAt: 'desc' },
    select: ATTACHMENT_SELECT,
  });

  return rows.map(toInfo);
}

/** Активные вложения разработки (для страницы результатов и карточки). */
export async function listTaskAttachments(
  taskSlug: string,
  viewer: ActionUser | null,
): Promise<AttachmentInfo[]> {
  return listEntityAttachments('TASK', taskSlug, viewer);
}

/** Вложения из payload ревизии RESULT с проверкой, что они принадлежат сущности. */
export async function loadAttachmentsByIds(
  entityType: EntityKindValue,
  entityId: string,
  ids: readonly string[],
): Promise<AttachmentInfo[]> {
  if (ids.length === 0) {
    return [];
  }

  const rows = await prisma.attachment.findMany({
    where: { entityType, entityId, id: { in: [...ids] }, deletedAt: null },
    select: ATTACHMENT_SELECT,
  });

  const byId = new Map(rows.map((row) => [row.id, toInfo(row)]));

  return ids.map((id) => byId.get(id)).filter((item): item is AttachmentInfo => item !== undefined);
}

/** Файл для скачивания с проверкой видимости сущности-владельца (§7.6). */
export async function getAttachmentForDownload(
  id: string,
  viewer: ActionUser | null,
): Promise<{ attachment: Attachment; data: Buffer }> {
  const attachment = await prisma.attachment.findUnique({ where: { id } });

  if (attachment === null) {
    throw new AppError('NOT_FOUND', 'Файл не найден');
  }

  if (attachment.deletedAt !== null) {
    throw new AppError('NOT_FOUND', 'Файл не найден');
  }

  const entity = await findEntityById(attachment.entityType, attachment.entityId);

  if (entity === null) {
    throw new AppError('NOT_FOUND', 'Файл не найден');
  }

  if (!canViewEntity(viewer, entity)) {
    throw new AppError('FORBIDDEN', `${ENTITY_KIND_LABELS[attachment.entityType]} недоступна`);
  }

  const data = await getStorage().get(attachment.storagePath);

  return { attachment, data };
}

/** Найти активное вложение сущности по id (для привязки PDF/картинок). */
export async function findEntityAttachment(
  entityType: EntityKindValue,
  entityId: string,
  id: string,
): Promise<AttachmentInfo | null> {
  const row = await prisma.attachment.findFirst({
    where: { id, entityType, entityId, deletedAt: null },
    select: ATTACHMENT_SELECT,
  });

  return row === null ? null : toInfo(row);
}
