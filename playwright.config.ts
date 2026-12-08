import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  timeout: 30_000,
  expect: { timeout: 6000 },
  workers: 1,
  use: {
    ...devices['Pixel 7'],
    viewport: { width: 412, height: 915 },
    colorScheme: 'dark',
    baseURL: process.env.HK_TEST_BASE_URL || 'http://localhost:4173/HK-Bus-LeaveNow/',
    launchOptions: {
      executablePath: process.env.HK_CHROMIUM,
      proxy: process.env.HK_BROWSER_PROXY ? { server: process.env.HK_BROWSER_PROXY, bypass: 'localhost,127.0.0.1' } : undefined,
    },
    trace: 'retain-on-failure',
  },
  webServer: process.env.HK_TEST_BASE_URL ? undefined : {
    command: 'npm run preview -- --host 127.0.0.1 --port 4173 --strictPort',
    url: 'http://localhost:4173/HK-Bus-LeaveNow/',
    reuseExistingServer: !process.env.CI,
  },
})
