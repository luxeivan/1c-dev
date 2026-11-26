/**
 * Общие константы приложения и конфигурация, читаемая из env.
 * Ничего секретного здесь быть не должно — только «безопасные» значения по умолчанию.
 */

export const APP_NAME = 'Каталог 1С-разработок';

export const APP_TAGLINE =
  'Разработки на 1С, созданные ИИ-агентом: идеи, промты, результаты, версии и история ревизий.';

export const SCHEMA_VERSION = 1;

export const DEFAULT_MAX_UPLOAD_SIZE_MB = 100;

export const DEFAULT_ALLOWED_EXTENSIONS = [
  'zip',
  'rar',
  '7z',
  'tar',
  'gz',
  'tgz',
  'pdf',
  'png',
  'jpg',
  'jpeg',
  'gif',
  'webp',
  'xlsx',
  'xls',
  'docx',
  'doc',
  'md',
  'txt',
  'cf',
  'epf',
  'erf',
  'cfe',
] as const;

export const DEFAULT_GIT_DOMAIN_WHITELIST = ['github.com', 'gitlab.com', 'bitbucket.org'] as const;

export const MAX_ATTACHMENTS_PER_REVISION = 10;

export const RATE_LIMIT = {
  attempts: 5,
  windowMs: 60_000,
} as const;

export const MAX_SEARCH_QUERY_LENGTH = 200;

export const ELEMENT_KIND_LABELS = {
  IDEA: 'Идея',
  PROMPT: 'Промт',
  RESULT: 'Результат',
  EXTRA_DESC: 'Доп. описание',
  APP_AREA: 'Область применения',
} as const;

export const TASK_STATUS_LABELS = {
  DRAFT: 'Черновик',
  IN_PROGRESS: 'В работе',
  DONE: 'Готово',
  ARCHIVED: 'Архив',
} as const;

export const ROLE_LABELS = {
  USER: 'Пользователь',
  ADMIN: 'Администратор',
} as const;

export const LINK_TYPE_LABELS = {
  GIT: 'Git',
  DEMO: 'Демо',
  DOC: 'Документация',
  OTHER: 'Другое',
} as const;

export const CUSTOM_FIELD_TYPE_LABELS = {
  TEXT: 'Текст',
  NUMBER: 'Число',
  DATE: 'Дата',
  SELECT: 'Список',
  BOOLEAN: 'Да/Нет',
} as const;

function splitList(raw: string | undefined, fallback: readonly string[]): string[] {
  if (raw === undefined || raw.trim() === '') {
    return [...fallback];
  }

  return raw
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter((item) => item.length > 0);
}

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  if (raw === undefined) {
    return fallback;
  }

  const parsed = Number.parseInt(raw, 10);

  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export type AppConfig = {
  maxUploadSizeMb: number;
  allowedExtensions: string[];
  gitDomainWhitelist: string[];
  uploadDir: string;
  logLevel: string;
};

export function getAppConfig(env: Record<string, string | undefined> = process.env): AppConfig {
  return {
    maxUploadSizeMb: parsePositiveInt(env.MAX_UPLOAD_SIZE_MB, DEFAULT_MAX_UPLOAD_SIZE_MB),
    allowedExtensions: splitList(env.ALLOWED_EXTENSIONS, DEFAULT_ALLOWED_EXTENSIONS),
    gitDomainWhitelist: splitList(env.GIT_DOMAIN_WHITELIST, DEFAULT_GIT_DOMAIN_WHITELIST),
    uploadDir: env.UPLOAD_DIR ?? '/data/uploads',
    logLevel: env.LOG_LEVEL ?? 'info',
  };
}
