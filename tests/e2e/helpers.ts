import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';

/**
 * Создание разработки через UI с ретраем отправки формы.
 * Кнопка может быть нажата до гидратации React в dev-режиме — повторяем клик,
 * пока не окажемся на странице редактирования. Возвращает slug разработки.
 */
export async function createTask(page: Page, title: string): Promise<string> {
  // Клик может прийтись до гидратации формы, поэтому пробуем ещё раз с чистой страницы.
  // Перезагрузка (а не повторный клик) не даёт создать дубликат разработки.
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await page.goto('/developments/new');
    await page.getByLabel('Название').fill(title);
    await page.getByRole('button', { name: 'Создать разработку' }).click();

    try {
      await page.waitForURL(/\/developments\/[a-z0-9-]+\/edit$/, { timeout: 25_000 });

      return new URL(page.url()).pathname.split('/')[2] ?? '';
    } catch {
      // следующая попытка
    }
  }

  throw new Error(`Не удалось создать разработку «${title}»`);
}

/**
 * Регистрация через UI с ретраем: клик по кнопке может произойти до гидратации формы
 * (dev-режим), поэтому повторяем, пока в шапке не появится меню пользователя.
 */
export async function register(
  page: Page,
  name: string,
  email: string,
  password: string,
): Promise<void> {
  await page.goto('/register');

  await expect(async () => {
    await page.getByLabel('Имя').fill(name);
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Пароль', { exact: true }).fill(password);
    await page.getByLabel('Повторите пароль').fill(password);
    await page.getByRole('button', { name: 'Создать аккаунт' }).click();
    await expect(page.getByRole('button', { name: new RegExp(name) })).toBeVisible({
      timeout: 10_000,
    });
  }).toPass({ timeout: 90_000 });
}
