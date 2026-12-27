// Job 12 „Nichts verlieren“, Use Case 1 (job.md). Fenster schließen, Minimap beenden und die
// Ordnerauswahl kommen über den Hauptprozess (`host.window.close`, `host.quit`, `host.mockDialog`).
import { projectName } from '../../fixtures/fixtures.mjs'
import { byRole, clickClosingWindow, expect, switchTo, test, waitUntil, windows } from '../../support/harness.mjs'
import { host } from '../../support/driver.mjs'
import { expectWindows, pick, showStartPage, startTitle, switchFolder, withDialogs } from '../../support/shared.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { allowMainError } from '../../support/logged-errors.mjs'
import {
  useStartState,
  editor,
  fileRow,
  read,
  showFiles,
  typeAtEnd,
  unsavedMark,
  unsavedQuestion
} from './ausgangslage.mjs'

const answer = (name, label) => byRole('button', label, unsavedQuestion(name))

nordlicht(({ openProject }) => {
  test.describe('Nichts verlieren › Ungespeichertes beim Schließen', () => {
    const { make, makeFolder } = useStartState()

    test('Die Rückfrage hält Fenster und App offen; „Verwerfen“ schließt, die Datei bleibt, wie sie war', async () => {
      const file = 'fenster.txt'
      let projectWindow
      await test.step('Umgebung Nordlicht öffnen, fenster.txt öffnen', async () => {
        await make(file, 'fenster')
        projectWindow = await openProject()
        await showFiles()
        await fileRow(file).click()
        await expect(editor()).toHaveValue('fenster')
      })

      await test.step('„!“ ans Ende tippen', async () => {
        await typeAtEnd('!')
        await expect(unsavedMark()).toBeVisible()
      })

      await test.step('Fenster schließen: die Rückfrage', async () => {
        await host.window.close(projectName)
        await expect(unsavedQuestion(file)).toBeVisible()
      })

      await test.step('„Abbrechen“: Fenster und Text bleiben', async () => {
        await answer(file, 'Abbrechen').click()
        await expectWindows(projectName)
        await expect(editor()).toHaveValue('fenster!')
      })

      await test.step('Minimap beenden: die Rückfrage', async () => {
        await host.quit()
        await expect(unsavedQuestion(file)).toBeVisible()
      })

      await test.step('„Abbrechen“: die App bleibt offen, mit *', async () => {
        await answer(file, 'Abbrechen').click()
        await expectWindows(projectName)
        await expect(unsavedMark()).toBeVisible()
      })

      await test.step('Datei › Startseite: ein zweites Fenster, damit die App mit dem ersten nicht endet', async () => {
        await showStartPage()
        await expectWindows(startTitle, projectName)
      })

      await test.step('Fenster der Umgebung schließen, „Verwerfen“: nur die Startseite bleibt', async () => {
        await switchTo(projectWindow)
        await host.window.close(projectName)
        await expect(unsavedQuestion(file)).toBeVisible()
        await clickClosingWindow(answer(file, 'Verwerfen'))
        await expectWindows(startTitle)
      })

      await test.step('Die Datei auf der Platte ist unverändert', async () => {
        expect(await read(file)).toBe('fenster')
      })
    })

    test('Beim Wechseln der Umgebung fragt das alte Fenster; „Verwerfen“ schließt es, die Datei bleibt', async () => {
      // Selten (macOS, 1 von 5 im Flake-Lauf 50009872152): Der Ordner verschwindet, während der Explorer ihn liest (dateien/91).
      allowMainError({ operation: /^Lesen von /, message: 'missing', reason: 'Ordner verschwindet beim Lesen' })
      const file = 'wechsel.txt'
      let projectWindow
      let folder
      await withDialogs(async ({ choose }) => {
        await test.step('Umgebung Nordlicht öffnen, wechsel.txt öffnen', async () => {
          await make(file, 'wechsel')
          folder = await makeFolder('andere-umgebung')
          projectWindow = await openProject()
          await showFiles()
          await fileRow(file).click()
          await expect(editor()).toHaveValue('wechsel')
        })

        await test.step('„!“ ans Ende tippen', async () => {
          await typeAtEnd('!')
          await expect(unsavedMark()).toBeVisible()
        })

        await test.step('Datei › Ordner öffnen …, andere-umgebung: das neue Fenster ist da, das alte fragt', async () => {
          await pick(choose, folder)
          await switchFolder().click()
          await waitUntil(async () => windows().length === 2)
          await switchTo(projectWindow)
          await expect(unsavedQuestion(file)).toBeVisible()
        })

        await test.step('„Abbrechen“: beide Fenster bleiben, der Text auch', async () => {
          await answer(file, 'Abbrechen').click()
          await expectWindows(projectName, 'andere-umgebung')
          await expect(editor()).toHaveValue('wechsel!')
        })

        await test.step('Noch einmal wechseln: die Rückfrage', async () => {
          await switchFolder().click()
          await expect(unsavedQuestion(file)).toBeVisible()
        })

        await test.step('„Verwerfen“: das alte Fenster schließt sich', async () => {
          await clickClosingWindow(answer(file, 'Verwerfen'))
          await expectWindows('andere-umgebung')
        })
      })

      await test.step('Die Datei auf der Platte ist unverändert', async () => {
        expect(await read(file)).toBe('wechsel')
      })
    })
  })
})
