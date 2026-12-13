import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 60_000,
  fullyParallel: false,
  retries: process.env['CI'] ? 2 : 0,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:4200',
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: [
    {
      command: 'node apps/api/dist/main.js',
      url: 'http://127.0.0.1:3001/api/v1/health',
      reuseExistingServer: !process.env['CI'],
      timeout: 30_000,
    },
    {
      command: 'node apps/web/dist/web/server/server.mjs',
      url: 'http://localhost:4200',
      env: { PORT: '4200', API_INTERNAL_URL: 'http://127.0.0.1:3001' },
      reuseExistingServer: !process.env['CI'],
      timeout: 30_000,
    },
  ],
});
