// Job 01 „Projekt aufnehmen“. Das Projektfenster und seine Sessions kommen aus dem Hauptprozess.
import { byRole, expect, expectOnlyWindows, find, test } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { environmentReady } from '../../support/shared.mjs'

const dashboard = () => find(environmentReady)
const composer = () => dashboard().getByRole('textbox')

nordlicht(({ openDashboard }) => {
  test.describe('Projekt aufnehmen › Auftrag im Dashboard vorbereiten', () => {
    // 1. Nordlicht öffnen → das Projektfenster zeigt das Dashboard.
    // 2. Auftrag schreiben → der Entwurf steht in der Eingabe.
    // 3. „Alle Sessions“ wählen → das Raster zeigt die geladenen Sessions.
    // 4. Zurückgehen → der Entwurf steht wieder im Dashboard desselben Fensters.
    test('Nach dem Blick ins Raster steht der Auftrag unverändert im Dashboard', async () => {
      const draft = 'Prüfe die Änderungen an der README.'
      const projectWindow = await test.step('Nordlicht von der Startseite öffnen', async () => {
        const handle = await openDashboard()
        await expect(byRole('heading', /Dashboard$/, dashboard())).toBeVisible()
        return handle
      })

      await test.step('Den Auftrag schreiben, ohne ihn zu senden', async () => {
        await composer().fill(draft)
        await expect(composer()).toHaveValue(draft)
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
