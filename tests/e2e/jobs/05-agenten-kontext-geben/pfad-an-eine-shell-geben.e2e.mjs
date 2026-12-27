// Job 05 „Agenten Kontext geben“, Use Case 5 (job.md). Die Shell ist tests/e2e/fixtures/fake-shell.cjs
// und zeigt, was ankommt; als unbekannte Shell schreibt sie unter Windows wie PowerShell, sonst wie POSIX.
import { join } from 'node:path'
import { byRole, expect, find, test } from '../../support/harness.mjs'
import { project, sidebarTab } from '../../support/shared.mjs'
import { shellQuotedPath } from '../../support/system.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { joinedBuffer } from '../../support/terminal-text.mjs'

/** Wie die Shell der E2E den Pfad der Datei `name` aus Nordlicht bekommt. */
const quoted = (name) => shellQuotedPath(join(project, name))
const fileRow = (name) => byRole('treeitem', name)
// ohne Namen: Die Fläche der Shell im Feld hat keinen zugänglichen Namen, nur ihr Terminal.
const stage = () => find('.shell-pane .stage')
const shellInput = () => byRole('textbox', 'Terminal input', stage())

/** Der Puffer der Shell; umbrochene Zeilen wieder als eine. */
const bufferText = () => joinedBuffer('.shell-terminal .host')

nordlicht(({ openProject }) => {
  test.describe('Agenten Kontext geben › Pfad an eine Shell geben', () => {
    test('Datei und Ordner stehen als absolute Pfade in der Eingabezeile der Shell', async () => {
      await test.step('Umgebung Nordlicht öffnen', async () => {
        await openProject()
        // Die Seitenleiste zeigt, was zuletzt gewählt war; der Explorer steht unter „Dateien“.
        await sidebarTab('explorer').click()
        await expect(fileRow('README.md')).toBeVisible()
      })

      await test.step('„Neues Terminal“', async () => {
        await byRole('button', 'Neues Terminal').click()
        await expect.poll(bufferText).toContain('fake$')
      })

      await test.step('README.md auf die Shell ziehen', async () => {
        await fileRow('README.md').dragTo(stage())
        await expect(shellInput()).toBeFocused()
      })

      await test.step('Ordner docs auf die Shell ziehen', async () => {
        await fileRow('docs').dragTo(stage())
        await expect(shellInput()).toBeFocused()
      })

      await test.step('Puffer der Shell: beide Pfade in einer Eingabezeile, nichts abgeschickt', async () => {
        await expect.poll(bufferText).toContain(`fake$ ${quoted('README.md')}${quoted('docs')}`)
        expect(await bufferText()).not.toContain('unbekannt')
      })
    })
  })
})
