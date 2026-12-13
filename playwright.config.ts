import { defineConfig } from '@playwright/test'

const external = process.env.PLAYWRIGHT_BASE_URL
const baseURL = external ?? 'http://127.0.0.1:4173'

export default defineConfig({
  testDir: './tests',
  use: {
    baseURL,
    channel: process.env.PLAYWRIGHT_CHANNEL,
  },
  webServer: external ? undefined : {
    command: 'npm run build && npm run preview -- --host 127.0.0.1 --strictPort',
    url: baseURL,
    reuseExistingServer: true,
  },
})
