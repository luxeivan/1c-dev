import { expect, test } from '@playwright/test';
import type { BrowserContext, Page } from '@playwright/test';

import { register } from './helpers';

/**
 * Пост-MVP этап 11: раздел «Идеи» — создание, публичность, гостевой просмотр,
 * поиск и правка.
 */
test.describe.serial('идеи', () => {
  const stamp = Date.now();
  const email = `e2e-ideas-${String(stamp)}@example.com`;
  const password = 'Playwright-123';
  const title = `E2E идея ${String(stamp)}`;

  let context: BrowserContext;
  let page: Page;
  let slug = '';

  test.beforeAll(async ({ browser }) => {
    context = await browser.newContext({ baseURL: test.info().project.use.baseURL });
    page = await context.newPage();
    await register(page, `Идея ${String(stamp)}`, email, password);
  });

  test.afterAll(async () => {
    await context.close();
  });

  test('создание публичной идеи с описанием и видом', async () => {
    await page.goto('/ideas/new');
    await page.getByLabel('Наименование').fill(title);
    await page
      .locator('textarea')
      .first()
      .fill('Описание идеи: автоматизация **загрузки** файлов.');
    await page
      .locator('.ant-form-item')
      .filter({ hasText: 'Статус' })
      .locator('.ant-select-selector')
      .click();
    await page.locator('.ant-select-item-option').filter({ hasText: 'Готово' }).click();
    await page.getByText('Публичная идея (видна гостям)').click();
    await page.getByRole('button', { name: 'Создать' }).click();

    await page.waitForURL(
      (url) => /^\/ideas\/[a-z0-9-]+$/.test(url.pathname) && url.pathname !== '/ideas/new',
    );
    slug = new URL(page.url()).pathname.split('/').pop() ?? '';

    await expect(page.getByRole('heading', { name: title })).toBeVisible();
    await expect(page.getByText('Описание идеи: автоматизация')).toBeVisible();
  });

  test('идея находится поиском по описанию', async () => {
    await page.goto(
      '/ideas?search=%D0%B0%D0%B2%D1%82%D0%BE%D0%BC%D0%B0%D1%82%D0%B8%D0%B7%D0%B0%D1%86%D0%B8%D1%8F',
    );

    await expect(page.getByRole('heading', { name: 'Идеи' })).toBeVisible();
    await expect(page.getByText(title)).toBeVisible();
  });

  test('гость видит публичную идею и её описание', async ({ browser }) => {
    const guest = await browser.newContext({ baseURL: test.info().project.use.baseURL });
    const guestPage = await guest.newPage();

    await guestPage.goto(`/ideas/${slug}`);
    await expect(guestPage.getByRole('heading', { name: title })).toBeVisible();
    await expect(guestPage.getByRole('button', { name: 'Изменить' })).toHaveCount(0);

    await guest.close();
  });

  test('правка идеи автором', async () => {
    await page.goto(`/ideas/${slug}/edit`);
    await page.getByLabel('Наименование').fill(`${title} (обновлено)`);
    await page.getByRole('button', { name: 'Сохранить' }).click();

    await page.waitForURL(new RegExp(`/ideas/${slug}$`));
    await expect(page.getByRole('heading', { name: `${title} (обновлено)` })).toBeVisible();
  });

  test('лайк и просмотр идеи', async () => {
    await page.goto(`/ideas/${slug}`);

    await expect(page.getByLabel('Просмотры')).toContainText('1', { timeout: 20_000 });

    await page.getByLabel('Лайк').click();
    await expect(page.getByLabel('Лайк')).toContainText('1');

    await page.reload();
    await expect(page.getByLabel('Лайк')).toContainText('1');
    await expect(page.getByLabel('Просмотры')).toContainText('1');

    await page.getByLabel('Лайк').click();
    await expect(page.getByLabel('Лайк')).toContainText('0');
  });

  test('приватная идея недоступна гостю', async ({ browser }) => {
    await page.goto(`/ideas/${slug}/edit`);
    await page.getByText('Публичная идея (видна гостям)').click();
    await page.getByRole('button', { name: 'Сохранить' }).click();
    await page.waitForURL(new RegExp(`/ideas/${slug}$`));

    const guest = await browser.newContext({ baseURL: test.info().project.use.baseURL });
    const guestPage = await guest.newPage();
    const response = await guestPage.goto(`/ideas/${slug}`);

    expect(response?.status()).toBe(404);
    await guest.close();
  });
});
