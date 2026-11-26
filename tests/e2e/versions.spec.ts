import { expect, test } from '@playwright/test';
import type { BrowserContext, Page } from '@playwright/test';

import { createTask } from './helpers';

/**
 * Этап 7: ручные версии-релизы — снимок, публикация, diff и откат.
 */
test.describe.serial('версии', () => {
  const stamp = Date.now();
  const email = `e2e-versions-${String(stamp)}@example.com`;
  const password = 'Playwright-123';
  const taskTitle = `E2E версии ${String(stamp)}`;

  const ideaV1 = '## Идея\nПервая версия текста.';
  const ideaV2 = '## Идея\nВторая версия текста.';

  let context: BrowserContext;
  let page: Page;
  let slug = '';

  test.beforeAll(async ({ browser }) => {
    context = await browser.newContext({ baseURL: test.info().project.use.baseURL });
    page = await context.newPage();
  });

  test.afterAll(async () => {
    await context.close();
  });

  test('регистрация, задача и первая ревизия идеи', async () => {
    await page.goto('/register');
    await page.getByLabel('Имя').fill('E2E Версии');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Пароль', { exact: true }).fill(password);
    await page.getByLabel('Повторите пароль').fill(password);
    await page.getByRole('button', { name: 'Создать аккаунт' }).click();
    await expect(page).toHaveURL(/\/profile/, { timeout: 60_000 });

    slug = await createTask(page, taskTitle);

    const ideaCard = page.locator('.ant-card').filter({ hasText: 'Идея (ТЗ)' });
    await ideaCard.locator('textarea').fill(ideaV1);
    await ideaCard.getByRole('button', { name: 'Сохранить' }).click();
    await expect(page.getByText('Сохранено как ревизия №1')).toBeVisible({ timeout: 30_000 });
  });

  test('версия v1 создаётся и сразу публикуется', async () => {
    await page.goto(`/tasks/${slug}/versions`);
    await page.getByRole('button', { name: 'Создать версию' }).click();

    const modal = page.getByRole('dialog');
    await modal.getByLabel('Идея').check();
    await modal.getByPlaceholder('Название версии (необязательно)').fill('Первый релиз');
    await modal.getByRole('button', { name: 'Опубликовать сразу' }).click();

    await expect(page.getByText('Версия v1 опубликована')).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText('v1', { exact: true })).toBeVisible();
    await expect(page.getByText('текущая')).toBeVisible();
    await expect(page.getByText('Первый релиз')).toBeVisible();
  });

  test('вторая ревизия идеи и версия v2', async () => {
    await page.goto(`/tasks/${slug}/edit`);
    const ideaCard = page.locator('.ant-card').filter({ hasText: 'Идея (ТЗ)' });
    await ideaCard.locator('textarea').fill(ideaV2);
    await ideaCard.getByRole('button', { name: 'Сохранить' }).click();
    await expect(page.getByText('Сохранено как ревизия №2')).toBeVisible({ timeout: 30_000 });

    await page.goto(`/tasks/${slug}/versions`);
    await page.getByRole('button', { name: 'Создать версию' }).click();

    const modal = page.getByRole('dialog');
    await modal.getByLabel('Идея').check();
    await modal.getByPlaceholder('Название версии (необязательно)').fill('Второй релиз');

    // выбираем вторую ревизию элемента
    await modal.locator('.ant-select').first().click();
    await page.locator('.ant-select-item-option').filter({ hasText: 'v2' }).first().click();
    await modal.getByRole('button', { name: 'Опубликовать сразу' }).click();

    await expect(page.getByText('Версия v2 опубликована')).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText('Второй релиз')).toBeVisible();
  });

  test('diff между версиями показывает изменение текста', async () => {
    const row = page.getByRole('row', { name: /v2/ });
    await row.getByRole('button', { name: 'Diff' }).click();

    const modal = page.getByRole('dialog');
    await expect(modal.getByText('v1 → v2')).toBeVisible();
    await expect(modal.getByText('изменён')).toBeVisible();
    await expect(modal.locator('.diff-line--add').first()).toContainText('Вторая версия');

    await modal.getByRole('button', { name: 'Close' }).click();
  });

  test('откат на v1 создаёт новые ревизии и возвращает текст', async () => {
    const row = page.getByRole('row', { name: /v1/ });
    await row.getByRole('button', { name: 'Откатить' }).click();

    const confirm = page.getByRole('dialog').filter({ hasText: 'Откатиться на v1?' });
    await confirm.getByRole('button', { name: 'Откатить' }).click();

    await expect(page.getByText(/Откат выполнен, новых ревизий: 1/)).toBeVisible({
      timeout: 30_000,
    });
    await expect(page.getByRole('row', { name: /v1/ }).getByText('текущая')).toBeVisible();

    await page.goto(`/tasks/${slug}/edit`);
    const ideaCard = page.locator('.ant-card').filter({ hasText: 'Идея (ТЗ)' });
    await expect(ideaCard.locator('textarea')).toHaveValue(ideaV1);
  });
});
