import { defineConfig } from '@playwright/test'
import { existsSync } from 'node:fs'

const systemChrome = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
export default defineConfig({
  testDir: 'tests',
  testMatch: '**/*.spec.ts',
  outputDir: 'test-results',
  workers: 2,
  webServer: { command: 'node scripts/serve.mjs', url: 'http://127.0.0.1:4199', reuseExistingServer: false },
  reporter: 'list',
  timeout: 45000,
  expect: { timeout: 5000 },
  use: {
    headless: true,
    locale: 'zh-CN',
    timezoneId: 'Asia/Shanghai',
    viewport: { width: 1440, height: 980 },
    baseURL: 'http://127.0.0.1:4199',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    channel: process.env.BROWSER_CHANNEL || (existsSync(systemChrome) ? 'chrome' : undefined),
  },
})
