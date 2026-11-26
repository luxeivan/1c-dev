import { describe, expect, it } from 'vitest';

import {
  DEFAULT_ALLOWED_EXTENSIONS,
  DEFAULT_GIT_DOMAIN_WHITELIST,
  MAX_ATTACHMENTS_PER_REVISION,
  getAppConfig,
} from '@/lib/constants';

describe('getAppConfig', () => {
  it('возвращает значения по умолчанию при пустом env', () => {
    const config = getAppConfig({});

    expect(config.maxUploadSizeMb).toBe(100);
    expect(config.allowedExtensions).toEqual([...DEFAULT_ALLOWED_EXTENSIONS]);
    expect(config.gitDomainWhitelist).toEqual([...DEFAULT_GIT_DOMAIN_WHITELIST]);
    expect(config.logLevel).toBe('info');
  });

  it('читает и нормализует списки из env', () => {
    const config = getAppConfig({
      ALLOWED_EXTENSIONS: ' ZIP, pdf ,,EPF ',
      GIT_DOMAIN_WHITELIST: 'GitHub.com',
      MAX_UPLOAD_SIZE_MB: '15',
      LOG_LEVEL: 'warn',
    });

    expect(config.allowedExtensions).toEqual(['zip', 'pdf', 'epf']);
    expect(config.gitDomainWhitelist).toEqual(['github.com']);
    expect(config.maxUploadSizeMb).toBe(15);
    expect(config.logLevel).toBe('warn');
  });

  it('игнорирует некорректный лимит размера', () => {
    expect(getAppConfig({ MAX_UPLOAD_SIZE_MB: '-5' }).maxUploadSizeMb).toBe(100);
    expect(getAppConfig({ MAX_UPLOAD_SIZE_MB: 'abc' }).maxUploadSizeMb).toBe(100);
  });

  it('держит лимит вложений на ревизию', () => {
    expect(MAX_ATTACHMENTS_PER_REVISION).toBe(10);
  });
});
