import { mkdir, readFile, stat, unlink, writeFile } from 'node:fs/promises';
import { dirname, join, normalize, resolve, sep } from 'node:path';

export type Storage = {
  put: (key: string, data: Buffer) => Promise<void>;
  get: (key: string) => Promise<Buffer>;
  delete: (key: string) => Promise<void>;
  exists: (key: string) => Promise<boolean>;
};

export class StoragePathError extends Error {
  constructor(key: string) {
    super(`Некорректный путь в хранилище: ${key}`);
    this.name = 'StoragePathError';
  }
}

/**
 * Локальное файловое хранилище (volume `UPLOAD_DIR`).
 * Phase 2 — S3-реализация с тем же интерфейсом (§7.6).
 */
export function createLocalStorage(
  rootDir: string = process.env.UPLOAD_DIR ?? './uploads',
): Storage {
  const root = resolve(rootDir);

  const resolveKey = (key: string): string => {
    const normalizedKey = normalize(key).replaceAll('\\', '/');

    if (
      normalizedKey === '' ||
      normalizedKey.startsWith('..') ||
      normalizedKey.includes('../') ||
      normalizedKey.startsWith('/')
    ) {
      throw new StoragePathError(key);
    }

    const fullPath = resolve(join(root, normalizedKey));

    if (fullPath !== root && !fullPath.startsWith(`${root}${sep}`)) {
      throw new StoragePathError(key);
    }

    return fullPath;
  };

  return {
    async put(key, data) {
      const fullPath = resolveKey(key);
      await mkdir(dirname(fullPath), { recursive: true });
      await writeFile(fullPath, data);
    },

    async get(key) {
      return readFile(resolveKey(key));
    },

    async delete(key) {
      try {
        await unlink(resolveKey(key));
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
          throw error;
        }
      }
    },

    async exists(key) {
      try {
        const info = await stat(resolveKey(key));

        return info.isFile();
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
          return false;
        }

        throw error;
      }
    },
  };
}

let defaultStorage: Storage | null = null;

/** Синглтон хранилища на процесс. */
export function getStorage(): Storage {
  defaultStorage ??= createLocalStorage();

  return defaultStorage;
}
