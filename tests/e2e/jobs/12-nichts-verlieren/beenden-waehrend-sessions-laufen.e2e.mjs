// Job 12 „Nichts verlieren“, Use Case 2 (job.md). Die arbeitende Session läuft im Hintergrund
// (`agents.json`, vom Hauptprozess alle 2 s gelesen); Minimap beenden kommt über `host.quit`.
import { lastReply, projectName, sessionTitles } from '../../fixtures/fixtures.mjs'
import { Key, byRole, expect, innerText, keys, page, test } from '../../support/harness.mjs'
import { host } from '../../support/driver.mjs'
import { expectWindows } from '../../support/shared.mjs'
import { allowMainError } from '../../support/logged-errors.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { useStartState, mainSeesRunning } from './ausgangslage.mjs'

/**
 * Eine arbeitende Session im Hintergrund, eigens für diese Journey: Läge eine Session der Vorlage (`seedFixtures`) im
 * Hintergrund, hängte sich das Fenster beim Abbau unter Linux gelegentlich noch an sie an, während agents.json schon
 * zurückgesetzt war, und der Hauptprozess protokollierte „Keine kurze ID“ (testarchitektur/75).
 */
const workingId = '00000000-0000-4000-8000-000000000034'
const history = () => page().getByLabel('Verlauf', { exact: true })
const ended = () => byRole('button', /^Beendet \(/)
const entry = (title) => byRole('button', new RegExp(`^${title}`), page().getByRole('main'))
const quitQuestion = () => byRole('alertdialog', 'Minimap beenden? 1 Session arbeitet noch.')

nordlicht(({ openProject }) => {
  test.describe('Nichts verlieren › Beenden, während Sessions laufen', () => {
    const { runInBackground } = useStartState()

    test('Esc schließt nur die Rückfrage; App, Leseansicht und Session bleiben', async () => {
      // Auch mit eigener Session hängt sich das Fenster unter Linux gelegentlich beim Abbau noch an die eben beendete
      // Session an (CI-Lauf auf 159876d2f, …0034); die App lehnt das ab und protokolliert es als Fehler (sessions/64).
      allowMainError({
        operation: 'Session anhängen',
        message: 'Keine kurze ID',
        reason: 'Anhängen an eine eben beendete Session'
      })
      await test.step('Umgebung Nordlicht öffnen: eine Session arbeitet im Hintergrund', async () => {
        await runInBackground({ sessionId: workingId, attachId: 'demo0034', status: 'busy', title: 'Abschluss prüfen' })
        await openProject()
        await expect(ended()).toBeEnabled()
      })

      await test.step('„Beendet“, „Startseite entwerfen“ öffnen: die Leseansicht', async () => {
        await ended().click()
        await entry(sessionTitles.finished).click()
        await expect(history()).toContainText(lastReply, innerText)
      })

      await test.step('Minimap beenden: die Rückfrage nennt die arbeitende Session', async () => {
        await mainSeesRunning(workingId)
        await host.quit()
        await expect(quitQuestion()).toBeVisible()
      })

      await test.step('Esc: die Rückfrage ist weg', async () => {
        await keys(Key.Escape)
        await expect(quitQuestion()).not.toBeAttached()
      })

      await test.step('Die Leseansicht steht noch da', async () => {
        await expect(byRole('heading', sessionTitles.finished)).toBeVisible()
      })

      await test.step('Das Fenster ist offen, die App läuft', async () => {
        await expectWindows(projectName)
      })
    })
  })
})
