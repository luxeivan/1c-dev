import { describe, expect, it } from 'vitest';

import { fileExtension, formatBytes, validateUpload } from '@/lib/utils/files';

describe('formatBytes', () => {
  it('показывает байты без дробной части', () => {
    expect(formatBytes(512)).toBe('512 Б');
  });

  it('переводит в КБ/МБ/ГБ', () => {
    expect(formatBytes(2048)).toBe('2.0 КБ');
    expect(formatBytes(5 * 1024 * 1024)).toBe('5.0 МБ');
    expect(formatBytes(3 * 1024 * 1024 * 1024)).toBe('3.0 ГБ');
  });

  it('возвращает прочерк для некорректного значения', () => {
    expect(formatBytes(Number.NaN)).toBe('—');
    expect(formatBytes(-1)).toBe('—');
  });
});

describe('fileExtension', () => {
  it('извлекает расширение в нижнем регистре', () => {
    expect(fileExtension('Archive.ZIP')).toBe('zip');
  });

  it('возвращает пустую строку без расширения', () => {
    expect(fileExtension('README')).toBe('');
    expect(fileExtension('.gitignore')).toBe('');
    expect(fileExtension('file.')).toBe('');
  });
});

describe('validateUpload', () => {
  const config = { allowedExtensions: ['zip', 'epf'], maxUploadSizeMb: 1 };

  it('пропускает разрешённый файл', () => {
    expect(validateUpload({ filename: 'a.zip', sizeBytes: 1024 }, config)).toEqual({ ok: true });
  });

  it('отклоняет запрещённое расширение', () => {
    const result = validateUpload({ filename: 'a.exe', sizeBytes: 1024 }, config);

    expect(result.ok).toBe(false);
  });

  it('отклоняет файл больше лимита', () => {
    const result = validateUpload({ filename: 'a.zip', sizeBytes: 2 * 1024 * 1024 }, config);

    expect(result).toEqual({ ok: false, reason: 'Файл больше 1 МБ' });
  });

  it('отклоняет пустой файл и файл без расширения', () => {
    expect(validateUpload({ filename: 'a.zip', sizeBytes: 0 }, config).ok).toBe(false);
    expect(validateUpload({ filename: 'noext', sizeBytes: 10 }, config).ok).toBe(false);
  });
});
