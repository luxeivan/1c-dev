import { expect, test } from '@playwright/test';
import type { BrowserContext, Page } from '@playwright/test';

/**
 * Этап 4: элементы и ревизии — идея (checksum-дедуп), промты, история и diff.
 */
test.describe.serial('элементы и ревизии', () => {
  const stamp = Date.now();
  const email = `e2e-elements-${String(stamp)}@example.com`;
  const password = 'Playwright-123';
  const taskTitle = `E2E ревизии ${String(stamp)}`;

  let context: BrowserContext;
  let page: Page;
  let slug = '';

  const ideaText = '## Идея\nНужен **агент** для загрузки файлов.';
  const ideaTextV2 = '## Идея\nНужен **агент** для загрузки файлов и отчётов.';

  test.beforeAll(async ({ browser }) => {
    context = await browser.newContext({ baseURL: test.info().project.use.baseURL });
    page = await context.newPage();
  });

  test.afterAll(async () => {
    await context.close();
  });

  test('регистрация и создание задачи', async () => {
    await page.goto('/register');
    await page.getByLabel('Имя').fill('E2E Ревизии');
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

  test('идея сохраняется как ревизия №1', async () => {
    const ideaCard = page.locator('.ant-card').filter({ hasText: 'Идея (ТЗ)' });

    await ideaCard.locator('textarea').fill(ideaText);
    await ideaCard.getByRole('button', { name: 'Сохранить' }).click();

    await expect(page.getByText('Сохранено как ревизия №1')).toBeVisible({ timeout: 30_000 });
  });

  test('повторное сохранение без изменений не создаёт ревизию', async () => {
    const ideaCard = page.locator('.ant-card').filter({ hasText: 'Идея (ТЗ)' });

    await ideaCard.getByRole('button', { name: 'Сохранить' }).click();

    await expect(page.getByText('Изменений нет — ревизия не создана')).toBeVisible({
      timeout: 30_000,
    });
  });

  test('правка идеи создаёт ревизию №2', async () => {
    await page.reload();

    const ideaCard = page.locator('.ant-card').filter({ hasText: 'Идея (ТЗ)' });

    await ideaCard.locator('textarea').fill(ideaTextV2);
    await ideaCard.getByRole('button', { name: 'Сохранить' }).click();

    await expect(page.getByText('Сохранено как ревизия №2')).toBeVisible({ timeout: 30_000 });
  });

  test('предпросмотр markdown рендерит заголовок и жирный текст', async () => {
    const ideaCard = page.locator('.ant-card').filter({ hasText: 'Идея (ТЗ)' });

    await ideaCard.getByRole('tab', { name: /Предпросмотр/ }).click();

    await expect(ideaCard.locator('.markdown-body h2')).toHaveText('Идея');
    await expect(ideaCard.locator('.markdown-body strong')).toHaveText('агент');
  });

  test('промт добавляется и рендерится', async () => {
    await page.goto(`/tasks/${slug}/prompts`);
    await page.getByRole('button', { name: 'Добавить промт' }).click();

    const card = page.locator('.ant-card').filter({ hasText: 'Новый промт' });
    await card.locator('textarea').fill('Сделай **отчёт** по файлам');
    await page.getByRole('button', { name: 'Сохранить' }).click();

    await expect(page.getByText('Сохранено как ревизия №1')).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText('Промт 1')).toBeVisible();
    await expect(page.locator('.markdown-body strong').last()).toHaveText('отчёт');
    await expect(page.getByText('ревизий: 1')).toBeVisible();
  });

  test('история промта и diff между ревизиями', async () => {
    const promptCard = page.locator('.ant-card').filter({ hasText: 'Промт 1' });

    await promptCard.getByRole('button', { name: 'Новая ревизия' }).click();
    await promptCard.locator('textarea').fill('Сделай **отчёт** по файлам и сводку по ошибкам');
    await promptCard.getByRole('button', { name: 'Сохранить' }).click();

    await expect(page.getByText('Сохранено как ревизия №2')).toBeVisible({ timeout: 30_000 });

    const updatedCard = page.locator('.ant-card').filter({ hasText: 'Промт 1' });
    await updatedCard.getByText(/История ревизий/).click();

    await expect(updatedCard.getByText('v2', { exact: true })).toBeVisible();
    await expect(updatedCard.getByText('v1', { exact: true })).toBeVisible();
    await expect(updatedCard.locator('.diff-line--add').first()).toContainText('сводку');
  });

  test('гость видит идею и промт опубликованной задачи', async () => {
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
    expect(guestContext).toBeDefined();

    if (guestContext === undefined || guestContext === null) {
      return;
    }

    const guestPage = await guestContext.newPage();
    await guestPage.goto(`/tasks/${slug}`);

    await expect(guestPage.getByRole('heading', { name: taskTitle })).toBeVisible();
    await expect(guestPage.locator('.markdown-body h2').first()).toHaveText('Идея');
    await expect(guestPage.getByText('Сделай', { exact: false }).first()).toBeVisible();

    await guestContext.close();
  });
});
