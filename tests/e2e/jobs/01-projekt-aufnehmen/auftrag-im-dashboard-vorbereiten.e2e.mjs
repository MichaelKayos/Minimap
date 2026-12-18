// Job 01 „Projekt aufnehmen“. Das Projektfenster und seine Sessions kommen aus dem Hauptprozess.
import { byRole, clickClosingWindow, expect, expectOnlyWindows, find, test } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { environmentReady, project } from '../../support/shared.mjs'

const dashboard = () => find(environmentReady)
const composer = () => dashboard().getByRole('textbox')

nordlicht(({ startPage, switchToProjectWindow }) => {
  test.describe('Projekt aufnehmen › Auftrag im Dashboard vorbereiten', () => {
    // 1. Auftrag auf der Startseite schreiben → Ziel und Text sind sichtbar.
    // 2. Übergeben → Nordlicht zeigt den Auftrag im Dashboard.
    // 3. „Alle Sessions“ wählen → das Raster zeigt die geladenen Sessions.
    // 4. Zurückgehen → der Entwurf steht wieder im Dashboard desselben Fensters.
    test('Nach dem Blick ins Raster steht der Auftrag unverändert im Dashboard', async () => {
      const draft = 'Prüfe die Änderungen an der README.'
      await test.step('Auf der Startseite Nordlicht wählen und den Auftrag schreiben', async () => {
        await startPage()
        await byRole('combobox', 'Projekt für den Auftrag').selectOption({ value: project })
        await byRole('textbox', 'Auftrag für eine neue Session').fill(draft)
        await expect(byRole('textbox', 'Auftrag für eine neue Session')).toHaveValue(draft)
      })
      const projectWindow = await test.step('Den Auftrag an Nordlicht übergeben', async () => {
        await clickClosingWindow(byRole('button', /^Auftrag übergeben/))
        const handle = await switchToProjectWindow()
        await expect(byRole('heading', /Dashboard$/, dashboard())).toBeVisible()
        await expect(composer()).toHaveValue(draft)
        return handle
      })

      await test.step('Im Dashboard „Alle Sessions“ öffnen', async () => {
        await byRole('button', 'Alle Sessions', dashboard()).click()
        await expect(byRole('heading', 'Sessions')).toBeVisible()
        await expect(byRole('button', /^Beendet \(/)).toBeVisible()
      })

      await test.step('Über „Zurück“ wieder zum Entwurf wechseln', async () => {
        await byRole('button', 'Zurück').click()
        await expect(composer()).toHaveValue(draft)
        expectOnlyWindows(projectWindow)
      })
    })
  })
})
