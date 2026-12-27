// Job 01 „Projekt aufnehmen“, Use Case 3 (job.md). Ob `claude` fehlt, sagt die nachgebaute Plattform
// (tests/fakes/platform.ts: Datei `claude-fehlt` im Testprofil). Eine gelungene Prüfung gilt bis zum
// Ende der App, darum startet die Journey die App ohne `claude` neu. Die Zwischenablage ist echt.
import { byRole, expect, page, restartApp, test } from '../../support/harness.mjs'
import { host } from '../../support/driver.mjs'
import { holdClipboard } from '../../support/clipboard.mjs'
import { assetShot } from '../../support/shared.mjs'
import { installCommand as command } from '../../support/system.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { expectMainError } from '../../support/logged-errors.mjs'
import { useMissingClaude } from './ausgangslage.mjs'

const warning = () => byRole('button', 'Claude Code nicht verfügbar')
const troubleshoot = () => byRole('dialog', 'Claude Code ist nicht bereit')

nordlicht(({ start, startPage }) => {
  test.describe('Projekt aufnehmen › Claude Code nachinstallieren', () => {
    const { withoutClaude, installClaude } = useMissingClaude()

    test('Die Fehlerbehebung kopiert den Befehl zum Installieren, danach verschwindet die Warnung', async () => {
      // Gewollt: Ohne claude scheitert die Abfrage der Sessions, und das steht im Protokoll.
      expectMainError({ operation: 'Status der Sessions abfragen', message: 'ENOENT' })
      await holdClipboard()
      await test.step('Minimap ohne Claude Code starten', async () => {
        await startPage()
        await withoutClaude()
        await restartApp()
        start.window = page()
        // Die Startseite wartet nicht auf die Prüfung.
        await expect(byRole('heading', 'Startseite')).toBeVisible()
      })

      await test.step('Unten rechts steht die Warnung', async () => {
        await expect(warning()).toBeVisible()
      })

      await test.step('Die Startseite zeigt daneben keinen Fehler', async () => {
        // Ohne `claude` fehlen nur Status und Start von Sessions, die Liste der Ordner bleibt.
        await expect(page().getByRole('alert')).toHaveCount(0)
        await expect(page().getByText('Die Session-Übersicht konnte nicht aktualisiert werden.')).toHaveCount(0)
      })

      await test.step('Warnung anklicken', async () => {
        await warning().click()
        await expect(troubleshoot()).toContainText(command)
      })

      await test.step('„Kopieren“', async () => {
        await host.clipboard.write('')
        await byRole('button', 'Kopieren', troubleshoot()).click()
        await expect(byRole('button', 'Kopiert', troubleshoot())).toBeVisible()
        await assetShot('claude-fehlt')
      })

      await test.step('Der Befehl liegt in der Zwischenablage des Systems', async () => {
        await expect.poll(() => host.clipboard.read()).toBe(command)
      })

      await test.step('Claude Code installieren, „Erneut prüfen“', async () => {
        await installClaude()
        await byRole('button', 'Erneut prüfen', troubleshoot()).click()
        await expect(troubleshoot()).toBeHidden()
      })

      await test.step('Die Warnung ist fort', async () => {
        await expect(warning()).toBeHidden()
      })
    })
  })
})
