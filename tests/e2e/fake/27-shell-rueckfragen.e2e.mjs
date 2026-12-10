// Rückfragen mit Shells (terminal/44, Plan `.scratch/terminal/specs/shell.md`, Entscheidungen 9, 18, 20):
// Beenden der App, Schließen des Fensters und ein Wechsel der Umgebung, der das Fenster schließt,
// nennen Terminals, in denen ein Programm läuft; der Wechsel fragt, bevor die neue Umgebung öffnet
// (entschieden 2026-12-10). Neuladen fragt nicht. `warten` in der Fake-Shell
// (`tests/e2e/fixtures/fake-shell.cjs`) startet dafür einen echten Kindprozess. Texte mit 0, 1 und
// 2 Terminals auf Deutsch und Englisch prüfen die Unit-Tests (`quit-question.test.ts`).
import { join } from 'node:path'
import { mkdir } from 'node:fs/promises'
import { projectName } from '../fixtures/fixtures.mjs'
import {
  clickClosingWindow,
  e2eRoot,
  expect,
  find,
  inPage,
  innerText,
  keys,
  page,
  pause,
  test,
  waitUntil
} from '../support/harness.mjs'
import { host } from '../support/driver.mjs'
import {
  environmentReady,
  expectWindows,
  pick,
  switchFolder,
  switchToNewWindow,
  withDialogs
} from './support/shared.mjs'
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

/** Die zuletzt geöffnete Shell dieses Fensters. */
const newestShell = async () => (await inPage(() => window.minimap.shell.kept())).at(-1)?.shellId ?? ''

/** Hält das Programm an und beendet die Shell mit `exit`: Der nächste Fall beginnt ohne sie. */
async function endShell() {
  const shellId = await newestShell()
  await inPage((id) => window.minimap.shell.write({ shellId: id, data: '\x03' }), shellId)
  await waitUntil(async () => (await screenOf()).includes('WARTEN ENDE'), { timeoutMsg: '^C kommt nicht an.' })
  await inPage((id) => window.minimap.shell.write({ shellId: id, data: 'exit\r' }), shellId)
  await waitUntil(async () => !(await inPage(() => window.minimap.shell.kept())).length, {
    timeoutMsg: 'Die Shell endet nicht.'
  })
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
      // Laufen im Beispielprojekt auch Sessions, steht davor ihre Zahl, und „beenden“ bleibt (Unit-Tests).
      await expect(question().locator('h1')).toContainText('1 Terminal wird geschlossen.', innerText)
      await expect(question().locator('button.cancel')).toBeFocused()
      await question().locator('button.cancel').click()
      await expect(question()).not.toBeAttached()
      await expectWindows(projectName)
      expect(await screenOf()).not.toContain('WARTEN ENDE')
      await endShell()
    })

    test('Schließen des Fensters fragt; „Abbrechen“ lässt Fenster und Shell', async () => {
      await openProject()
      await shellWithProgram()
      await host.window.close(projectName)
      await expect(question()).toBeVisible()
      await expect(question().locator('h1')).toHaveText('Fenster schließen? 1 Terminal wird geschlossen.', innerText)
      await expect(question().locator('button.keep')).toHaveText('Fenster schließen', innerText)
      await question().locator('button.cancel').click()
      await expect(question()).not.toBeAttached()
      await expectWindows(projectName)
      expect(await screenOf()).not.toContain('WARTEN ENDE')
      await endShell()
    })

    test('ein Wechsel der Umgebung, der das Fenster schließt, fragt vor dem Öffnen; „Abbrechen“ öffnet nichts', async () => {
      const first = await openProject()
      await shellWithProgram()
      await withDialogs(async ({ choose, message }) => {
        await pick(choose, other)
        await switchFolder().click()
        // Erst fragen, dann öffnen (Entscheidung 18, entschieden 2026-12-10): Noch gibt es kein zweites Fenster.
        await expect(question()).toBeVisible()
        await expectWindows(projectName)
        await expect(question().locator('h1')).toHaveText('Fenster schließen? 1 Terminal wird geschlossen.', innerText)
        await question().locator('button.cancel').click()
        await pause(500)
        await expectWindows(projectName)
        expect(page()).toBe(first)
        expect(await message.calls()).toEqual([])
      })
      expect(await screenOf()).not.toContain('WARTEN ENDE')
      await endShell()
    })

    test('„Fenster schließen“ beim Wechsel öffnet die Umgebung und schließt das alte Fenster ohne zweite Frage', async () => {
      const first = await openProject()
      await shellWithProgram()
      await withDialogs(async ({ choose, message }) => {
        await pick(choose, other)
        await switchFolder().click()
        await expect(question()).toBeVisible()
        await expectWindows(projectName)
        await clickClosingWindow(question().locator('button.keep'))
        await switchToNewWindow([first], environmentReady)
        await expectWindows(otherName)
        expect(await message.calls()).toEqual([])
      })
    })

    test('ohne laufendes Programm schließt ein Wechsel der Umgebung das Fenster ohne Rückfrage', async () => {
      const first = await openProject()
      await shellWithProgram()
      const shellId = await newestShell()
      await inPage((id) => window.minimap.shell.write({ shellId: id, data: '\x03' }), shellId)
      await waitUntil(async () => (await screenOf()).includes('WARTEN ENDE'), { timeoutMsg: '^C kommt nicht an.' })
      await withDialogs(async ({ choose, message }) => {
        await pick(choose, other)
        await switchFolder().click()
        await switchToNewWindow([first], environmentReady)
        // Hätte das alte Fenster gefragt, stünde es noch.
        await expectWindows(otherName)
        expect(await message.calls()).toEqual([])
      })
    })

    test('Neuladen fragt nicht nach Terminals; das Programm läuft weiter', async () => {
      await openProject()
      await shellWithProgram()
      await page().reload()
      await expect(find(environmentReady)).toBeVisible()
      await pause(500)
      await expect(question()).not.toBeAttached()
      await find('.raster > article.shell:last-of-type .open-session').click()
      await waitUntil(async () => (await screenOf()).includes('WARTEN'), { timeoutMsg: 'Der Puffer fehlt.' })
      await endShell()
    })
  })
})
