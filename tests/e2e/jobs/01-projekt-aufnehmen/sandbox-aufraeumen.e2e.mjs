// Job 01 „Projekt aufnehmen“, Use Case 6 (job.md). Ordner, Absturz und Neustart sind echt; `git` ersetzt die Plattform
// des Testprofils: Geändert ist eine Sandbox dort, sobald `notiz.md` darin liegt (`sandboxState`).
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { byRole, clickClosingWindow, expect, restartApp, test } from '../../support/harness.mjs'
import { environmentReady, switchToNewWindow } from '../../support/shared.mjs'
import { host } from '../../support/driver.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { clearSandboxes, sandboxFolders, sandboxes, shownFolder } from '../../support/sandboxes.mjs'

nordlicht(({ startPage }) => {
  test.describe('Projekt aufnehmen › Sandbox-Projekte nach einem Absturz', () => {
    test.afterAll(clearSandboxes)

    // 1. Zwei Sandboxes anlegen → beide im Sandbox-Ordner.
    // 2. In die zweite eine Datei legen, Absturz, Neustart → nur die zweite liegt noch da.
    // 3. Startseite → sie steht zuerst, als „Verwaist“ mit „1 Änderung“.
    // 4. „Löschen“ → Rückfrage, Fokus auf „Abbrechen“.
    // 5. „Löschen“ in der Rückfrage → Karte und Ordner sind fort.
    test('Die unveränderte ist fort, die geänderte ist „Verwaist“ und lässt sich löschen', async () => {
      let changed
      await test.step('Zwei Sandboxes anlegen', async () => {
        const start = await startPage()
        await clickClosingWindow(byRole('button', 'Sandbox-Projekt'))
        const first = await switchToNewWindow([start], environmentReady)
        await byRole('button', /^Sandbox · /).click()
        await byRole('menuitem', 'Sandbox-Projekt').click()
        await switchToNewWindow([first], environmentReady)
        changed = await shownFolder()
        expect(await sandboxFolders()).toHaveLength(2)
      })

      await test.step('Absturz und Neustart: Nur die geänderte liegt noch da', async () => {
        await writeFile(join(sandboxes, changed, 'notiz.md'), 'Meine Notiz\n')
        await host.process.crashMain()
        await restartApp({ afterCrash: true })
        await expect.poll(sandboxFolders, { timeout: 30_000 }).toEqual([changed])
      })

      const card = byRole('list', 'Zuletzt geöffnet').getByRole('listitem').first()
      await test.step('Startseite: Sie steht zuerst und ist „Verwaist“', async () => {
        await expect(card).toContainText('Verwaist')
        await expect(card).toContainText('1 Änderung')
        await expect(card.getByRole('button', { name: 'Behalten …' })).toBeEnabled()
      })

      const question = byRole('alertdialog', /^„Sandbox · .+“ löschen\?$/)
      await test.step('„Löschen“ fragt, der Fokus liegt auf „Abbrechen“', async () => {
        await card.getByRole('button', { name: 'Löschen' }).click()
        await expect(question).toContainText('1 Änderung')
        await expect(question.getByRole('button', { name: 'Abbrechen Esc' })).toBeFocused()
      })

      await test.step('„Löschen“ in der Rückfrage: Karte und Ordner sind fort', async () => {
        await question.getByRole('button', { name: 'Löschen' }).click()
        await expect(byRole('button', 'Behalten …')).toHaveCount(0)
        await expect.poll(sandboxFolders, { timeout: 30_000 }).toEqual([])
      })
    })
  })
})
