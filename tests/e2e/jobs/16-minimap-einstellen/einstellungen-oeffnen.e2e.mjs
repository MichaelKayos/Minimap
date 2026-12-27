// Job 16 „Minimap einstellen“, Use Case 1 (job.md). Echt sind das Menü des Hauptprozesses (Gehe zu, das Häkchen
// „Datei › Automatisch speichern“), Fenster und Fokus nach dem Sprung und `settings.json` über IPC.
import { projectName } from '../../fixtures/fixtures.mjs'
import { byRole, expect, test } from '../../support/harness.mjs'
import { host } from '../../support/driver.mjs'
import { ribbonArea } from '../../support/shared.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { group, outlineEntry, outlineFilter, pageHeading, settingsButton, useStartState } from './ausgangslage.mjs'

/** Das Häkchen „Datei › Automatisch speichern“ im Menü der App. */
const autoSaveChecked = () => host.menu.checked('auto-save')

nordlicht(({ openProject }) => {
  test.describe('Minimap einstellen › Einstellungen öffnen und ändern', () => {
    useStartState()

    // 1. Umgebung Nordlicht öffnen → das Raster „Sessions“.
    // 2. „Gehe zu → Einstellungen“ im Menü → die Seite Einstellungen mit dem Abschnitt „Allgemein“, der Filter der Gliederung hat den Fokus, der Knopf im Ribbon ist gewählt.
    // 3. → die Seitenleiste zeigt die Gliederung mit den Gruppen der Seite.
    // 4. „Dokumente“ in der Gliederung → die Seite zeigt nur den Abschnitt „Dokumente“, seine Überschrift hat den Fokus, der Eintrag ist markiert.
    // 5. „Allgemein“ in der Gliederung → der Abschnitt „Allgemein“, seine Überschrift hat den Fokus.
    // 6. „Automatisch speichern“ anhaken → das Häkchen im Menü „Datei“ ist gesetzt.
    // 7. „Automatisch speichern“ wieder abhaken → das Häkchen im Menü ist weg.
    // 8. „Dateien“ im Ribbon → die Seite Einstellungen ist zu, Dateien ist gewählt.
    test('Gehe zu öffnet die Einstellungen, die Gliederung springt, und Automatisch speichern folgt im Menü', async () => {
      await test.step('Umgebung Nordlicht öffnen', async () => {
        await openProject()
        await expect(byRole('heading', 'Sessions')).toBeVisible()
      })

      await test.step('„Gehe zu → Einstellungen“ im Menü', async () => {
        await host.menu.click(['Gehe zu', 'Einstellungen'], { window: projectName })
        await expect(pageHeading('Allgemein')).toBeVisible()
        await expect(outlineFilter()).toBeFocused()
        await expect(settingsButton()).toHaveAttribute('aria-current', 'page')
      })

      await test.step('Die Seitenleiste zeigt die Gliederung', async () => {
        for (const name of [
          'Allgemein',
          'Dokumente',
          'Anbieter',
          'Autopilot',
          'Workflow',
          'Erweiterungen',
          'MCP-Server'
        ]) {
          await expect(outlineEntry(name)).toBeVisible()
        }
        await expect(outlineEntry('Allgemein')).toHaveAttribute('aria-current', 'page')
      })

      await test.step('„Dokumente“ in der Gliederung', async () => {
        await outlineEntry('Dokumente').click()
        await expect(pageHeading('Dokumente')).toBeFocused()
        await expect(group('Allgemein')).not.toBeAttached()
        await expect(outlineEntry('Dokumente')).toHaveAttribute('aria-current', 'page')
      })

      await test.step('„Allgemein“ in der Gliederung', async () => {
        await outlineEntry('Allgemein').click()
        await expect(pageHeading('Allgemein')).toBeFocused()
      })

      const autoSave = () => byRole('checkbox', 'Automatisch speichern', group('Allgemein'))

      await test.step('„Automatisch speichern“ anhaken', async () => {
        await expect(autoSave()).not.toBeChecked()
        await autoSave().click()
        await expect(autoSave()).toBeChecked()
        await expect.poll(autoSaveChecked).toBe(true)
      })

      await test.step('„Automatisch speichern“ wieder abhaken', async () => {
        await autoSave().click()
        await expect(autoSave()).not.toBeChecked()
        await expect.poll(autoSaveChecked).toBe(false)
      })

      await test.step('„Dateien“ im Ribbon verlässt die Seite', async () => {
        await ribbonArea('explorer').click()
        await expect(pageHeading()).not.toBeAttached()
        await expect(ribbonArea('explorer')).toHaveAttribute('aria-current', 'true')
      })
    })
  })
})
