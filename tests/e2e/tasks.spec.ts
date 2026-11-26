import { expect, test } from '@playwright/test';
import type { BrowserContext, Page } from '@playwright/test';

/**
 * Этап 3: задачи — гостевой список, создание, публикация, гостевой просмотр,
 * приватность. Один браузерный контекст на serial-набор (сессия сохраняется).
 */
test.describe.serial('задачи', () => {
  const stamp = Date.now();
  const email = `e2e-tasks-${String(stamp)}@example.com`;
  const password = 'Playwright-123';
  const title = `E2E задача ${String(stamp)}`;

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

  test('гость видит публичные задачи каталога', async () => {
    await page.goto('/tasks');

    await expect(page.getByRole('heading', { name: 'Задачи' })).toBeVisible();
    await expect(page.getByText('Демо: загрузка файлов через ИИ-агента')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Новая задача' })).toHaveCount(0);
  });

  test('регистрация нового автора', async () => {
    await page.goto('/register');
    await page.getByLabel('Имя').fill('E2E Автор');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Пароль', { exact: true }).fill(password);
    await page.getByLabel('Повторите пароль').fill(password);
    await page.getByRole('button', { name: 'Создать аккаунт' }).click();

    await expect(page).toHaveURL(/\/profile/);
  });

  test('создание задачи → страница редактирования', async () => {
    await page.goto('/tasks');
    await page.getByRole('button', { name: 'Новая задача' }).click();

    await expect(page).toHaveURL(/\/tasks\/new/);

    await page.getByLabel('Название').fill(title);
    await page.getByRole('button', { name: 'Создать задачу' }).click();

    await expect(page).toHaveURL(/\/tasks\/[a-z0-9-]+\/edit/, { timeout: 30_000 });

    slug = new URL(page.url()).pathname.split('/')[2] ?? '';
    expect(slug).not.toBe('');
    await expect(page.getByRole('heading', { name: 'Редактирование' })).toBeVisible();
  });

  test('статус «Готово» + публичность, сохранение', async () => {
    await page.goto(`/tasks/${slug}/edit`);

    await page
      .locator('.ant-form-item')
      .filter({ hasText: 'Статус' })
      .locator('.ant-select-selector')
      .click();
    await page.locator('.ant-select-item-option').filter({ hasText: 'Готово' }).click();
    await page.getByRole('switch').click();
    await page.locator('form').getByRole('button', { name: 'Сохранить' }).click();

    await expect(page.getByText('Изменения сохранены')).toBeVisible({ timeout: 30_000 });

    await page.goto(`/tasks/${slug}`);
    await expect(page.getByRole('heading', { name: title })).toBeVisible();
    await expect(page.getByText('Публичная')).toBeVisible();
    await expect(page.getByText('Готово')).toBeVisible();
  });

  test('гость видит опубликованную задачу и открывает карточку', async ({ browser }) => {
    const guestContext = await browser.newContext({ baseURL: test.info().project.use.baseURL });
    const guestPage = await guestContext.newPage();

    await guestPage.goto('/tasks');
    const row = guestPage.getByRole('row', { name: new RegExp(title) });
    await expect(row).toBeVisible();

    await row.getByRole('link', { name: title }).click();
    await expect(guestPage).toHaveURL(new RegExp(`/tasks/${slug}`));
    await expect(guestPage.getByRole('heading', { name: title })).toBeVisible();

    await guestContext.close();
  });

  test('приватная задача не видна гостю', async ({ browser }) => {
    const privateTitle = `Приватная ${String(stamp)}`;

    await page.goto('/tasks/new');
    await page.getByLabel('Название').fill(privateTitle);
    await page.getByRole('button', { name: 'Создать задачу' }).click();

    await expect(page).toHaveURL(/\/tasks\/[a-z0-9-]+\/edit/, { timeout: 30_000 });
    const privateSlug = new URL(page.url()).pathname.split('/')[2] ?? '';

    const guestContext = await browser.newContext({ baseURL: test.info().project.use.baseURL });
    const guestPage = await guestContext.newPage();

    await guestPage.goto('/tasks');
    await expect(guestPage.getByText(privateTitle)).toHaveCount(0);

    await guestPage.goto(`/tasks/${privateSlug}`);
    await expect(guestPage.getByText('404')).toBeVisible();
    await expect(guestPage.getByText(privateTitle)).toHaveCount(0);

    await guestContext.close();
  });

  test('фильтр по статусу фильтрует список', async () => {
    await page.goto('/tasks');

    await page.locator('.task-filter-status .ant-select-selector').click();
    await page.locator('.ant-select-item-option').filter({ hasText: 'Черновик' }).click();

    await expect(page).toHaveURL(/status=DRAFT/);
    await expect(page.getByText(`Приватная ${String(stamp)}`)).toBeVisible();
    await expect(page.getByRole('row', { name: new RegExp(title) })).toHaveCount(0);
  });
});
