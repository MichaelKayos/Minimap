import { browser } from '@wdio/globals'
import { writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'

const root = process.env.MINIMAP_E2E_ROOT
if (!root) throw new Error('Starte die Suite mit npm run test:e2e.')
const stage = process.env.MINIMAP_E2E_STAGE ?? 'fake'
/** `real`: zweite Stufe mit echter Plattform und nachgebautem `claude` (Ticket 18). */
const real = stage === 'real'
/** Welche Specs zu welcher Stufe gehören. Die Sprach-Stufen laufen ohne festgenagelte Sprache (Feinschliff 21). */
const specs = {
  fake: './*.e2e.mjs',
  real: './real/*.e2e.mjs',
  sprache: './sprache/gemerkt.e2e.mjs',
  englisch: './sprache/englisch.e2e.mjs'
}[stage]
if (!specs) throw new Error(`Unbekannte Stufe: ${stage}`)

export const config = {
  runner: 'local',
  framework: 'mocha',
  reporters: ['spec'],
  specs: [specs],
  maxInstances: 1,
  // MINIMAP_E2E_GREP: nur Fälle, deren Titel passt, etwa um einen Fall oft zu wiederholen.
  mochaOpts: { timeout: 45_000, ...(process.env.MINIMAP_E2E_GREP ? { grep: process.env.MINIMAP_E2E_GREP } : {}) },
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
