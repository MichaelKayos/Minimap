// Job 04 „Projektdateien lesen und ändern“, Use Case 4 (job.md). Das Rechtsklick-Menü baut der
// Hauptprozess; der Treiber fängt es ab (`host.contextMenu`). Der Papierkorb ist im Hauptweg echt, in den
// Abzweigen scheitert er über `host.mockShell('trash')`; die Probe des Datei-Ports bleibt echt.
import { byRole, expect, find, keys, test } from '../../support/harness.mjs'
import { chooseInEntryMenu, menuOf, project } from '../../support/shared.mjs'
import { deleteKeys, pinFolder, primaryKey } from '../../support/system.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { expectMainError } from '../../support/logged-errors.mjs'
import { ask, useStartState, editor, fileRow, inProject, onDisk, showFiles } from './ausgangslage.mjs'

const question = (name) => `„${name}“ in den Papierkorb verschieben?`
const noTrash = 'Kein Papierkorb verfügbar. Endgültig löschen?'
const notice = () => find('[role="status"]*=Ein Eintrag ließ sich nicht löschen.')

/** Rechtsklick auf `name`, „Löschen …“. */
async function deleteViaMenu(name) {
  await menuOf(fileRow(name))
  await chooseInEntryMenu('Löschen …')
}

/** Hält `.minimap` an seinem Platz: Papierkorb und Probe des Datei-Ports scheitern daran. Gibt die Freigabe zurück. */
const pin = () => pinFolder({ parent: project, inside: inProject('.minimap/test.json') })

