// Job 01 „Projekt aufnehmen“, Use Case 4 (job.md); übernommen von testing/44 (02-umgebung-und-sessions).
// Die Ordnerwahl des Systems ersetzt der Treiber (`withDialogs`); ob die App das Fenster nach vorn holt,
// zählt der Treiber im Hauptprozess (`watchFocus`).
import { projectName } from '../../fixtures/fixtures.mjs'
import { byRole, clickClosingWindow, expect, switchTo, test, windows } from '../../support/harness.mjs'
import {
  openFolder,
  pick,
  project,
  showStartPage,
  startTitle,
  watchFocus,
  windowTitles,
  withDialogs
} from '../../support/shared.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'

nordlicht(({ openProject, start }) => {
  test.describe('Projekt aufnehmen › Offene Umgebung nach vorn holen', () => {
    test('Die schon offene Umgebung kommt nach vorn, ein zweites Fenster gibt es nicht', async () => {
      let projectWindow
      await test.step('Nordlicht öffnen', async () => {
        projectWindow = await openProject()
        await expect.poll(windowTitles).toEqual([projectName])
      })

      await test.step('Datei → Startseite: Startseite und Nordlicht sind offen', async () => {
        start.window = await showStartPage()
        await expect.poll(async () => (await windowTitles()).sort()).toEqual([startTitle, projectName].sort())
      })

      await withDialogs(async ({ choose }) => {
        await test.step('„Ordner öffnen“, Nordlicht wählen: die App holt das Fenster von Nordlicht nach vorn', async () => {
          await pick(choose, project)
          const expectFocused = await watchFocus(projectName)
          await clickClosingWindow(openFolder())
          await expect(expectFocused()).resolves.toBeTruthy()
        })
      })

      await test.step('Nur das Fenster Nordlicht ist offen, dasselbe wie vorher', async () => {
        await expect.poll(windowTitles).toEqual([projectName])
        expect(windows()).toEqual([projectWindow])
      })

      await test.step('Im Fenster steht weiter das Raster von Nordlicht', async () => {
        await switchTo(projectWindow)
        await expect(byRole('button', /^Beendet \(/)).toBeVisible()
      })
    })
  })
})
