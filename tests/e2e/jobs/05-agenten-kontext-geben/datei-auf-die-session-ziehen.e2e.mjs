// Job 05 „Agenten Kontext geben“, Use Case 1 (job.md). Die Eingabe kommt im nachgebauten `attach` an
// (tests/e2e/fixtures/terminal-fixture.cjs), nicht in einem echten `claude`.
import { byRole, expect, find, test } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { useStartState, pasted, received, sessionTitle } from './ausgangslage.mjs'
import { expectFirstFrame, sidebarTab } from '../../support/shared.mjs'

const attachId = 'ziehen05'
const fileRow = (name) => byRole('treeitem', name)
const tile = () => byRole('button', `Session öffnen: ${sessionTitle}`)
// ohne Namen: Die Fläche des Terminals in der Kachel hat keinen zugänglichen Namen.
const tileSurface = () => find('article.has-live .live')
// ohne Namen: Das Feld der Session im Vollbild hat keinen zugänglichen Namen, nur ihr Terminal.
const terminal = () => find('.pane:not(.preview)')
const terminalInput = () => byRole('textbox', 'Terminal input', terminal())

nordlicht(({ openProject }) => {
  test.describe('Agenten Kontext geben › Datei auf die Session ziehen', () => {
    const { runInBackground, attachStarted } = useStartState()

    test('Datei und Ordner stehen als @pfad in der Eingabe der Session, ohne Enter', async () => {
      await test.step('Umgebung Nordlicht öffnen', async () => {
        await runInBackground(attachId)
        await openProject()
        // Die Seitenleiste zeigt, was zuletzt gewählt war; der Explorer steht unter „Dateien“.
        await sidebarTab('explorer').click()
        await attachStarted(attachId)
        await expect(tileSurface()).toBeVisible()
      })

      await test.step('README.md auf die Kachel im Raster ziehen', async () => {
        await fileRow('README.md').dragTo(tileSurface())
        await expect(tile()).toBeVisible()
        await expect(terminal()).toBeHidden()
      })

      await test.step('Kachel öffnen', async () => {
        await tile().click()
        await expect(terminalInput()).toBeAttached()
      })

      await test.step('README.md aufs Terminal ziehen', async () => {
        await fileRow('README.md').dragTo(terminal())
        await expect(terminalInput()).toBeFocused()
        await expectFirstFrame()
      })

      await test.step('Ordner docs aufs Terminal ziehen', async () => {
        await fileRow('docs').dragTo(terminal())
        await expect(terminalInput()).toBeFocused()
      })

      await test.step('Mitschrift: beide Pfade als Eingefügtes, ohne Enter', async () => {
        await expect.poll(() => received(attachId)).toBe(pasted('@README.md ') + pasted('@docs '))
      })
    })
  })
})
