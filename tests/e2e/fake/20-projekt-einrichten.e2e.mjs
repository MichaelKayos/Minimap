import { access, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { expect, find, inPage, innerText, keys, test, waitUntil } from '../support/harness.mjs'
import { openFolder, switchToNewWindow, environmentReady, withDialogs, pick } from './support/shared.mjs'
import { nordlicht } from './support/nordlicht.mjs'

nordlicht(({ start, startPage }) => {
  test.describe('Projekt einrichten (setup-onboarding/01)', () => {
    const folder = (name) => join(process.env.MINIMAP_E2E_ROOT, name)
    const setupDialog = () => find('dialog[open].setup-dialog')
    /** Öffnet einen Ordner über „Ordner öffnen“ mit ersetzter Auswahl. */
    const openOther = async (path) => {
      await startPage()
      await withDialogs(async ({ choose }) => {
        await pick(choose, path)
        await openFolder().click()
      })
      return switchToNewWindow([start.window], environmentReady)
    }
    const submit = () => find('button[type="submit"]', setupDialog())
    /** Der Haken „Danach eine Einrichtungs-Session starten“ (setup-onboarding/02). */
    const sessionToggle = () => find('.session-choice input[type="checkbox"]', setupDialog())
    const settingsFile = join(process.env.MINIMAP_E2E_ROOT, 'profile', 'settings.json')
    /** Schaltet in `settings.json` das Öffnen von selbst ein oder aus; die übrigen Einstellungen bleiben. */
    const autoOffer = async (on) => {
      const settings = JSON.parse(await readFile(settingsFile, 'utf8').catch(() => '{}'))
      await writeFile(settingsFile, JSON.stringify({ ...settings, setupAutoOffer: on }))
    }
    test.beforeAll(() => autoOffer(true))
    test.afterAll(() => autoOffer(false))

    test('startet nach dem Einrichten die Einrichtungs-Session (setup-onboarding/02)', async () => {
      const fresh = folder('Nordwind')
      await rm(fresh, { recursive: true, force: true })
      await mkdir(fresh, { recursive: true })
      await openOther(fresh)
      await expect(setupDialog()).toBeVisible()
      await expect(sessionToggle()).toBeChecked()
      await expect(submit(), '„Einrichten“ bleibt gesperrt').toBeEnabled()
      await submit().click()
      // Der Dialog schließt sich, und die Session startet mit der Vorlage „init-session“.
      await expect(setupDialog()).not.toBeAttached()
      await expect(find('.start-terminal')).toBeVisible()
      await access(join(fresh, '.minimap', 'setup.json'))
      await waitUntil(async () =>
        (await inPage(() => document.querySelector('.start-terminal .xterm-rows')?.textContent ?? '')).includes(
          'Vertraust du diesem Ordner?'
        )
      )
      await keys('j')
      await expect(find('.terminal-frame .xterm-screen')).toBeVisible()
      // Die Session hängt am Ticket „Einrichtung prüfen“; die Spalte bleibt.
      const ticket = join(fresh, '.scratch', 'erste-schritte', 'issues', '01-einrichtung-pruefen.md')
      await waitUntil(
        async () => {
          const text = await readFile(ticket, 'utf8')
          return /sessions: \["[^"]+"\]/.test(text) && !text.includes('stage:')
        },
        { timeoutMsg: 'Session fehlt am Ticket „Einrichtung prüfen“' }
      )
      await expect(find('.bar .ticket-link')).toContainText('#01', innerText)
    })
  })
})
