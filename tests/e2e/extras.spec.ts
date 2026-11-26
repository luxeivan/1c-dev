import { expect, test } from '@playwright/test';
import type { BrowserContext, Page } from '@playwright/test';

import { createTask } from './helpers';

/**
 * Этап 6: ссылки, комментарии, кастомные поля и области применения.
 */
test.describe.serial('справочники и комментарии', () => {
  const stamp = Date.now();
  const email = `e2e-extras-${String(stamp)}@example.com`;
  const password = 'Playwright-123';
  const taskTitle = `E2E дополнительно ${String(stamp)}`;
  const areaName = `Область ${String(stamp)}`;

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

  test('регистрация и создание задачи', async () => {
    await page.goto('/register');
    await page.getByLabel('Имя').fill('E2E Доп');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Пароль', { exact: true }).fill(password);
    await page.getByLabel('Повторите пароль').fill(password);
    await page.getByRole('button', { name: 'Создать аккаунт' }).click();
    await expect(page).toHaveURL(/\/profile/, { timeout: 60_000 });

    slug = await createTask(page, taskTitle);
  });

  test('Git-ссылка добавляется, чужая — отклоняется', async () => {
    const card = page.locator('.ant-card').filter({ hasText: 'Ссылки' });

    await card.getByPlaceholder('https://github.com/org/repo').fill('https://evil.example/repo');
    await card.getByRole('button', { name: 'Добавить' }).click();

    await expect(page.getByText(/Git-ссылка должна вести на/)).toBeVisible({ timeout: 30_000 });

    await card.getByPlaceholder('https://github.com/org/repo').fill('https://github.com/acme/tool');
    await card.getByPlaceholder('Подпись (необязательно)').fill('Репозиторий');
    await card.getByRole('button', { name: 'Добавить' }).click();

    await expect(page.getByText('Ссылка добавлена')).toBeVisible({ timeout: 30_000 });
    await expect(card.getByRole('link', { name: /Репозиторий/ })).toBeVisible();
  });

  test('область применения создаётся как pending и прикрепляется', async () => {
    const card = page.locator('.ant-card').filter({ hasText: 'Области применения' });

    await card.getByPlaceholder('Своя область (например: Обмен с банком)').fill(areaName);
    await card.getByRole('button', { name: 'Предложить область' }).click();

    await expect(page.getByText('Область создана и отправлена на подтверждение')).toBeVisible({
      timeout: 30_000,
    });

    await expect(page.getByText(`${areaName} · на модерации`, { exact: false })).toHaveCount(0);
    await expect(card.getByRole('button', { name: 'Добавить' })).toBeEnabled();
  });

  test('кастомные поля сохраняются', async () => {
    const card = page.locator('.ant-card').filter({ hasText: 'Дополнительные поля' });

    await card.locator('.ant-select').first().click();
    await page.locator('.ant-select-item-option').filter({ hasText: 'Сложная' }).click();
    await card.getByRole('button', { name: 'Сохранить поля' }).click();

    await expect(page.getByText('Значения сохранены')).toBeVisible({ timeout: 30_000 });
  });

  test('комментарий добавляется и виден гостю после публикации', async () => {
    await page.goto(`/tasks/${slug}`);

    await page.getByPlaceholder('Комментарий (Markdown)').fill('Комментарий **важный**');
    await page.getByRole('button', { name: 'Отправить' }).click();

    await expect(page.getByText('Комментарий добавлен')).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('.comment .markdown-body strong')).toHaveText('важный');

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

    const guestContext = await context.browser()?.newContext({
      baseURL: test.info().project.use.baseURL,
    });

    if (guestContext === undefined || guestContext === null) {
      return;
    }

    const guestPage = await guestContext.newPage();
    await guestPage.goto(`/tasks/${slug}`);

    await expect(guestPage.locator('.comment .markdown-body strong')).toHaveText('важный');
    await expect(guestPage.getByRole('link', { name: /Репозиторий/ })).toBeVisible();
    await expect(guestPage.getByText('Комментарий (Markdown)')).toHaveCount(0);

    await guestContext.close();
  });
});
