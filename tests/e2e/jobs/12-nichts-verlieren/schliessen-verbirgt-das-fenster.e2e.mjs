// Job 12 „Nichts verlieren“, Use Case 6 (job.md): Schließen verbirgt das Fenster (ADR 0025, app-rahmen/79).
// Die Journey läuft in einer eigenen App mit dem Ersatz des Trays (`MINIMAP_E2E_TRAY=1`, `exposedAppTray`);
// ohne ihn hat die E2E-App keinen Tray, und Schließen schließt wie vorher (app-rahmen/81). Das Dock unter
// macOS prüft der Unit-Test (`compose-routen.test.ts`). Portiert aus dem früheren Fall 72.
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { projectName } from '../../fixtures/fixtures.mjs'
import { host } from '../../support/driver.mjs'
import { byRole, e2eRoot, expect, inPage, keys, restartApp, test, waitUntil, windows } from '../../support/harness.mjs'
import { openProject } from '../../support/session-tree.mjs'
import { joinedBuffer } from '../../support/terminal-text.mjs'

const settingsFile = join(e2eRoot, 'profile', 'settings.json')
const hint = 'Minimap läuft weiter.'

const newTerminal = () => byRole('button', 'Neues Terminal')
const closeQuestion = () => byRole('alertdialog', /1 Terminal wird geschlossen\./)
/** Der Puffer der Shell im Feld, umbrochene Zeilen wieder als eine. */
const screenOf = () => joinedBuffer('.shell-pane .stage .host')
/** Die Shells, die der Hauptprozess für dieses Fenster hält. */
const kept = () => inPage(() => window.minimap.shell.kept())
/** Schreibt in das Terminal der zuletzt geöffneten Shell, über seine Kennung (terminal/77). */
const writeShell = async (data) =>
  inPage(
    ([terminalId, text]) => window.minimap.terminal.write({ terminalId, data: text }),
    [(await kept()).at(-1)?.terminalId ?? '', data]
  )
const hidden = async () => !(await host.window.visible(projectName))

/** Vergisst den Hinweis beim ersten Verbergen: Die Journey prüft ihn von vorn. */
async function forgetHint() {
  const stored = JSON.parse(await readFile(settingsFile, 'utf8').catch(() => '{}'))
  delete stored.closeHintShown
  await writeFile(settingsFile, JSON.stringify(stored, null, 2))
}

/** Zeigt eines der Fenster den Hinweis? Er kommt im nächsten Fenster mit Fokus, je nach System ein anderes. */
async function hintShown() {
  for (const handle of windows()) {
    const text = await handle.evaluate(() => document.body.innerText).catch(() => '')
    if (text.includes(hint)) return true
  }
  return false
}

/** Schließt den Hinweis in jedem Fenster, mit seinem Knopf. */
async function closeHints() {
  for (const handle of windows()) {
    await handle.evaluate(() =>
      // ohne Namen: Der Knopf des Hinweises heißt wie jeder Knopf zum Schließen eines Hinweises.
      document.querySelectorAll('.window-notice button').forEach((button) => /** @type {*} */ (button).click())
    )
  }
}

