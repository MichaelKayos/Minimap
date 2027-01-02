// Playwright für den Rauchtest im Browser (`npm run test:web`, testing/16): Chromium und WebKit
// gegen `npm run dev:web`. Kein Teil von `npm run check` und `npm run test:e2e`. WebKit
// braucht `npx playwright install webkit`, Chromium `npx playwright install chromium`.
// Ein Browser allein: `npm run test:web -- --project=chromium` (so in der CI unter Windows; WebKit prüft macOS).
import { join } from 'node:path'
import { defineConfig, devices } from '@playwright/test'

// `MINIMAP_WEB_PORT`: ein anderer Port als 5174, etwa wenn ein anderer Worktree dort schon `dev:web` laufen hat. Ein
// laufender Server auf dem Port wird übernommen (`reuseExistingServer`): Läuft dort der Stand eines anderen Worktrees,
// prüften die Fälle dessen Code.
const port = process.env.MINIMAP_WEB_PORT ?? '5174'
if (!/^\d{2,5}$/.test(port)) throw new Error(`MINIMAP_WEB_PORT muss eine Portnummer sein, nicht „${port}“.`)
const url = `http://127.0.0.1:${port}`

// `MINIMAP_WEB_CHROMIUM`: ein vorhandenes Chromium statt der Fassung, die Playwright verlangt. Cloud-Sessions bringen eines mit,
// das nicht zur Fassung im Projekt passt, und können keines laden.
const executablePath = process.env.MINIMAP_WEB_CHROMIUM
const launchOptions = executablePath ? { executablePath } : {}

export default defineConfig({
  testDir: import.meta.dirname,
  testMatch: /[\\/]web[\\/][^\\/]+\.web\.mjs$/,
  fullyParallel: true,
  // Ein vergessenes `test.only` lässt den Lauf scheitern.
  forbidOnly: true,
  retries: 0,
  timeout: 30_000,
  expect: { timeout: 10_000 },
  reporter: [['list']],
  outputDir: join(import.meta.dirname, '../../artifacts/web'),
  use: { baseURL: url },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'], launchOptions } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } }
  ],
  webServer: { command: `npm run dev:web -- --port ${port}`, url, reuseExistingServer: true, timeout: 60_000 }
})
