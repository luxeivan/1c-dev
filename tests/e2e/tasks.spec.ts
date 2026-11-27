import { expect, test } from '@playwright/test';
import type { BrowserContext, Page } from '@playwright/test';

import { createTask, register } from './helpers';

/**
 * Этап 3: разработки — гостевой список, создание, публикация, гостевой просмотр,
 * приватность. Один браузерный контекст на serial-набор (сессия сохраняется).
 */
test.describe.serial('разработки', () => {
  const stamp = Date.now();
  const email = `e2e-tasks-${String(stamp)}@example.com`;
  const password = 'Playwright-123';
  const title = `E2E разработка ${String(stamp)}`;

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

  test('гость видит публичные разработки каталога', async () => {
    // Демо-разработка может уехать на другую страницу списка — ищем её поиском.
    await page.goto('/developments?search=%D0%94%D0%B5%D0%BC%D0%BE');

    await expect(page.getByRole('heading', { name: 'Разработки' })).toBeVisible();
    await expect(page.getByText('Демо: загрузка файлов через ИИ-агента')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Новая разработка' })).toHaveCount(0);
  });

  test('старые адреса /tasks и /api/tasks/export редиректят (308)', async ({ request }) => {
    const pageRedirect = await request.get('/tasks', { maxRedirects: 0 });
    expect(pageRedirect.status()).toBe(308);
    expect(pageRedirect.headers().location).toContain('/developments');

    const apiRedirect = await request.get('/api/tasks/export', { maxRedirects: 0 });
    expect(apiRedirect.status()).toBe(308);
    expect(apiRedirect.headers().location).toContain('/api/developments/export');
  });

  test('регистрация нового автора', async () => {
    await register(page, 'E2E Автор', email, password);
  });

  test('создание разработки → страница редактирования', async () => {
    await page.goto('/developments');
    await page.getByRole('button', { name: 'Новая разработка' }).click();

    await expect(page).toHaveURL(/\/developments\/new/);

    slug = await createTask(page, title);
    expect(slug).not.toBe('');
    await expect(page.getByRole('heading', { name: 'Редактирование' })).toBeVisible();
  });

  test('статус «Готово» + публичность, сохранение', async () => {
    await page.goto(`/developments/${slug}/edit`);

    await page
      .locator('.ant-form-item')
      .filter({ hasText: 'Статус' })
      .locator('.ant-select-selector')
      .click();
    await page.locator('.ant-select-item-option').filter({ hasText: 'Готово' }).click();
    await page.getByRole('switch', { name: 'Публичная разработка' }).click();
    await page.locator('form').getByRole('button', { name: 'Сохранить' }).click();

    await expect(page.getByText('Изменения сохранены')).toBeVisible({ timeout: 30_000 });

    await page.goto(`/developments/${slug}`);
    await expect(page.getByRole('heading', { name: title })).toBeVisible();
    await expect(page.getByText('Публичная')).toBeVisible();
    await expect(page.getByText('Готово', { exact: true }).first()).toBeVisible();
  });

  test('гость видит опубликованную разработку и открывает карточку', async ({ browser }) => {
    const guestContext = await browser.newContext({ baseURL: test.info().project.use.baseURL });
    const guestPage = await guestContext.newPage();

    await guestPage.goto('/developments');
    const row = guestPage.getByRole('row', { name: new RegExp(title) });
    await expect(row).toBeVisible();

    await row.getByRole('link', { name: title }).click();
    await expect(guestPage).toHaveURL(new RegExp(`/developments/${slug}`));
    await expect(guestPage.getByRole('heading', { name: title })).toBeVisible();

    await guestContext.close();
  });

  test('приватная разработка не видна гостю', async ({ browser }) => {
    const privateTitle = `Приватная ${String(stamp)}`;

    const privateSlug = await createTask(page, privateTitle);

    const guestContext = await browser.newContext({ baseURL: test.info().project.use.baseURL });
    const guestPage = await guestContext.newPage();

    await guestPage.goto('/developments');
    await expect(guestPage.getByText(privateTitle)).toHaveCount(0);

    await guestPage.goto(`/developments/${privateSlug}`);
    await expect(guestPage.getByText('404')).toBeVisible();
    await expect(guestPage.getByText(privateTitle)).toHaveCount(0);

    await guestContext.close();
  });

  test('фильтр по статусу фильтрует список', async () => {
    await page.goto('/developments');

    await page.locator('.task-filter-status .ant-select-selector').click();
    await page.locator('.ant-select-item-option').filter({ hasText: 'Черновик' }).click();

    await expect(page).toHaveURL(/status=DRAFT/);
    await expect(page.getByText(`Приватная ${String(stamp)}`)).toBeVisible();

    // В отфильтрованном списке все строки — черновики (E2E может оставить дубликаты).
    const rows = page.locator('.ant-table-row');
    await expect(rows.first()).toBeVisible();
    const count = await rows.count();

    for (let index = 0; index < count; index += 1) {
      await expect(rows.nth(index)).toContainText('Черновик');
    }
  });

  test('фильтр по автору показывает только его разработки', async () => {
    await page.goto('/developments');

    await page.locator('.task-filter-author .ant-select-selector').click();
    await page.locator('.ant-select-item-option').filter({ hasText: 'E2E Автор' }).first().click();

    await expect(page).toHaveURL(/authorId=/);
    const rows = page.locator('.ant-table-row');
    await expect(rows.first()).toBeVisible();

    const count = await rows.count();
    for (let index = 0; index < count; index += 1) {
      await expect(rows.nth(index)).toContainText('E2E Автор');
    }
  });
});
