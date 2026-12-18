// Job 12 „Nichts verlieren“, Use Case 3 (job.md). `claude stop` und `claude --resume` sind
// nachgebaut (tests/fakes/platform.ts): Stop nimmt die Session aus `agents.json`, `--resume` der
// Session `…0016` legt sie als `weiter16` wieder an; deren `attach` schreibt `eingabe-weiter16`. Neben den
// laufenden Sessions der Vorlage setzt die App ohne Rückfrage fort (ADR 0024).
import { byRole, expect, find, findAll, inPage, test } from '../../support/harness.mjs'
import { confirmStopWhereAsked } from '../../support/system.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { attachRunning, attachStarted, useStartState } from './ausgangslage.mjs'

const title = 'Rückgängig-Probe'
const sessionId = '00000000-0000-4000-8000-000000000016'
const tile = () => findAll('article').filter({ has: byRole('button', `Session öffnen: ${title}`) })
const operations = () => byRole('complementary', 'Session-Vorgänge')
const resume = () => byRole('button', 'Fortsetzen', operations())
/** Wo der Hauptprozess die Session sieht (`nowhere`: kein Terminal, keine Unterhaltung). */
const location = () =>
  inPage(
    async (id) => (await window.minimap.sessions.list()).sessions.find((item) => item.id === id)?.location,
    sessionId
  )

nordlicht(({ openProject }) => {
  test.describe('Nichts verlieren › Eben beendete Session zurückholen', () => {
    const { runInBackground, forget } = useStartState()

    test('„Fortsetzen“ im Hinweis hängt die eben beendete Session wieder an', async () => {
      forget('weiter16')
      await test.step('Umgebung Nordlicht öffnen: die Kachel hat ihr Terminal', async () => {
        await runInBackground({ sessionId, attachId: 'zurueck16', title })
        await openProject()
        await attachStarted('zurueck16')
        await expect(tile()).toBeVisible()
      })

      await test.step('■ auf der Kachel', async () => {
        await byRole('button', 'Session beenden', tile()).click()
        await confirmStopWhereAsked(title)
        await expect(operations()).toContainText('Session beendet')
        // Die Meldung allein belegt nicht, dass der Hauptprozess den bisherigen Ort schon verworfen hat.
        await expect.poll(location).toBe('nowhere')
      })

      await test.step('Maus auf den Hinweis: „Fortsetzen“ wählbar', async () => {
        await resume().hover()
        await expect(resume()).toBeEnabled()
      })

      await test.step('„Fortsetzen“: der Hinweis ist weg', async () => {
        await resume().click()
        await expect(resume()).not.toBeAttached()
      })

      await test.step('Ohne Rückfrage hängt das Terminal der fortgesetzten Session wieder an (PTY)', async () => {
        await expect.poll(() => attachRunning('weiter16'), { timeout: 15_000 }).toBe(true)
        await expect(find('[role="alertdialog"]')).not.toBeAttached()
      })
    })
  })
})
