import { expect, test } from '@playwright/test';
import type { BrowserContext, Page } from '@playwright/test';

/**
 * Smoke-сценарий этапа 2: гость → регистрация → профиль → выход → вход.
 * Требует запущенного приложения с применёнными миграциями (webServer поднимается сам).
 *
 * Контекст браузера общий на весь serial-набор — так проверяется реальная
 * последовательность «зарегистрировался → вышел → вошёл» с одними cookie.
 */
test.describe.serial('аутентификация', () => {
  const email = `e2e-${Date.now()}@example.com`;
  const password = 'Playwright-123';

  let context: BrowserContext;
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    context = await browser.newContext({ baseURL: test.info().project.use.baseURL });
    page = await context.newPage();
  });

  test.afterAll(async () => {
    await context.close();
  });

  test('гость перенаправляется с /profile на /login', async () => {
    await page.goto('/profile');

    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByRole('heading', { name: 'Вход' })).toBeVisible();
  });

  test('регистрация нового пользователя → профиль', async () => {
    await page.goto('/register');

    await page.getByLabel('Имя').fill('E2E Тест');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Пароль', { exact: true }).fill(password);
    await page.getByLabel('Повторите пароль').fill(password);
    await page.getByRole('button', { name: 'Создать аккаунт' }).click();

    await expect(page).toHaveURL(/\/profile/, { timeout: 30_000 });
    await expect(page.getByText(email)).toBeVisible();
    await expect(page.getByText('Пользователь')).toBeVisible();

    await page.reload();
    await expect(page.getByText(email)).toBeVisible();
  });

  test('выход возвращает в гостевой режим', async () => {
    await page.goto('/profile');
    await page.getByRole('button', { name: 'Выйти' }).click();

    await expect(page).toHaveURL(/\/$/, { timeout: 30_000 });
    await page.goto('/profile');
    await expect(page).toHaveURL(/\/login/);
  });

  test('вход с неверным паролем показывает ошибку', async () => {
    await page.goto('/login');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Пароль').fill('wrong-password');
    await page.locator('main').getByRole('button', { name: 'Войти' }).click();

    await expect(page.getByText(/Неверный email или пароль/)).toBeVisible({ timeout: 30_000 });
    await expect(page).toHaveURL(/\/login/);
  });

  test('вход с корректным паролем', async () => {
    await page.goto('/login');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Пароль').fill(password);
    await page.locator('main').getByRole('button', { name: 'Войти' }).click();

    await expect(page).toHaveURL(/\/profile/, { timeout: 30_000 });
    await expect(page.getByText(email)).toBeVisible();
  });
});

test('переключение темы сохраняется в localStorage', async ({ page }) => {
  await page.goto('/');

  const html = page.locator('html');
  const initial = await html.getAttribute('data-theme');

  await page.locator('[title="Тёмная тема"]').click();

  await expect(html).toHaveAttribute('data-theme', 'dark');
  expect(await page.evaluate(() => window.localStorage.getItem('1cdev-theme'))).toBe('dark');
  expect(initial).not.toBe('dark');
});
