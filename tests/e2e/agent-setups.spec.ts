import { expect, test } from '@playwright/test';
import type { BrowserContext, Page } from '@playwright/test';

import { createTask, register } from './helpers';

/**
 * Пост-MVP: «Настройки компьютера с агентом» + необязательная ссылка из разработки.
 */
test.describe.serial('настройки компьютера', () => {
  const stamp = Date.now();
  const email = `e2e-setup-${String(stamp)}@example.com`;
  const password = 'Playwright-123';
  const title = `E2E настройка ${String(stamp)}`;
  const program = `Платформа 1С ${String(stamp)}`;

  let context: BrowserContext;
  let page: Page;
  let setupSlug = '';
  let taskSlug = '';

  test.beforeAll(async ({ browser }) => {
    context = await browser.newContext({ baseURL: test.info().project.use.baseURL });
    page = await context.newPage();
    await register(page, `Настройка ${String(stamp)}`, email, password);
  });

  test.afterAll(async () => {
    await context.close();
  });

  test('создание публичной настройки со списками', async () => {
    await page.goto('/agent-setups/new');
    await page.getByLabel('Наименование').first().fill(title);
    await page.getByLabel('Операционная система').fill('Windows 11');
    await page.getByLabel('Модель ИИ').fill('Claude Sonnet');
    await page.getByLabel('Адрес интегратора').fill('https://example.com/integrator');

    await page
      .getByRole('button', { name: /Добавить строку/ })
      .first()
      .click();
    await page.getByPlaceholder('Наименование', { exact: true }).last().fill(program);
    await page
      .getByPlaceholder('Ссылка на скачивание (https://...)')
      .last()
      .fill('https://example.com/1c');

    await page.getByText('Публичная настройка (видна гостям)').click();
    await page.getByRole('button', { name: 'Создать' }).click();

    await page.waitForURL(
      (url) =>
        /^\/agent-setups\/[a-z0-9-]+$/.test(url.pathname) && url.pathname !== '/agent-setups/new',
    );
    setupSlug = new URL(page.url()).pathname.split('/').pop() ?? '';

    await expect(page.getByRole('heading', { name: title })).toBeVisible();
    await expect(page.getByText(program)).toBeVisible();
    await expect(page.getByText('Claude Sonnet')).toBeVisible();
  });

  test('разработка ссылается на настройку компьютера', async () => {
    taskSlug = await createTask(page, `E2E разработка с настройкой ${String(stamp)}`);

    await page.goto(`/developments/${taskSlug}/edit`);
    await page.getByLabel('Настройки компьютера').click();
    await page.getByTitle(title).click();
    await page
      .locator('form')
      .getByRole('button', { name: /Сохранить/ })
      .first()
      .click();
    await expect(page.getByText('Изменения сохранены')).toBeVisible({ timeout: 20_000 });

    await page.goto(`/developments/${taskSlug}`);
    await expect(page.getByRole('link', { name: title })).toBeVisible();
  });

  test('гость видит публичную настройку компьютера', async ({ browser }) => {
    const guest = await browser.newContext({ baseURL: test.info().project.use.baseURL });
    const guestPage = await guest.newPage();

    await guestPage.goto(`/agent-setups/${setupSlug}`);
    await expect(guestPage.getByRole('heading', { name: title })).toBeVisible();
    await expect(guestPage.getByText(program)).toBeVisible();

    await guest.close();
  });
});
