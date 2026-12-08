import { defineConfig, devices } from '@playwright/test'
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  workers: 3,
  expect: { timeout: 15000 },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { baseURL: 'http://127.0.0.1:4174', trace: 'retain-on-failure' },
  projects: [
    { name: 'desktop', testIgnore: /responsive\.spec\.ts/, use: { ...devices['Desktop Chrome'] } },
    { name: 'iphone', testIgnore: /responsive\.spec\.ts/, use: { ...devices['iPhone 13 Pro'], defaultBrowserType: 'chromium' } },
    { name: 'iphone-webkit', testIgnore: /responsive\.spec\.ts/, use: { ...devices['iPhone 13 Pro'] } },
    { name: 'multi-device', testMatch: /responsive\.spec\.ts/, use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: { command: 'node node_modules/vite/bin/vite.js preview --outDir dist-e2e --host 127.0.0.1 --port 4174 --strictPort --bypass-lock', url: 'http://127.0.0.1:4174', reuseExistingServer: false },
})
