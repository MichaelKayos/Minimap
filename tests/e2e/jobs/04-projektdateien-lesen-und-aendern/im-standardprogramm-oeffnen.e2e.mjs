// Job 04 „Projektdateien lesen und ändern“, Use Case 6 (job.md): Schutz beim Öffnen. Das Rechtsklick-Menü
// und die Rückfrage baut der Hauptprozess; der Treiber fängt das Menü ab (`host.contextMenu`) und
// beantwortet die Meldung des Systems (`host.mockDialog('message')`). Statt zu starten oder zu zeigen,
// zählen `host.mockShell('openPath')` und `host.mockShell('reveal')` mit.
import { expect, test } from '../../support/harness.mjs'
import { chooseInEntryMenu, menuOf, showInFolder } from '../../support/shared.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { useStartState, fileRow, showFiles } from './ausgangslage.mjs'

const openWithDefault = 'Im Standardprogramm öffnen'

nordlicht(({ openProject }) => {
  test.describe('Projektdateien lesen und ändern › Datei im Standardprogramm öffnen', () => {
    const { make, mockShell, mockDialog } = useStartState()

    test('Eine .bat startet erst nach „Öffnen“; die Vorgabe zeigt sie nur im Ordner', async () => {
      let message
      let openPath
      let reveal
      /** Rechtsklick auf start18.bat, „Im Standardprogramm öffnen“, die Rückfrage antwortet mit `answer`. */
      const openScript = async (answer) => {
        await message.resolveWith(answer)
        await menuOf(fileRow('start18.bat'))
        await chooseInEntryMenu(openWithDefault)
      }
      const calls = async () => ({
        asked: (await message.calls()).length,
        started: (await openPath.calls()).map(([path]) => path.split(/[\\/]/).at(-1)),
        shown: (await reveal.calls()).length
      })

      await test.step('Umgebung Nordlicht öffnen, Ribbon „Dateien“', async () => {
        await make('start18.bat', '@echo off\r\necho Hallo\r\n')
        message = await mockDialog('message')
        openPath = await mockShell('openPath')
        await openPath.resolveWith(null)
        reveal = await mockShell('reveal')
        await openProject()
        await showFiles()
        await expect(fileRow('start18.bat')).toBeVisible()
      })

      await test.step(`Rechtsklick, „${openWithDefault}“: die App fragt`, async () => {
        await openScript(2)
        await expect
          .poll(async () => (await message.calls())[0]?.[1])
          .toMatchObject({
            message: '„start18.bat“ kann ein Programm starten. Trotzdem öffnen?',
            buttons: [showInFolder, 'Öffnen', 'Abbrechen'],
            defaultId: 0,
            cancelId: 2
          })
      })

      await test.step('„Abbrechen“: nichts startet, nichts wird gezeigt', async () => {
        expect(await calls()).toEqual({ asked: 1, started: [], shown: 0 })
      })

      await test.step(`Noch einmal, die Vorgabe „${showInFolder}“`, async () => {
        await openScript(0)
        await expect.poll(calls).toEqual({ asked: 2, started: [], shown: 1 })
      })

      await test.step('Noch einmal, „Öffnen“: erst jetzt startet die Datei', async () => {
        await openScript(1)
        await expect.poll(calls).toEqual({ asked: 3, started: ['start18.bat'], shown: 1 })
      })
    })
  })
})
