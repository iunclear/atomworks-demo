import { defineConfig } from '@playwright/test'

const baseURL = process.env.ATOMWORKS_TEST_URL || 'http://127.0.0.1:4177'
export default defineConfig({
  testDir: './e2e',
  timeout: 35_000,
  use: {
    baseURL,
    viewport: { width: 1440, height: 900 },
    channel: process.env.ATOMWORKS_BROWSER_CHANNEL || undefined,
  },
  webServer: process.env.ATOMWORKS_TEST_URL
    ? undefined
    : {
        command: 'npm run dev -- --port 4177 --strictPort',
        url: baseURL,
        timeout: 20_000,
      },
})
