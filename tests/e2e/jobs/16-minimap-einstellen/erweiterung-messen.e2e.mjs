// Job 16, Use Case 12. Die Probe lebt ausschließlich im isolierten Profil.
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { projectName } from '../../fixtures/fixtures.mjs'
import { byRole, e2eRoot, expect, find, restartApp, test } from '../../support/harness.mjs'
import { host } from '../../support/driver.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'

const folder = join(e2eRoot, 'profile', 'extensions', 'messprobe')
nordlicht(({ openProject }) => {
  test.describe('Minimap einstellen › Erweiterung messen', () => {
    test.afterEach(async () => {
      await rm(folder, { recursive: true, force: true })
      await restartApp()
    })
    test('Messung einer Nutzer-Erweiterung im Systemmonitor lesen', async () => {
      await test.step('Messprobe installieren und Nordlicht öffnen', async () => {
        await mkdir(join(folder, 'dist'), { recursive: true })
        await writeFile(
          join(folder, 'extension.json'),
          JSON.stringify({
            id: 'messprobe',
            name: 'Messprobe',
            version: '1.0.0',
            minAppVersion: '0.1.0',
            main: 'dist/main.js',
            activation: { events: ['environment.opened'] },
            diagnostics: ['abgleich'],
            messages: { en: {} }
          })
        )
        await writeFile(
          join(folder, 'dist', 'main.js'),
          "export default {activate({api}) { api.diagnostics.start('abgleich')('ok') }}"
        )
        await restartApp()
        await openProject()
      })
      await test.step('Im Systemmonitor die Quelle und das Ergebnis lesen', async () => {
        await host.menu.clickId('system-monitor', { window: projectName })
        await expect(byRole('heading', 'Systemmonitor')).toBeVisible()
        await find('summary*=Messungen von Erweiterungen').click()
        const table = byRole('table', 'Messungen von Erweiterungen')
        await expect(table).toContainText('messprobe')
        await expect(table).toContainText('abgleich')
        await expect(table).toContainText('Erfolgreich')
      })
    })
  })
})
