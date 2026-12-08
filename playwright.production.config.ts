import { defineConfig, devices } from '@playwright/test'
export default defineConfig({
  testDir: './production-e2e',
  outputDir: 'production-test-results',
  fullyParallel: true,
  workers: 2,
  reporter: 'list',
  use: { baseURL: 'http://127.0.0.1:4175' },
  projects: [
    { name: 'production-desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'production-iphone-13-pro', use: { ...devices['iPhone 13 Pro'] } },
  ],
  webServer: {
    command: 'node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 4175 --strictPort --bypass-lock',
    url: 'http://127.0.0.1:4175', reuseExistingServer: false,
  },
})
