// Playwright für den Rauchtest im Browser (`npm run test:web`, technik/85): Chromium und WebKit
// gegen `npm run dev:web`. Kein Teil von `npm run check` und `npm run test:e2e`. WebKit
// braucht `npx playwright install webkit`, Chromium `npx playwright install chromium`.
import { defineConfig, devices } from '@playwright/test'

const url = 'http://127.0.0.1:5174'

export default defineConfig({
  testDir: import.meta.dirname,
  testMatch: /[\\/]web[\\/][^\\/]+\.web\.mjs$/,
  fullyParallel: true,
  retries: 0,
  timeout: 30_000,
  expect: { timeout: 10_000 },
  reporter: [['list']],
  use: { baseURL: url },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } }
  ],
  webServer: { command: 'npm run dev:web', url, reuseExistingServer: true, timeout: 60_000 }
})
