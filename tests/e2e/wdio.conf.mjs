import { browser } from '@wdio/globals'
import { writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'

const root = process.env.MINIMAP_E2E_ROOT
if (!root) throw new Error('Starte die Suite mit npm run test:e2e.')
/** `real`: zweite Stufe mit echter Plattform und nachgebautem `claude` (Ticket 18). */
const real = process.env.MINIMAP_E2E_STAGE === 'real'

export const config = {
  runner: 'local',
  framework: 'mocha',
  reporters: ['spec'],
  specs: [real ? './real/*.e2e.mjs' : './*.e2e.mjs'],
  maxInstances: 1,
  mochaOpts: { timeout: 45_000 },
  waitforTimeout: 10_000,
  connectionRetryTimeout: 30_000,
  connectionRetryCount: 0,
  logLevel: 'warn',
  outputDir: process.env.MINIMAP_E2E_ARTIFACTS,
  services: ['electron'],
  capabilities: [{
    browserName: 'electron',
    'wdio:chromedriverOptions': { allowedIps: ['127.0.0.1'] },
    'wdio:electronServiceOptions': {
      appEntryPoint: resolve(import.meta.dirname, `../../${real ? 'out-e2e-real' : 'out-e2e'}/main/index.js`),
      appArgs: [`--user-data-dir=${join(root, 'profile')}`, '--force-device-scale-factor=1'],
      captureMainProcessLogs: true,
      captureRendererLogs: true,
      mainProcessLogLevel: 'warn',
      rendererLogLevel: 'warn'
    }
  }],
  async onComplete(exitCode, _config, _capabilities, { passed, failed }) {
    await writeFile(join(root, 'result.json'), JSON.stringify({ exitCode, passed, failed }))
  },
  async afterTest(test, _context, { passed }) {
    if (passed) return
    const name = test.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, '')
    try {
      await browser.saveScreenshot(join(process.env.MINIMAP_E2E_ARTIFACTS, `${name}.png`))
    } catch (error) {
      console.warn('Fehlerbild konnte nicht gespeichert werden', error.message)
    }
  }
}