nordlicht(({ openProject }) => {
  test.describe('Projektdateien lesen und ändern › Dateien löschen', () => {
    const { make, track, mockShell, releaseAfter } = useStartState()

    test('Gelöschte Einträge liegen im Papierkorb, die offene Ansicht schließt sich', async () => {
      await test.step('Umgebung Nordlicht öffnen, Ribbon „Dateien“', async () => {
        for (const n of [1, 2, 3, 4]) await make(`loeschen-${n}.txt`, `loeschen-${n}\n`)
        await openProject()
        await showFiles()
        await expect(fileRow('loeschen-4.txt')).toBeVisible()
      })

      await test.step('Rechtsklick auf loeschen-1.txt', async () => {
        expect(await menuOf(fileRow('loeschen-1.txt'))).toContainEqual(['Löschen …', true])
      })

      await test.step('„Löschen …“ wählen', async () => {
        await chooseInEntryMenu('Löschen …')
        await expect(ask(question('loeschen-1.txt'))).toBeVisible()
      })

      await test.step('„Löschen“', async () => {
        await byRole('button', 'Löschen', ask(question('loeschen-1.txt'))).click()
        await expect(fileRow('loeschen-1.txt')).toBeHidden()
      })

      await test.step('loeschen-1.txt ist nicht mehr im Ordner', async () => {
        await expect.poll(() => onDisk('loeschen-1.txt')).toBe(false)
        // Erst nach dem Neulesen setzt der Baum die Auswahl des vorigen Löschvorgangs zurück.
        await expect(fileRow('loeschen-1.txt')).not.toBeAttached()
        await expect(byRole('tree', 'Nordlicht')).toHaveAttribute('aria-busy', 'false')
      })

      await test.step('loeschen-2.txt öffnen', async () => {
        await fileRow('loeschen-2.txt').click()
        await expect(editor()).toHaveValue('loeschen-2\n')
      })

      await test.step('Mit der Kürzeltaste auf loeschen-3.txt klicken', async () => {
        await fileRow('loeschen-3.txt').click({ modifiers: [primaryKey] })
        await expect(fileRow('loeschen-3.txt')).toHaveAttribute('aria-selected', 'true')
        await expect(byRole('tree', 'Nordlicht')).toBeFocused()
      })

      await test.step('Taste zum Löschen', async () => {
        await keys(...deleteKeys)
        await expect(ask('2 Einträge in den Papierkorb verschieben?')).toBeVisible()
      })

      await test.step('„Löschen“: die Vorschau von loeschen-2.txt schließt sich', async () => {
        await byRole('button', 'Löschen', ask('2 Einträge in den Papierkorb verschieben?')).click()
        await expect(editor()).toBeHidden()
      })

      await test.step('Nur loeschen-4.txt ist noch im Ordner', async () => {
        await expect
          .poll(() => Promise.all(['loeschen-2.txt', 'loeschen-3.txt', 'loeschen-4.txt'].map(onDisk)))
          .toEqual([false, false, true])
      })
    })

    test('Ohne Papierkorb fragt die App eigens; erst „Endgültig löschen“ löscht', async () => {
      // Gewollt: Der fehlende Papierkorb steht im Protokoll.
      expectMainError({ operation: 'In den Papierkorb: ohne-papierkorb.txt' })
      await test.step('Umgebung Nordlicht öffnen, der Papierkorb fehlt', async () => {
        await make('ohne-papierkorb.txt', 'bleibt?\n')
        const trash = await mockShell('trash')
        await trash.rejectWith('Operation was aborted')
        await openProject()
        await showFiles()
        await expect(fileRow('ohne-papierkorb.txt')).toBeVisible()
      })

      await test.step('Rechtsklick, „Löschen …“', async () => {
        await deleteViaMenu('ohne-papierkorb.txt')
        await expect(ask(question('ohne-papierkorb.txt'))).toBeVisible()
      })

      await test.step('„Löschen“: die zweite Frage, „Abbrechen“ vorgewählt', async () => {
        await byRole('button', 'Löschen', ask(question('ohne-papierkorb.txt'))).click()
        await expect(byRole('button', 'Abbrechen', ask(noTrash))).toBeFocused()
      })

      await test.step('„Abbrechen“', async () => {
        await byRole('button', 'Abbrechen', ask(noTrash)).click()
        await expect(ask(noTrash)).toBeHidden()
      })

      await test.step('Die Datei ist noch da', async () => {
        expect(await onDisk('ohne-papierkorb.txt')).toBe(true)
      })

      await test.step('Noch einmal „Löschen …“, „Löschen“', async () => {
        await deleteViaMenu('ohne-papierkorb.txt')
        await byRole('button', 'Löschen', ask(question('ohne-papierkorb.txt'))).click()
        await expect(ask(noTrash)).toBeVisible()
      })

      await test.step('„Endgültig löschen“', async () => {
        await byRole('button', 'Endgültig löschen', ask(noTrash)).click()
        await expect(fileRow('ohne-papierkorb.txt')).toBeHidden()
      })

      await test.step('Die Datei ist nicht mehr im Ordner', async () => {
        await expect.poll(() => onDisk('ohne-papierkorb.txt')).toBe(false)
      })
    })

    test('Was sich nicht löschen lässt, nennt ein Hinweis mit Grund; vor .minimap warnt die Rückfrage', async () => {
      // Gewollt: Das festgehaltene `.minimap` lässt sich nicht in den Papierkorb legen.
      expectMainError({ operation: 'In den Papierkorb: .minimap' })
      await test.step('Umgebung Nordlicht öffnen, .minimap lässt sich nicht bewegen', async () => {
        await make('.minimap/test.json', '{}\n')
        track('.minimap')
        // Der Papierkorb meldet nur die Meldung des Systems; den Grund liefert die Probe des Datei-Ports (reliability/09).
        const trash = await mockShell('trash')
        await trash.rejectWith('EACCES: permission denied')
        releaseAfter(await pin())
        await openProject()
        await showFiles()
        await expect(fileRow('.minimap')).toBeVisible()
      })

      await test.step('Rechtsklick auf .minimap, „Löschen …“: eigene Warnung', async () => {
        await deleteViaMenu('.minimap')
        await expect(ask(question('.minimap'))).toContainText('„.minimap“ enthält, was Minimap für diesen Ordner')
      })

      await test.step('„Abbrechen“ ist vorgewählt', async () => {
        await expect(byRole('button', 'Abbrechen', ask(question('.minimap')))).toBeFocused()
      })

      await test.step('„Löschen“: ein Hinweis im Fenster', async () => {
        await byRole('button', 'Löschen', ask(question('.minimap'))).click()
        await expect(notice()).toBeVisible()
      })

      await test.step('Der Hinweis nennt Eintrag und Grund, nicht die Meldung des Systems', async () => {
        await expect(notice()).toHaveText(
          /^(?![\s\S]*EACCES)[\s\S]*\.minimap: (Dafür fehlen die Rechte\.|Ein anderes Programm hält die Datei\.)/
        )
      })

      await test.step('.minimap ist noch da', async () => {
        expect(await onDisk('.minimap/test.json')).toBe(true)
      })
    })
  })
})
