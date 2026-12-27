// Job 03 „Mit einer Session arbeiten“, Use Case 5 (job.md). Das nachgebaute `claude attach`
// (tests/e2e/fixtures/terminal-fixture.cjs) gibt mit `scheitert…` vor dem ersten Bild mit einem Grund auf
// und endet mit `kaputt…` mit Code 1, sobald seine Mitschrift fehlt. Jeder Start legt die Mitschrift neu an:
// Daran zeigt sich, dass die App neu angehängt hat. Dass jede Kachel nach einem Absturz des PTY-Helfers unter
// Windows von selbst wieder anhängt, prüfen Unit-Tests im Job „Plattform“ (testing/64).
import { byRole, expect, find, test } from '../../support/harness.mjs'
import { readmeShot } from '../../support/shared.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import {
  attachRunning,
  useStartState,
  forgetReceived,
  openTile,
  sessionTitle,
  startSteps,
  terminalInput,
  terminalText,
  tileOf
} from './ausgangslage.mjs'

const reason = 'Fehler: keine Verbindung, später erneut versuchen…'

nordlicht(({ openProject }) => {
  test.describe('Mit einer Session arbeiten › Wenn das Anhängen scheitert', () => {
    const { runInBackground, attachStarted } = useStartState()

    test('Kachel und Vollbild nennen den Grund; „Erneut versuchen“ hängt neu an', async () => {
      const attachId = 'scheitert03'

      await test.step('Umgebung Nordlicht öffnen', async () => {
        await runInBackground(attachId)
        await openProject()
        await expect(find('[role="alert"]', tileOf(sessionTitle))).toContainText('Verbinden gescheitert')
        await readmeShot('kachel-gescheitert')
      })

      await test.step('„Erneut versuchen“ auf der Kachel', async () => {
        await forgetReceived(attachId)
        await byRole('button', 'Erneut versuchen', tileOf(sessionTitle)).click()
        await expect.poll(() => attachRunning(attachId)).toBe(true)
      })

      await test.step('Das Raster bleibt, die Kachel meldet wieder den Fehler', async () => {
        await expect(find('[role="alert"]', tileOf(sessionTitle))).toContainText('Verbinden gescheitert')
      })

      await test.step('Kachel öffnen', async () => {
        await openTile(sessionTitle).click()
        await expect(startSteps()).toContainText(reason)
      })

      await test.step('Der Grund aus attach steht am Schritt, ohne „Attaching…“', async () => {
        await expect(startSteps()).toContainText('(Code 2)')
        await expect(startSteps()).not.toContainText('Attaching')
        await readmeShot('anhaengen-gescheitert')
      })

      await test.step('„Erneut versuchen“ am Schritt', async () => {
        await forgetReceived(attachId)
        await byRole('button', 'Erneut versuchen', startSteps()).click()
        await expect.poll(() => attachRunning(attachId)).toBe(true)
      })

      await test.step('Wieder der Grund und „Erneut versuchen“', async () => {
        await expect(byRole('button', 'Erneut versuchen', startSteps())).toBeVisible()
        await expect(startSteps()).toContainText(reason)
      })
    })

    test('„Neu verbinden“ hängt wieder an, nachdem attach mit Code 1 endete', async () => {
      const attachId = 'kaputt03'
      const ended = () => find('[role="alert"]*=Code 1')

      await test.step('Umgebung Nordlicht öffnen, Kachel der Session öffnen', async () => {
        await runInBackground(attachId)
        await openProject()
        await attachStarted(attachId)
        await openTile(sessionTitle).click()
        await expect.poll(() => terminalText()).toContain('Gleich Schluss.')
        // Erst wenn das Bild steht, endet attach nach dem ersten Bild und nicht am Schritt.
        await expect(startSteps()).not.toBeAttached()
      })

      await test.step('attach endet mit Code 1', async () => {
        await forgetReceived(attachId)
        await expect(ended()).toBeVisible()
        await readmeShot('vollbild-beendet')
      })

      await test.step('„Neu verbinden“', async () => {
        await byRole('button', 'Neu verbinden').click()
        await expect.poll(() => attachRunning(attachId)).toBe(true)
      })

      await test.step('Das Terminal läuft wieder, ohne Meldung', async () => {
        await expect(ended()).not.toBeAttached()
        await expect(terminalInput()).toBeAttached()
      })
    })
  })
})
