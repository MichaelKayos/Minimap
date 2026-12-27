// Job 01 „Projekt aufnehmen“, Use Case 7 (job.md). Ordner, Fenster und Löschen sind echt; `git` ersetzt die Plattform des
// Testprofils: Geändert ist eine Sandbox dort, sobald `notiz.md` darin liegt (`sandboxState`).
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { byRole, clickClosingWindow, expect, expectOnlyWindows, switchTo, test } from '../../support/harness.mjs'
import { environmentReady, showStartPage, switchToNewWindow } from '../../support/shared.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { clearSandboxes, sandboxFolders, sandboxes, shownFolder } from '../../support/sandboxes.mjs'

const question = () => byRole('alertdialog', /^„Sandbox · .+“ löschen\?$/)
const card = () => byRole('list', 'Zuletzt geöffnet').getByRole('button', { name: /^Sandbox · .+ löschen …$/ })

nordlicht(({ startPage }) => {
  test.describe('Projekt aufnehmen › Sandbox-Projekt löschen', () => {
    test.afterAll(clearSandboxes)

    // 1. Sandbox anlegen, eine Datei hineinlegen → nur ihr Fenster ist offen.
    // 2. Ordnerumschalter → „Sandbox löschen …“ → Rückfrage mit „1 Änderung“, Fokus auf „Abbrechen“.
    // 3. „Löschen“ → das Fenster ist zu, die Startseite steht da, Ordner und Karte sind fort.
    // 4. Neue Sandbox anlegen, Startseite daneben öffnen → ihre Karte steht da.
    // 5. „Sandbox löschen …“ an der Karte → Rückfrage, auch ohne Änderungen.
    // 6. „Löschen“ → nur die Startseite ist offen, Ordner und Karte sind fort.
    test('Aus dem Umschalter und von der Karte: Fenster zu, Startseite da, Ordner fort', async () => {
      let first
      await test.step('Sandbox anlegen und eine Datei hineinlegen: nur ihr Fenster ist offen', async () => {
        const start = await startPage()
        await clickClosingWindow(byRole('button', 'Sandbox-Projekt'))
        first = await switchToNewWindow([start], environmentReady)
        await expect.poll(() => start.isClosed()).toBe(true)
        await writeFile(join(sandboxes, await shownFolder(), 'notiz.md'), 'Meine Notiz\n')
        expectOnlyWindows(first)
      })

      await test.step('Ordnerumschalter → „Sandbox löschen …“ fragt, der Fokus liegt auf „Abbrechen“', async () => {
        await byRole('button', /^Sandbox · /).click()
        await byRole('menuitem', 'Sandbox löschen …').click()
        await expect(question()).toContainText('1 Änderung')
        await expect(question().getByRole('button', { name: 'Abbrechen Esc' })).toBeFocused()
      })

      let start
      await test.step('„Löschen“: Das letzte Fenster ist zu, die Startseite steht da, Ordner und Karte sind fort', async () => {
        await clickClosingWindow(question().getByRole('button', { name: 'Löschen', exact: true }))
        start = await switchToNewWindow([first], 'h1=Startseite')
        await expect.poll(() => first.isClosed()).toBe(true)
        await expect.poll(sandboxFolders, { timeout: 30_000 }).toEqual([])
        await expect(card()).toHaveCount(0)
      })

      let second
      await test.step('Neue Sandbox, Startseite daneben: Ihre Karte steht da', async () => {
        await clickClosingWindow(byRole('button', 'Sandbox-Projekt'))
        second = await switchToNewWindow([start], environmentReady)
        await expect.poll(() => start.isClosed()).toBe(true)
        start = await showStartPage()
        await expect(card()).toHaveCount(1)
      })

      await test.step('„Sandbox löschen …“ an der Karte fragt auch ohne Änderungen', async () => {
        await card().click()
        await expect(question()).toContainText('Unverändert')
      })

      await test.step('„Löschen“: Nur die Startseite ist offen, Ordner und Karte sind fort', async () => {
        await question().getByRole('button', { name: 'Löschen', exact: true }).click()
        await expect.poll(() => second.isClosed()).toBe(true)
        await switchTo(start)
        await expect.poll(sandboxFolders, { timeout: 30_000 }).toEqual([])
        await expect(card()).toHaveCount(0)
        expectOnlyWindows(start)
      })
    })
  })
})
