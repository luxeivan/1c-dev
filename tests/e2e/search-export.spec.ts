import { readFile } from 'node:fs/promises';

import { expect, test } from '@playwright/test';

import { createTask } from './helpers';

/**
 * Сценарий этапа 9: поиск по названию/идее и экспорт в Excel с учётом фильтров.
 */
const email = `e2e-search-${Date.now()}@example.com`;
const password = 'Playwright-123';

test.describe.serial('поиск и экспорт', () => {
  const marker = `зимнийобмен${Date.now()}`;

  test('регистрация и задача с уникальным словом', async ({ page }) => {
    await page.goto('/register');
    await page.getByLabel('Имя').fill('E2E Поиск');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Пароль', { exact: true }).fill(password);
    await page.getByLabel('Повторите пароль').fill(password);
    // После регистрации появляется меню пользователя в шапке (редирект может подтормозить).
    await expect(async () => {
      await page.getByRole('button', { name: 'Создать аккаунт' }).click();
      await expect(page.getByRole('button', { name: /E2E Поиск/ })).toBeVisible({
        timeout: 10_000,
      });
    }).toPass({ timeout: 90_000 });

    await createTask(page, `Обмен данными ${marker}`);

    // Публикуем: статус «Готово» + публичность (иначе гость задачу не увидит).
    await page
      .locator('.ant-form-item')
      .filter({ hasText: 'Статус' })
      .locator('.ant-select-selector')
      .click();
    await page.locator('.ant-select-item-option').filter({ hasText: 'Готово' }).click();
    await page.getByRole('switch', { name: 'Публичная задача' }).click();
    await page.locator('form').getByRole('button', { name: 'Сохранить' }).click();
    await expect(page.getByText('Изменения сохранены')).toBeVisible({ timeout: 30_000 });
  });

  test('поиск по названию находит задачу', async ({ page }) => {
    await page.goto('/tasks');
    await page.locator('#task-search').fill(marker);

    await expect(page).toHaveURL(/[?&]search=/);
    await expect(page.getByRole('link', { name: new RegExp(marker) })).toBeVisible();
  });

  test('поиск без совпадений показывает пустой список', async ({ page }) => {
    await page.goto('/tasks');
    await page.locator('#task-search').fill('нет-такой-задачи-zzz');
    await expect(page.getByText('Задач пока нет')).toBeVisible();
  });

  test('экспорт в Excel отдаёт xlsx с учётом фильтра', async ({ page }) => {
    await page.goto(`/tasks?search=${marker}`);

    const download = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('link', { name: 'Экспорт в Excel' }).click(),
    ]).then(([event]) => event);

    expect(download.suggestedFilename()).toMatch(/^tasks-.*\.xlsx$/);

    const path = await download.path();
    const buffer = await readFile(path, { encoding: null });
    expect(buffer.length).toBeGreaterThan(2000);
    // XLSX — это zip-архив: сигнатура PK.
    expect(buffer.subarray(0, 2).toString()).toBe('PK');
  });

  test('гость видит результаты поиска по публичным задачам', async ({ browser, baseURL }) => {
    const guest = await browser.newContext({ baseURL });
    const page = await guest.newPage();

    await page.goto(`/tasks?search=${marker}`);
    await expect(page.getByRole('link', { name: new RegExp(marker) })).toBeVisible();

    await guest.close();
  });
});