test.describe('Nichts verlieren › Fenster schließen, während eine Shell läuft', () => {
  test.beforeAll(async () => {
    await forgetHint()
    await restartApp({ env: { MINIMAP_E2E_TRAY: '1' } })
  })

  test.afterEach(async () => {
    // Die Shell endet: Ein laufendes Programm ließe sonst den Neustart danach fragen.
    await writeShell('\x03').catch(() => undefined)
    await writeShell('exit\r').catch(() => undefined)
    await waitUntil(async () => !(await kept()).length, { timeout: 5_000 }).catch(() => undefined)
  })

  // Die Journeys danach laufen ohne Tray: Schließen schließt dort wie vorher.
  test.afterAll(() => restartApp())

  // 1. Nordlicht öffnen, „Neues Terminal“ → Eingabezeile `fake$`.
  // 2. `warten` tippen → das Programm läuft (`WARTEN`).
  // 3. Fenster schließen → verborgen, ohne Rückfrage, dasselbe Fenster, der Tray nennt Nordlicht.
  // 4. „Zeigen“ im Tray → das Fenster mit derselben Seite, das Programm läuft noch.
  // 5. → einmal der Hinweis „Minimap läuft weiter.“, gemerkt in den Einstellungen.
  // 6. ^C, dann wieder `warten` → die Shell nimmt Eingaben an.
  // 7. Hinweis schließen, Fenster schließen, Linksklick auf den Tray → das Fenster, ohne Hinweis.
  // 8. Fenster schließen, „Beenden“ im Tray → die Rückfrage von heute: „1 Terminal wird geschlossen.“
  // 9. „Abbrechen“ → die Rückfrage ist weg, alle Fenster bleiben.
  test('die Shell läuft im verborgenen Fenster weiter; „Beenden“ im Tray fragt wie heute', async () => {
    let count = 0
    const message = await host.mockDialog('message')
    try {
      await message.resolveWith(0)

      await test.step('Nordlicht öffnen, „Neues Terminal“: die Eingabezeile', async () => {
        await openProject()
        await newTerminal().click()
        await waitUntil(async () => (await screenOf()).includes('fake$'), {
          timeoutMsg: 'Die Shell meldet sich nicht.'
        })
        await expect.poll(() => host.tray.state()).toMatchObject({ folders: [{ name: projectName }] })
      })

      await test.step('`warten` tippen: das Programm läuft', async () => {
        await keys('warten', 'Enter')
        await waitUntil(async () => (await screenOf()).includes('WARTEN'), {
          timeoutMsg: 'Das Programm startet nicht.'
        })
        // Merkmal an der Seite: Ein neues Fenster oder ein Neuladen verlöre es.
        await inPage(() => (document.body.dataset['beforeHide'] = 'ja'))
        count = await host.window.count()
        expect(count).toBeGreaterThan(0)
      })

      await test.step('Fenster schließen: verborgen, ohne Rückfrage, weiter im Tray', async () => {
        await host.window.close(projectName)
        await waitUntil(hidden, { timeoutMsg: 'Das Fenster bleibt sichtbar.' })
        expect(await host.window.count()).toBe(count)
        await expect(closeQuestion()).not.toBeAttached()
        expect(await message.calls()).toEqual([])
        await expect.poll(() => host.tray.state()).toMatchObject({ folders: [{ name: projectName }] })
      })

      await test.step('„Zeigen“ im Tray: dieselbe Seite, das Programm läuft noch', async () => {
        await host.tray.show(projectName)
        await waitUntil(() => host.window.visible(projectName), { timeoutMsg: '„Zeigen“ zeigt das Fenster nicht.' })
        expect(await inPage(() => document.body.dataset['beforeHide'])).toBe('ja')
        expect(await screenOf()).toContain('WARTEN')
        expect(await screenOf()).not.toContain('WARTEN ENDE')
      })

      await test.step('Einmal der Hinweis, gemerkt in den Einstellungen', async () => {
        await waitUntil(hintShown, { timeoutMsg: 'Der Hinweis beim ersten Verbergen fehlt.' })
        await waitUntil(async () => JSON.parse(await readFile(settingsFile, 'utf8')).closeHintShown === true, {
          timeoutMsg: 'Der Hinweis ist nicht gemerkt.'
        })
        expect(await hintShown()).toBe(true)
      })

      await test.step('^C und wieder `warten`: die Shell nimmt Eingaben an', async () => {
        await writeShell('\x03')
        await waitUntil(async () => (await screenOf()).includes('WARTEN ENDE'), { timeoutMsg: '^C kommt nicht an.' })
        await writeShell('warten\r')
        await waitUntil(async () => (await screenOf()).match(/WARTEN/g)?.length === 3, {
          timeoutMsg: 'Die Shell nimmt keine Eingabe mehr an.'
        })
        expect(await screenOf()).toContain('WARTEN ENDE')
      })

      await test.step('Hinweis schließen, verbergen, Linksklick auf den Tray: kein zweiter Hinweis', async () => {
        await closeHints()
        expect(await hintShown()).toBe(false)
        await host.window.close(projectName)
        await waitUntil(hidden, { timeoutMsg: 'Nicht verborgen.' })
        await host.tray.showLast()
        await waitUntil(() => host.window.visible(projectName), {
          timeoutMsg: 'Der Linksklick zeigt das Fenster nicht.'
        })
        // Kein Zustand zeigt, dass ein Hinweis ausbleibt: eine halbe Sekunde, in der er sonst käme.
        await new Promise((done) => setTimeout(done, 500))
        expect(await hintShown()).toBe(false)
      })

      await test.step('Verbergen, „Beenden“ im Tray: die Rückfrage nach der Shell', async () => {
        await host.window.close(projectName)
        await waitUntil(hidden, { timeoutMsg: 'Nicht verborgen.' })
        await host.tray.quit()
        await waitUntil(() => host.window.visible(projectName), {
          timeoutMsg: 'Die Rückfrage zeigt das Fenster nicht.'
        })
        await expect(closeQuestion()).toBeVisible()
      })

      await test.step('„Abbrechen“: die Rückfrage ist weg, die Fenster bleiben', async () => {
        await byRole('button', 'Abbrechen Esc', closeQuestion()).click()
        await expect(closeQuestion()).not.toBeAttached()
        expect(await host.window.count()).toBe(count)
      })
    } finally {
      await message.restore()
    }
  })
})
