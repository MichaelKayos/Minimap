// Job 04 „Projektdateien lesen und ändern“, Use Case 7 (job.md, erweiterungen/24). Echt sind der Lader der
// Nutzer-Erweiterungen mit der Adresse `minimap-extension://`, das Bündel der Probe
// (fixtures/erweiterungen/ansicht-probe) mit `vue` vom Host und der Schalter der Liste. Die Wahl der Ansicht prüft
// tests/unit/renderer/src/extensions/user-pane-kinds.node.test.ts, das Schließen
// tests/unit/renderer/src/plugins/pane-kinds-closing.node.test.ts, Hinweis und Text
// tests/unit/renderer/src/components/preview/FilePreview.extension-view.test.ts.
import { cp, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { byRole, e2eRoot, expect, find, test } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { editor, fileRow, showFiles, useStartState } from './ausgangslage.mjs'

const probe = fileURLToPath(new URL('../../../../fixtures/erweiterungen/ansicht-probe', import.meta.url))
const userExtensions = join(e2eRoot, 'profile', 'extensions')

// ohne Namen: Die Ansicht der Probe ist ein Absatz ohne Rolle mit Namen; sie trägt ihre Klasse.
const probeView = () => find('.ansicht-probe')
const settingsButton = () => byRole('button', 'Einstellungen', byRole('navigation', 'Bereiche'))
const outlineEntry = (name) => byRole('button', name, byRole('navigation', 'Einstellungen'))
/** Der Schalter der Probe; sein Name trägt dahinter die Kennung. */
const probeSwitch = () => byRole('checkbox', /^Ansicht-Probe/, byRole('region', 'Erweiterungen'))

/** Die Seite zeigt den Abschnitt, den sie zuletzt zeigte (app-rahmen/84): beim zweiten Mal ohne neuen Fokus. */
async function openExtensions() {
  await settingsButton().click()
  await outlineEntry('Erweiterungen').click()
  await expect(byRole('heading', 'Erweiterungen')).toBeVisible()
}

async function openCount() {
  await showFiles()
  await fileRow('stand.count').click()
}

nordlicht(({ openProject }) => {
  test.describe('Projektdateien lesen und ändern › Eine Datei in der Ansicht einer Erweiterung lesen', () => {
    const { make } = useStartState()
    test.afterEach(async () => {
      await rm(userExtensions, { recursive: true, force: true })
    })

    test('stand.count steht in der Ansicht der Probe; abgeschaltet Text, wieder an die Ansicht', async () => {
      await test.step('Die Probe und stand.count, Nordlicht öffnen', async () => {
        await cp(probe, join(userExtensions, 'ansicht-probe'), { recursive: true })
        await make('stand.count', 'Stand 7\nRest\n')
        await openProject()
      })

      await test.step('stand.count öffnen: die Ansicht der Probe', async () => {
        await openCount()
        await expect(probeView()).toHaveText('stand.count: Stand 7')
      })

      // Den Hinweis „Ansicht-Probe ist aus: Felder geschlossen“ für ein sichtbares Feld prüft der Unit-Test oben:
      // Die Einstellungen verdecken die Felder hier.
      await test.step('Die Probe abhaken', async () => {
        await openExtensions()
        await probeSwitch().click()
        await expect(probeSwitch()).not.toBeChecked()
        await expect(probeView()).toHaveCount(0)
      })

      await test.step('stand.count öffnen: Text im Editor', async () => {
        await openCount()
        await expect(editor()).toHaveValue('Stand 7\nRest\n')
        await expect(probeView()).toHaveCount(0)
      })

      await test.step('Die Probe anhaken: wieder die Ansicht', async () => {
        await openExtensions()
        await probeSwitch().click()
        await expect(probeSwitch()).toBeChecked()
        await openCount()
        await expect(probeView()).toHaveText('stand.count: Stand 7')
      })
    })
  })
})
