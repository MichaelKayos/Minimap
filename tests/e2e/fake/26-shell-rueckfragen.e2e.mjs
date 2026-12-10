// Rückfragen mit Shells (terminal/44, Plan `.scratch/terminal/specs/shell.md`, Entscheidungen 9, 18, 20):
// Beenden der App, Schließen des Fensters und ein Wechsel der Umgebung, der das Fenster schließt,
// nennen Terminals, in denen ein Programm läuft; Neuladen fragt nicht. `warten` in der Fake-Shell
// (`tests/e2e/fixtures/fake-shell.cjs`) startet dafür einen echten Kindprozess. Texte mit 0, 1 und
// 2 Terminals auf Deutsch und Englisch prüfen die Unit-Tests (`quit-question.test.ts`).
import { join } from 'node:path'
import { mkdir } from 'node:fs/promises'
import { projectName } from '../fixtures/fixtures.mjs'
import { e2eRoot, expect, find, inPage, innerText, keys, page, pause, test, waitUntil } from '../support/harness.mjs'
import { host } from '../support/driver.mjs'
import { environmentReady, expectWindows, pick, switchFolder, withDialogs } from './support/shared.mjs'
import { nordlicht } from './support/nordlicht.mjs'

/** Die letzten Zeilen der Shell im Feld, als Text. */
const screenOf = () =>
  inPage(() => {
    const buffer = document.querySelector('.shell-pane .stage .host')?.minimapTerminal?.buffer.active
    if (!buffer) return ''
    const rows = []
    for (let row = Math.max(0, buffer.length - 60); row < buffer.length; row += 1) {
      rows.push(buffer.getLine(row)?.translateToString(true) ?? '')
    }
    return rows.join('\n')
  })

/** Öffnet eine Shell und startet darin ein Programm, das bis ^C läuft. */
async function shellWithProgram() {
  await find('.new-actions button.new-terminal').click()
  await waitUntil(async () => (await screenOf()).includes('fake$'), { timeoutMsg: 'Die Shell meldet sich nicht.' })
  await keys('warten', 'Enter')
  await waitUntil(async () => (await screenOf()).includes('WARTEN'), { timeoutMsg: 'Das Programm startet nicht.' })
}

/** Hält das Programm an; danach fragt nichts mehr. */
async function stopProgram() {
  const [kept] = await inPage(() => window.minimap.shell.kept())
  await inPage((shellId) => window.minimap.shell.write({ shellId, data: '\x03' }), kept?.shellId ?? '')
  await waitUntil(async () => (await screenOf()).includes('WARTEN ENDE'), { timeoutMsg: '^C kommt nicht an.' })
}

const question = () => find('dialog.quit-question')

nordlicht(({ openProject }) => {
  test.describe('Rückfragen mit laufenden Programmen in Terminals', () => {
    const otherName = 'Westlicht'
    const other = join(e2eRoot, otherName)

    test.beforeAll(() => mkdir(other, { recursive: true }))

    test('Beenden nennt die Terminals im Titel, Fokus auf „Abbrechen“; „Abbrechen“ lässt alles offen', async () => {
      await openProject()
      await shellWithProgram()
      await host.quit()
      await expect(question()).toBeVisible()
      await expect(question().locator('h1')).toHaveText('Minimap beenden? 1 Terminal wird geschlossen.', innerText)
      await expect(question().locator('.detail')).not.toBeAttached()
      await expect(question().locator('button.stop')).not.toBeAttached()
      await expect(question().locator('button.keep')).toHaveText('Beenden', innerText)
      await expect(question().locator('button.cancel')).toBeFocused()
      await question().locator('button.cancel').click()
      await expect(question()).not.toBeAttached()
      await expectWindows(projectName)
      expect(await screenOf()).not.toContain('WARTEN ENDE')
      await stopProgram()
    })

    test('Schließen des Fensters fragt; „Abbrechen“ lässt Fenster und Shell', async () => {
      await openProject()
      await shellWithProgram()
      await host.window.close(projectName)
      await expect(question()).toBeVisible()
      await expect(question().locator('h1')).toHaveText('Fenster schließen? 1 Terminal wird geschlossen.', innerText)
      await expect(question().locator('button.keep')).toHaveText('Schließen', innerText)
      await question().locator('button.cancel').click()
      await expect(question()).not.toBeAttached()
      await expectWindows(projectName)
      expect(await screenOf()).not.toContain('WARTEN ENDE')
      await stopProgram()
    })

    test('ein Wechsel der Umgebung, der das Fenster schließt, fragt; „Abbrechen“ lässt das alte Fenster offen', async () => {
      const first = await openProject()
      await shellWithProgram()
      await withDialogs(async ({ choose, message }) => {
        await pick(choose, other)
        await switchFolder().click()
        // Das neue Fenster ist da; das alte fragt, bevor es schließt.
        await expectWindows(otherName, projectName)
        await expect(question()).toBeVisible()
        await expect(question().locator('h1')).toHaveText('Fenster schließen? 1 Terminal wird geschlossen.', innerText)
        await question().locator('button.cancel').click()
        await pause(500)
        await expectWindows(otherName, projectName)
        expect(page()).toBe(first)
        expect(await message.calls()).toEqual([])
      })
      expect(await screenOf()).not.toContain('WARTEN ENDE')
      await stopProgram()
      await host.window.close(otherName)
      await expectWindows(projectName)
    })

    test('ohne laufendes Programm fragen Wechsel und Beenden nicht nach Terminals', async () => {
      await openProject()
      await shellWithProgram()
      await stopProgram()
      await withDialogs(async ({ choose }) => {
        await pick(choose, other)
        await switchFolder().click()
        await expectWindows(otherName)
      })
      await expect(question()).not.toBeAttached()
    })

    test('Neuladen fragt nicht nach Terminals; das Programm läuft weiter', async () => {
      await openProject()
      await shellWithProgram()
      await page().reload()
      await expect(find(environmentReady)).toBeVisible()
      await pause(500)
      await expect(question()).not.toBeAttached()
      await find('.raster > article.shell .open-session').click()
      await waitUntil(async () => (await screenOf()).includes('WARTEN'), { timeoutMsg: 'Der Puffer fehlt.' })
      await stopProgram()
    })
  })
})
