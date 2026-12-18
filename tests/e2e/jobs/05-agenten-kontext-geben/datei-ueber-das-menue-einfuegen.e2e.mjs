// Job 05 „Agenten Kontext geben“, Use Case 2 (job.md). Das Rechtsklick-Menü baut der Hauptprozess;
// der Treiber fängt es ab (`host.contextMenu`). Die Eingabe kommt im nachgebauten `attach` an.
import { byRole, expect, find, test } from '../../support/harness.mjs'
import { chooseInEntryMenu, menuOf, restoreMenus, expectFirstFrame, sidebarTab } from '../../support/shared.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { useStartState, pasted, received, sessionTitle } from './ausgangslage.mjs'

const attachId = 'menue05'
const insertInto = `In „${sessionTitle}“ einfügen`
// ohne Namen: Das Feld der Session im Vollbild hat keinen zugänglichen Namen, nur ihr Terminal.
const terminal = () => find('.pane:not(.preview)')
const terminalInput = () => byRole('textbox', 'Terminal input', terminal())

nordlicht(({ openProject }) => {
  test.describe('Agenten Kontext geben › Datei über das Menü in die Session einfügen', () => {
    const { runInBackground, attachStarted } = useStartState()
    test.afterEach(() => restoreMenus())

    test(`README.md steht über „${insertInto}“ in der Eingabe der Session`, async () => {
      await test.step('Umgebung Nordlicht öffnen, Kachel der Session öffnen', async () => {
        await runInBackground(attachId)
        await openProject()
        // Die Seitenleiste zeigt, was zuletzt gewählt war; der Explorer steht unter „Dateien“.
        await sidebarTab('explorer').click()
        await attachStarted(attachId)
        await byRole('button', `Session öffnen: ${sessionTitle}`).click()
        await expect(terminalInput()).toBeAttached()
      })

      await test.step('Rechtsklick auf README.md', async () => {
        // Der Eintrag wird erst wählbar, wenn das Terminal Eingaben annimmt.
        await expect.poll(() => menuOf(byRole('treeitem', 'README.md'))).toContainEqual([insertInto, true])
      })

      await test.step(`„${insertInto}“ wählen`, async () => {
        await chooseInEntryMenu(insertInto)
        await expect(terminalInput()).toBeFocused()
        await expectFirstFrame()
      })

      await test.step('Mitschrift: @README.md als Eingefügtes, ohne Enter', async () => {
        await expect.poll(() => received(attachId)).toBe(pasted('@README.md '))
      })
    })
  })
})
