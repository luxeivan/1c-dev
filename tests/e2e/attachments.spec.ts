import { writeFile } from 'node:fs/promises';

import { expect, test } from '@playwright/test';
import type { BrowserContext, Page } from '@playwright/test';

/**
 * Этап 5: вложения — загрузка, дедупликация, фиксация в ревизии RESULT, скачивание гостем.
 */
test.describe.serial('вложения', () => {
  const stamp = Date.now();
  const email = `e2e-files-${String(stamp)}@example.com`;
  const password = 'Playwright-123';
  const taskTitle = `E2E файлы ${String(stamp)}`;
  const fileName = `result-${String(stamp)}.md`;
  const fileBody = `# Результат\n\nСгенерировано ${String(stamp)}`;

  let context: BrowserContext;
  let page: Page;
  let slug = '';
  let filePath = '';

  test.beforeAll(async ({ browser }, testInfo) => {
    context = await browser.newContext({ baseURL: test.info().project.use.baseURL });
    page = await context.newPage();

    filePath = testInfo.outputPath(fileName);
    await writeFile(filePath, fileBody, 'utf8');
  });

  test.afterAll(async () => {
    await context.close();
  });

  test('регистрация и создание задачи', async () => {
    await page.goto('/register');
    await page.getByLabel('Имя').fill('E2E Файлы');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Пароль', { exact: true }).fill(password);
    await page.getByLabel('Повторите пароль').fill(password);
    await page.getByRole('button', { name: 'Создать аккаунт' }).click();
    await expect(page).toHaveURL(/\/profile/, { timeout: 60_000 });

    await page.goto('/tasks/new');
    await page.getByLabel('Название').fill(taskTitle);
    await page.getByRole('button', { name: 'Создать задачу' }).click();
    await expect(page).toHaveURL(/\/tasks\/[a-z0-9-]+\/edit/, { timeout: 30_000 });

    slug = new URL(page.url()).pathname.split('/')[2] ?? '';
  });

  test('файл загружается и попадает в список', async () => {
    await page.goto(`/tasks/${slug}/results`);

    await page.locator('input[type="file"]').setInputFiles(filePath);

    await expect(page.getByText(`${fileName} загружен`)).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole('link', { name: fileName })).toBeVisible();
  });

  test('повторная загрузка того же файла дедуплицируется', async () => {
    await page.goto(`/tasks/${slug}/results`);

    await page.locator('input[type="file"]').setInputFiles(filePath);

    await expect(page.getByText(/такой файл уже был — переиспользован/)).toBeVisible({
      timeout: 30_000,
    });
    await expect(page.getByRole('link', { name: fileName })).toHaveCount(1);
  });

  test('недопустимое расширение отклоняется', async ({}, testInfo) => {
    const badPath = testInfo.outputPath('virus.exe');
    await writeFile(badPath, 'MZ', 'utf8');

    await page.goto(`/tasks/${slug}/results`);
    await page.locator('input[type="file"]').setInputFiles(badPath);

    await expect(page.getByText(/Расширение .exe не разрешено/)).toBeVisible({ timeout: 30_000 });
  });

  test('состав файлов фиксируется в ревизии результата', async () => {
    await page.goto(`/tasks/${slug}/results`);

    await page.getByRole('checkbox').first().check();
    await page.getByRole('button', { name: 'Зафиксировать состав файлов (ревизия)' }).click();

    await expect(page.getByText('Результат зафиксирован в ревизии №1')).toBeVisible({
      timeout: 30_000,
    });
    await expect(page.getByText('ревизий результата: 1')).toBeVisible();
  });

  test('файл доступен только после публикации задачи', async () => {
    // Приватную задачу гость не видит — ссылка на файл отдаёт 403/404.
    const privateLink = await page
      .goto(`/tasks/${slug}/results`)
      .then(() => page.getByRole('link', { name: fileName }).getAttribute('href'));

    expect(privateLink).toContain('/api/files/');

    const guestContext = await context.browser()?.newContext({
      baseURL: test.info().project.use.baseURL,
    });

    if (guestContext === undefined || guestContext === null) {
      return;
    }

    const denied = await guestContext.request.get(privateLink ?? '');
    expect(denied.status()).toBe(403);

    await guestContext.close();
  });

  test('гость скачивает результат опубликованной задачи', async () => {
    await page.goto(`/tasks/${slug}/edit`);
    await page.getByRole('switch').click();
    await page
      .locator('.ant-form-item')
      .filter({ hasText: 'Статус' })
      .locator('.ant-select-selector')
      .click();
    await page.locator('.ant-select-item-option').filter({ hasText: 'Готово' }).click();
    await page.locator('form').getByRole('button', { name: 'Сохранить' }).click();
    await expect(page.getByText('Изменения сохранены')).toBeVisible({ timeout: 30_000 });

    const guestContext = await context.browser()?.newContext({
      baseURL: test.info().project.use.baseURL,
    });

    if (guestContext === undefined || guestContext === null) {
      return;
    }

    const guestPage = await guestContext.newPage();
    await guestPage.goto(`/tasks/${slug}`);

    const link = guestPage.getByRole('link', { name: fileName });
    await expect(link).toBeVisible();

    const href = await link.getAttribute('href');
    const response = await guestContext.request.get(href ?? '');

    expect(response.status()).toBe(200);
    expect(await response.text()).toContain('Сгенерировано');

    await guestContext.close();
  });
});
