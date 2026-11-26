import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';

/**
 * Создание задачи через UI с ретраем отправки формы.
 * Кнопка может быть нажата до гидратации React в dev-режиме — повторяем клик,
 * пока не окажемся на странице редактирования. Возвращает slug задачи.
 */
export async function createTask(page: Page, title: string): Promise<string> {
  await page.goto('/tasks/new');
  await page.getByLabel('Название').fill(title);

  await expect(async () => {
    await page.getByRole('button', { name: 'Создать задачу' }).click();
    await expect(page).toHaveURL(/\/tasks\/[a-z0-9-]+\/edit/, { timeout: 10_000 });
  }).toPass({ timeout: 90_000 });

  return new URL(page.url()).pathname.split('/')[2] ?? '';
}
