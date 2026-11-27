import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

import { prisma } from '@/server/db';
import { registerUser } from '@/server/services/user.service';

/**
 * Smoke-сценарий этапа 8: админка.
 * Пользователь регистрируется, повышается до ADMIN в БД, перелогинивается,
 * затем работает со справочниками и модерацией.
 */
const email = `e2e-admin-${Date.now()}@example.com`;
const password = 'Playwright-123';

async function login(page: Page): Promise<void> {
  await page.goto('/login');

  // Клик может случиться до гидратации формы — повторяем до перехода.
  await expect(async () => {
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Пароль').fill(password);
    await page.getByRole('main').getByRole('button', { name: 'Войти' }).click();
    await expect(page).not.toHaveURL(/\/login/, { timeout: 10_000 });
  }).toPass({ timeout: 90_000 });
}

test.describe.serial('админка', () => {
  test.beforeAll(async () => {
    // Пользователь мог остаться от предыдущего прогона — пересоздаём с известным паролем.
    await prisma.user.deleteMany({ where: { email } });
    await registerUser({ name: 'E2E Админ', email, password });
    await prisma.user.update({ where: { email }, data: { role: 'ADMIN' } });
  });

  test.afterAll(async () => {
    await prisma.$disconnect();
  });

  test('гость не попадает в /admin', async ({ page }) => {
    await page.goto('/admin');

    await expect(page).toHaveURL(/\/login|\/developments/);
  });

  test('админ видит разделы админки', async ({ page }) => {
    await login(page);

    await page.goto('/admin');
    await expect(page.getByRole('heading', { name: 'Админка' })).toBeVisible();

    // Навигация в шапке: гостю доступны два пункта, авторизованному админу — четыре.
    const nav = page.getByRole('navigation', { name: 'Основная навигация' });
    await expect(nav.getByRole('link', { name: 'Главная' })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Разработки' })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Профиль' })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Админка' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Пользователи' })).toBeVisible();
    await expect(page.getByText('Пользователей')).toBeVisible();
  });

  test('создание тега в справочнике', async ({ page }) => {
    await login(page);
    await page.goto('/admin/tags');

    const tagName = `E2E-тег-${Date.now()}`;
    await page.getByRole('button', { name: 'Добавить' }).click();
    await page.getByLabel('Название').fill(tagName);
    await page.getByRole('button', { name: 'Сохранить' }).click();

    await expect(page.getByRole('cell', { name: tagName })).toBeVisible();
  });

  test('области применения: добавление, переименование, удаление', async ({ page }) => {
    await login(page);
    await page.goto('/admin/application-areas');

    const stamp = Date.now();
    const name = `E2E-область-${String(stamp)}`;
    const renamed = `${name}-renamed`;

    await page.getByRole('button', { name: 'Добавить' }).click();
    await page.getByLabel('Название').fill(name);
    await page.getByRole('button', { name: 'Сохранить' }).click();
    await expect(page.getByRole('cell', { name })).toBeVisible();

    await page
      .getByRole('row', { name: new RegExp(name) })
      .getByLabel('Переименовать область')
      .click();
    await page.getByLabel('Название').fill(renamed);
    await page.getByRole('button', { name: 'Сохранить' }).click();
    await expect(page.getByRole('cell', { name: renamed })).toBeVisible();

    await page
      .getByRole('row', { name: new RegExp(renamed) })
      .getByLabel('Удалить область')
      .click();
    await page.locator('.ant-modal-confirm').getByRole('button', { name: 'Удалить' }).click();
    await expect(page.getByRole('cell', { name: renamed })).toHaveCount(0);
  });

  test('журнал аудита показывает записи', async ({ page }) => {
    await login(page);
    await page.goto('/admin/audit-log');

    await expect(page.getByText('Журнал аудита', { exact: true })).toBeVisible();
    await expect(page.locator('.ant-table-row').first()).toBeVisible();
  });

  test('настройки загрузок сохраняются', async ({ page }) => {
    await login(page);
    await page.goto('/admin/settings');

    await expect(page.getByLabel('Максимальный размер файла, МБ')).toBeVisible();
    await page.getByRole('button', { name: 'Сохранить' }).click();
    await expect(page.getByText('Настройки сохранены')).toBeVisible();
  });
});
