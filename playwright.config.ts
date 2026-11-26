import { defineConfig, devices } from '@playwright/test';

const port = Number(process.env.E2E_PORT ?? 3000);
const baseURL = process.env.E2E_BASE_URL ?? `http://localhost:${port}`;
const skipWebServer = process.env.E2E_NO_SERVER === '1';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI === 'true' ? 1 : 0,
  reporter: [['list']],
  use: {
    baseURL,
    locale: 'ru-RU',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  webServer: skipWebServer
    ? undefined
    : {
        // В CI гоняем production-сборку (без hydration-флейков dev-режима).
        command:
          process.env.CI === 'true'
            ? `pnpm start -p ${String(port)}`
            : `pnpm dev -p ${String(port)}`,
        url: baseURL,
        reuseExistingServer: true,
        timeout: 240_000,
        stdout: 'ignore',
        stderr: 'pipe',
        env: {
          NEXTAUTH_URL: baseURL,
          NEXTAUTH_SECRET: process.env.NEXTAUTH_SECRET ?? 'e2e-secret',
          UPLOAD_DIR: process.env.UPLOAD_DIR ?? './.uploads-e2e',
          // В e2e все сценарии идут с одного IP — ослабляем лимит попыток входа/регистрации.
          RATE_LIMIT_ATTEMPTS: process.env.RATE_LIMIT_ATTEMPTS ?? '1000',
        },
      },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
