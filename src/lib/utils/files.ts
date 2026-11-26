import { DEFAULT_MAX_UPLOAD_SIZE_MB } from '@/lib/constants';

/** Человекочитаемый размер файла (KB, MB, GB). */
export function formatBytes(bytes: number, fractionDigits = 1): string {
  if (!Number.isFinite(bytes) || bytes < 0) {
    return '—';
  }

  if (bytes < 1024) {
    return `${bytes} Б`;
  }

  const units = ['КБ', 'МБ', 'ГБ', 'ТБ'] as const;
  let value = bytes / 1024;
  let unitIndex = 0;

  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }

  return `${value.toFixed(fractionDigits)} ${units[unitIndex]}`;
}

/** Извлекает расширение файла в нижнем регистре (без точки). */
export function fileExtension(filename: string): string {
  const lastDot = filename.lastIndexOf('.');

  if (lastDot <= 0 || lastDot === filename.length - 1) {
    return '';
  }

  return filename.slice(lastDot + 1).toLowerCase();
}

export type FileValidationResult = { ok: true } | { ok: false; reason: string };

/** Проверка расширения и размера загружаемого файла по конфигу. */
export function validateUpload(
  params: { filename: string; sizeBytes: number },
  config: { allowedExtensions: readonly string[]; maxUploadSizeMb?: number },
): FileValidationResult {
  const extension = fileExtension(params.filename);

  if (extension === '') {
    return { ok: false, reason: 'У файла нет расширения' };
  }

  if (!config.allowedExtensions.includes(extension)) {
    return { ok: false, reason: `Расширение .${extension} не разрешено` };
  }

  const maxSizeMb = config.maxUploadSizeMb ?? DEFAULT_MAX_UPLOAD_SIZE_MB;

  if (params.sizeBytes > maxSizeMb * 1024 * 1024) {
    return { ok: false, reason: `Файл больше ${maxSizeMb} МБ` };
  }

  if (params.sizeBytes <= 0) {
    return { ok: false, reason: 'Пустой файл' };
  }

  return { ok: true };
}
