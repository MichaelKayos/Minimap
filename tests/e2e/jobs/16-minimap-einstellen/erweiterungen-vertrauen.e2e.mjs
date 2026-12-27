// Job 16 „Minimap einstellen“, Use Case 6 (job.md, erweiterungen/11). Echt sind die Dateien der Erweiterung im
// Ordner Nordlicht (`.minimap/extensions/team-notizen/`), der Hash des Hauptprozesses über ihren Inhalt und das
// gespeicherte Vertrauen in `extension-trust.json` der Nutzerdaten über einen Neustart. Dialog, Marken, Fokus und
// Zurücknehmen prüfen tests/unit/renderer/src/components/extensions/ExtensionTrustDialog.test.ts,
// tests/unit/renderer/src/stores/extension-trust.node.test.ts und tests/unit/main/ipc/plugins/extension-trust.platform.test.ts.
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { byRole, e2eRoot, expect, restartApp, test } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { project } from '../../support/shared.mjs'
import { group, outlineEntry, settingsButton, useStartState } from './ausgangslage.mjs'

const extension = join(project, '.minimap', 'extensions', 'team-notizen')
const trustFile = join(e2eRoot, 'profile', 'extension-trust.json')

const manifest = {
  id: 'team-notizen',
  name: 'Team-Notizen',
  version: '1.0.0',
  minAppVersion: '0.1.0',
  renderer: 'dist/renderer.js',
  messages: { en: {} }
}

/** Legt die Erweiterung in den Ordner, mit `code` als Renderer-Bündel. */
async function placeExtension(code) {
  await mkdir(join(extension, 'dist'), { recursive: true })
  await writeFile(join(extension, 'extension.json'), JSON.stringify(manifest))
  await writeFile(join(extension, 'dist', 'renderer.js'), code)
}

/**
 * Die vertrauten Hashes je Ordner, wie Minimap sie gespeichert hat. Ohne `version`: Die trägt jede Datei der
 * Nutzerdaten (Port `AppData`), sie ist kein Ordner.
 */
const storedTrust = async () =>
  Object.fromEntries(
    Object.entries(JSON.parse(await readFile(trustFile, 'utf8').catch(() => '{}'))).filter(([key]) => key !== 'version')
  )

const question = (title) => byRole('alertdialog', title)
const firstTitle = 'Erweiterungen aus „Nordlicht“ vertrauen?'
const againTitle = 'Geänderte Erweiterungen vertrauen?'
// ohne Namen: Die Zeile der Liste hat keine Rolle mit Namen; sie trägt die Kennung als `data-extension`.
const row = () => group('Erweiterungen').locator('[data-origin="folder"] [data-extension="team-notizen"]')

nordlicht(({ openProject }) => {
  test.describe('Minimap einstellen › Erweiterungen eines Ordners vertrauen', () => {
    useStartState()
    test.beforeEach(() => placeExtension('export default {}'))
    test.afterEach(async () => {
      await rm(join(project, '.minimap', 'extensions'), { recursive: true, force: true })
      await rm(trustFile, { force: true })
    })

    // 1. Nordlicht mit einer Erweiterung unter .minimap/extensions/ öffnen → die Vertrauensfrage nennt den Ordner und die Erweiterung, der Fokus steht auf „Nicht starten“.
    // 2. „Vertrauen und starten“ → die Frage ist zu; die Nutzerdaten halten den Hash der Erweiterung für Nordlicht.
    // 3. „Einstellungen“, „Erweiterungen“ → Team-Notizen steht unter „Aus diesem Ordner“ als „an“.
    // 4. Das Bündel der Erweiterung ändern, Minimap neu starten, Nordlicht öffnen → die Frage kommt erneut, mit „geändert“.
    // 5. Esc → die Frage ist zu; in den Einstellungen steht Team-Notizen als „nicht vertraut“.
    test('Die Frage kommt beim ersten Öffnen und nach einer Änderung erneut; erst nach dem Vertrauen ist sie an', async () => {
      await test.step('Nordlicht öffnen: die Vertrauensfrage', async () => {
        await openProject()
        await expect(question(firstTitle)).toBeVisible()
        await expect(question(firstTitle)).toContainText('Team-Notizen')
        await expect(byRole('button', /^Nicht starten/, question(firstTitle))).toBeFocused()
      })

      await test.step('„Vertrauen und starten“', async () => {
        await byRole('button', 'Vertrauen und starten', question(firstTitle)).click()
        await expect(question(firstTitle)).toBeHidden()
        await expect
          .poll(async () => Object.values(await storedTrust()).map((hashes) => Object.keys(hashes)))
          .toEqual([['team-notizen']])
      })

      await test.step('In den Einstellungen an', async () => {
        await settingsButton().click()
        await outlineEntry('Erweiterungen').click()
        await expect(row()).toContainText('an')
        await expect(row()).not.toContainText('nicht vertraut')
      })

      await test.step('Nach einer Änderung und einem Neustart fragt Minimap erneut', async () => {
        await placeExtension('export default { geaendert: true }')
        await restartApp()
        await openProject()
        await expect(question(againTitle)).toBeVisible()
        await expect(question(againTitle)).toContainText('geändert')
      })

      await test.step('Esc: nicht vertraut', async () => {
        await byRole('button', /^Nicht starten/, question(againTitle)).press('Escape')
        await expect(question(againTitle)).toBeHidden()
        await settingsButton().click()
        await outlineEntry('Erweiterungen').click()
        await expect(row()).toContainText('nicht vertraut')
      })
    })
  })
})
