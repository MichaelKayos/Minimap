// Job 16 „Minimap einstellen“, Use Case 4 (job.md): Einstellung „Knopf Schließen“ (ADR 0025, app-rahmen/80).
// Mit „beenden“ beendet das letzte geschlossene Fenster die App wie vor app-rahmen/79, obwohl der Tray steht
// (`MINIMAP_E2E_TRAY=1`, Ersatz wie in `jobs/12-nichts-verlieren/schliessen-verbirgt-das-fenster.e2e.mjs`). Die
// Wahl gilt sofort, ohne Neustart. Die Seite Einstellungen prüft der Komponententest. Portiert aus Fall 73.
import { projectName } from '../../fixtures/fixtures.mjs'
import { host } from '../../support/driver.mjs'
import { expect, inPage, restartApp, test, waitUntil } from '../../support/harness.mjs'
import { openProject } from '../../support/session-tree.mjs'

/** Setzt „Knopf Schließen“ in der laufenden App, wie die Seite Einstellungen es tut. */
const choose = (value) =>
  inPage((closeButton) => window.minimap.settings.set({ key: 'closeButton', value: closeButton }), value)
const stored = () => inPage(async () => (await window.minimap.settings.all()).closeButton)

test.describe('Minimap einstellen › Knopf Schließen', () => {
  test.beforeAll(() => restartApp({ env: { MINIMAP_E2E_TRAY: '1' } }))

  // Die Vorgabe „in den Tray“ zurück, dann ohne Tray weiter wie die Journeys danach.
  test.afterAll(async () => {
    await choose('tray').catch(() => undefined)
    await restartApp()
  })

  // 1. Nordlicht öffnen → der Tray nennt Nordlicht.
  // 2. Fenster schließen → verborgen, dieselbe Zahl Fenster (Vorgabe „in den Tray“).
  // 3. „Zeigen“ im Tray → das Fenster ist wieder sichtbar.
  // 4. „Knopf Schließen“ auf „beenden“ → gespeichert, ohne Neustart.
  // 5. Alle Fenster schließen → die App endet.
  test('mit „in den Tray“ verbirgt Schließen, mit „beenden“ beendet das letzte Fenster die App', async () => {
    let count = 0

    await test.step('Nordlicht öffnen: der Tray nennt Nordlicht', async () => {
      await openProject()
      await expect.poll(() => host.tray.state()).toMatchObject({ folders: [{ name: projectName }] })
      count = await host.window.count()
    })

    await test.step('Fenster schließen: verborgen, die App läuft weiter', async () => {
      await host.window.close(projectName)
      await waitUntil(async () => !(await host.window.visible(projectName)), { timeoutMsg: 'Nicht verborgen.' })
      expect(await host.window.count()).toBe(count)
    })

    await test.step('„Zeigen“ im Tray: das Fenster ist wieder sichtbar', async () => {
      await host.tray.show(projectName)
      await waitUntil(() => host.window.visible(projectName), { timeoutMsg: '„Zeigen“ zeigt das Fenster nicht.' })
      expect(await host.window.visible(projectName)).toBe(true)
    })

    await test.step('„Knopf Schließen“ auf „beenden“: gespeichert, ohne Neustart', async () => {
      await choose('quit')
      await expect.poll(stored).toBe('quit')
    })

    await test.step('Alle Fenster schließen: die App endet', async () => {
      await host.window.closeAllExcept('')
      // Wartet, bis der Hauptprozess beendet ist (sonst scheitert es mit seiner Meldung); dann startet das Gerüst
      // die App wieder.
      await restartApp({ afterCrash: true })
      expect(await stored()).toBe('quit')
    })
  })
})
