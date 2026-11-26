import { writeFile } from 'node:fs/promises';

import { expect, test } from '@playwright/test';
import type { BrowserContext, Page } from '@playwright/test';

import { createTask } from './helpers';

/**
 * Финальный приёмочный сценарий AGENTS §14 (пункты 1–2):
 * регистрация → задача → идея → промт → файл результата → версия → публикация →
 * выход → гостевой просмотр карточки и скачивание файла.
 */
test.describe.serial('приёмочный сценарий §14', () => {
  const stamp = Date.now();
  const email = `e2e-accept-${String(stamp)}@example.com`;
  const password = 'Playwright-123';
  const taskTitle = `Приёмка ${String(stamp)}`;
  const marker = `приёмка${String(stamp)}`;
  const fileName = `acceptance-${String(stamp)}.md`;
  const ideaText = '## Идея\nПриёмка **полного** сценария каталога.';

  let context: BrowserContext;
  let page: Page;
  let guestContext: BrowserContext | undefined;
  let slug = '';
  let filePath = '';

  test.beforeAll(async ({ browser }, testInfo) => {
    context = await browser.newContext({ baseURL: test.info().project.use.baseURL });
    page = await context.newPage();

    filePath = testInfo.outputPath(fileName);
    await writeFile(filePath, `# Приёмка\n\n${marker}`, 'utf8');
  });

  test.afterAll(async () => {
    await guestContext?.close();
    await context.close();
  });

  test('регистрация и создание задачи', async () => {
    await page.goto('/register');
    await page.getByLabel('Имя').fill('E2E Приёмка');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Пароль', { exact: true }).fill(password);
    await page.getByLabel('Повторите пароль').fill(password);
    await page.getByRole('button', { name: 'Создать аккаунт' }).click();
    await expect(page).toHaveURL(/\/profile/, { timeout: 60_000 });

    slug = await createTask(page, taskTitle);
    expect(slug).not.toBe('');
  });

  test('идея сохраняется ревизией №1', async () => {
    const ideaCard = page.locator('.ant-card').filter({ hasText: 'Идея (ТЗ)' });

    await ideaCard.locator('textarea').fill(ideaText);
    await ideaCard.getByRole('button', { name: 'Сохранить' }).click();
    await expect(page.getByText('Сохранено как ревизия №1')).toBeVisible({ timeout: 30_000 });
  });

  test('промт добавляется', async () => {
    await page.goto(`/tasks/${slug}/prompts`);
    await page.getByRole('button', { name: 'Добавить промт' }).click();

    const card = page.locator('.ant-card').filter({ hasText: 'Новый промт' });
    await card.locator('textarea').fill(`Сделай отчёт по задаче ${marker}`);
    await page.getByRole('button', { name: 'Сохранить' }).click();

    await expect(page.getByText('Промт 1')).toBeVisible({ timeout: 30_000 });
  });

  test('файл результата загружается', async () => {
    await page.goto(`/tasks/${slug}/results`);
    await page.locator('input[type="file"]').setInputFiles(filePath);

    await expect(page.getByText(`${fileName} загружен`)).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole('link', { name: fileName })).toBeVisible();

    // Состав файлов фиксируется ревизией RESULT (§4.2).
    await page.getByRole('checkbox').first().check();
    await page.getByRole('button', { name: 'Зафиксировать состав файлов (ревизия)' }).click();
    await expect(page.getByText('Результат зафиксирован в ревизии №1')).toBeVisible({
      timeout: 30_000,
    });
  });

  test('версия v1 создаётся и публикуется', async () => {
    await page.goto(`/tasks/${slug}/versions`);
    await page.getByRole('button', { name: 'Создать версию' }).click();

    const modal = page.getByRole('dialog');
    await modal.getByLabel('Идея').check();
    await modal.getByPlaceholder('Название версии (необязательно)').fill('Приёмочный релиз');
    await modal.getByRole('button', { name: 'Опубликовать сразу' }).click();

    await expect(page.getByText('Версия v1 опубликована')).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText('текущая')).toBeVisible();
  });

  test('задача публикуется со статусом «Готово»', async () => {
    await page.goto(`/tasks/${slug}/edit`);
    await page.getByRole('switch', { name: 'Публичная задача' }).click();
    await page
      .locator('.ant-form-item')
      .filter({ hasText: 'Статус' })
      .locator('.ant-select-selector')
      .click();
    await page.locator('.ant-select-item-option').filter({ hasText: 'Готово' }).click();
    await page.locator('form').getByRole('button', { name: 'Сохранить' }).click();

    await expect(page.getByText('Изменения сохранены')).toBeVisible({ timeout: 30_000 });
  });

  test('выход из аккаунта', async () => {
    await page.getByRole('button', { name: /E2E Приёмка/ }).click();
    await page.getByRole('menuitem', { name: 'Выйти' }).click();

    await expect(page.getByRole('link', { name: 'Регистрация' })).toBeVisible({ timeout: 30_000 });
  });

  test('гость находит задачу поиском и видит содержимое', async ({ browser }) => {
    guestContext = await browser.newContext({ baseURL: test.info().project.use.baseURL });
    const guestPage = await guestContext.newPage();

    await guestPage.goto('/tasks');
    await guestPage.locator('#task-search').fill(marker);

    const link = guestPage.getByRole('link', { name: taskTitle });
    await expect(link).toBeVisible({ timeout: 30_000 });

    await guestPage.goto(`/tasks/${slug}`);
    await expect(guestPage.getByRole('heading', { name: taskTitle })).toBeVisible();
    await expect(guestPage.locator('.markdown-body strong').first()).toHaveText('полного');
    await expect(guestPage.getByText('ревизий: 1').first()).toBeVisible();
  });

  test('гость скачивает файл результата', async () => {
    const guestPage = await guestContext?.newPage();

    if (guestPage === undefined) {
      test.skip(true, 'нет гостевого контекста');
      return;
    }

    await guestPage.goto(`/tasks/${slug}`);
    const link = guestPage.getByRole('link', { name: fileName });
    await expect(link).toBeVisible();

    const response = await guestContext?.request.get((await link.getAttribute('href')) ?? '');

    expect(response?.status()).toBe(200);
    expect(await response?.text()).toContain(marker);
  });

  test('гость не видит приватные задачи и админку', async () => {
    const guestPage = await guestContext?.newPage();

    if (guestPage === undefined) {
      test.skip(true, 'нет гостевого контекста');
      return;
    }

    await guestPage.goto('/tasks?publicity=private');
    await expect(guestPage.getByText(taskTitle)).toHaveCount(0);

    await guestPage.goto('/admin');
    await expect(guestPage).toHaveURL(/\/login|\/tasks/);
  });
});
