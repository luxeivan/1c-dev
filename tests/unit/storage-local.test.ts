import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createLocalStorage, StoragePathError } from '@/server/storage/local';

describe('local storage', () => {
  let root = '';
  const storage = () => createLocalStorage(root);

  beforeAll(async () => {
    root = await mkdtemp(join(tmpdir(), '1cdev-storage-'));
  });

  afterAll(async () => {
    await rm(root, { recursive: true, force: true });
  });

  it('put/get/exists/delete цикл', async () => {
    const store = storage();
    const data = Buffer.from('содержимое файла');

    await store.put('task/one.txt', data);

    expect(await store.exists('task/one.txt')).toBe(true);
    expect((await store.get('task/one.txt')).toString()).toBe('содержимое файла');

    await store.delete('task/one.txt');

    expect(await store.exists('task/one.txt')).toBe(false);
  });

  it('delete несуществующего файла не бросает ошибку', async () => {
    await expect(storage().delete('nope/none.txt')).resolves.toBeUndefined();
  });

  it('не выпускает за пределы корня (path traversal)', async () => {
    const store = storage();

    await expect(store.get('../secret.txt')).rejects.toBeInstanceOf(StoragePathError);
    await expect(store.put('../../etc/passwd', Buffer.from('x'))).rejects.toBeInstanceOf(
      StoragePathError,
    );
    await expect(store.exists('/etc/passwd')).rejects.toBeInstanceOf(StoragePathError);
    await expect(store.get('task/../../escape.txt')).rejects.toBeInstanceOf(StoragePathError);
  });

  it('читает файл, созданный вручную в корне', async () => {
    await writeFile(join(root, 'manual.txt'), 'ok');

    expect((await storage().get('manual.txt')).toString()).toBe('ok');
  });
});
