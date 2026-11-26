import { DEFAULT_ALLOWED_EXTENSIONS, DEFAULT_MAX_UPLOAD_SIZE_MB } from '@/lib/constants';
import { prisma } from '@/server/db';
import { writeAuditLog } from '@/server/services/audit.service';

export type UploadSettings = {
  allowedExtensions: string[];
  maxUploadSizeMb: number;
};

const KEY_EXTENSIONS = 'uploads.allowedExtensions';
const KEY_MAX_SIZE = 'uploads.maxSizeMb';

function readStringArray(value: unknown): string[] | null {
  if (!Array.isArray(value)) {
    return null;
  }

  const items = value.filter((item): item is string => typeof item === 'string');

  return items.length > 0 ? items.map((item) => item.toLowerCase().replace(/^\./, '')) : null;
}

/**
 * Настройки загрузок: `Setting` → env → дефолты (§7.6, §10.3).
 * Значения из админки имеют приоритет.
 */
export async function getUploadSettings(): Promise<UploadSettings> {
  const rows = await prisma.setting.findMany({
    where: { key: { in: [KEY_EXTENSIONS, KEY_MAX_SIZE] } },
    select: { key: true, value: true },
  });

  const byKey = new Map(rows.map((row) => [row.key, row.value]));

  const fromSetting = readStringArray(byKey.get(KEY_EXTENSIONS));
  const fromEnv = process.env.ALLOWED_EXTENSIONS?.split(',')
    .map((item) => item.trim().toLowerCase().replace(/^\./, ''))
    .filter((item) => item !== '');

  const maxFromSetting = byKey.get(KEY_MAX_SIZE);
  const maxFromEnv = Number(process.env.MAX_UPLOAD_SIZE_MB);

  return {
    allowedExtensions:
      fromSetting ??
      (fromEnv !== undefined && fromEnv.length > 0 ? fromEnv : [...DEFAULT_ALLOWED_EXTENSIONS]),
    maxUploadSizeMb:
      typeof maxFromSetting === 'number' && Number.isFinite(maxFromSetting) && maxFromSetting > 0
        ? maxFromSetting
        : Number.isFinite(maxFromEnv) && maxFromEnv > 0
          ? maxFromEnv
          : DEFAULT_MAX_UPLOAD_SIZE_MB,
  };
}

/** Полные настройки загрузок для админки. */
export async function readSettings(): Promise<UploadSettings> {
  return getUploadSettings();
}

/** Сохранение настроек загрузок в `Setting` (§5.4). */
export async function saveUploadSettings(
  input: UploadSettings,
  actor: { id: string },
): Promise<UploadSettings> {
  await prisma.$transaction([
    prisma.setting.upsert({
      where: { key: KEY_MAX_SIZE },
      create: { key: KEY_MAX_SIZE, value: input.maxUploadSizeMb },
      update: { value: input.maxUploadSizeMb },
    }),
    prisma.setting.upsert({
      where: { key: KEY_EXTENSIONS },
      create: { key: KEY_EXTENSIONS, value: input.allowedExtensions },
      update: { value: input.allowedExtensions },
    }),
  ]);

  await writeAuditLog({
    userId: actor.id,
    entityType: 'Setting',
    entityId: 'uploads',
    action: 'UPDATE',
    payload: { maxUploadSizeMb: input.maxUploadSizeMb, allowedExtensions: input.allowedExtensions },
  });

  return getUploadSettings();
}
