// Job 07 „Backlog steuern“, Use Case 9 (job.md). Der Autopilot (always-on-agents/03, 04, 08) holt #02 aus
// „Bereit“ ohne Klick am Ticket: Worktree `alpha-02`, `claude --bg` mit der Vorlage des Einstiegs `auto-ticket`,
// `stage` und `sessions:` in der Kopie im Worktree. git antwortet aus `git-antworten.json`, das Ersatzteil von
// claude startet einen Auftrag mit „Autopilot-Ersatz“ sofort (tests/fakes/platform.ts). Die Regeln prüfen
// tests/unit/main/autopilot/, tests/unit/shared/autopilot/ und tests/unit/renderer/src/autopilot/.
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { byRole, expect, page, test } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import {
  autopilotOn,
  autopilotRuns,
  autopilotSavedOn,
  autopilotSession,
  autopilotWorktree,
  readTicket,
  ticketTwo,
  useAutopilot,
  useStartState
} from './ausgangslage.mjs'

const copy = () => readFile(join(autopilotWorktree, '.scratch', 'alpha', 'issues', '02-zwei.md'), 'utf8')
const dialog = () => byRole('dialog', 'Autopilot')
/** Die Kachel der Session am Ticket: der Artikel mit ihrem Knopf „Session öffnen: #02 Zwei“. */
const tile = () =>
  byRole('main', 'Hauptbereich')
    .getByRole('article')
    .filter({ has: page().getByRole('button', { name: 'Session öffnen: #02 Zwei', exact: true }) })

/** Ob die Kopie im Worktree Spalte und Session trägt; `stage` und `sessions:` kommen erst, wenn die Session lief. */
async function expectCopyStarted() {
  await expect
    .poll(async () => {
      const text = await copy().catch(() => '')
      return { stage: /^stage: build$/m.test(text), session: text.includes(autopilotSession) }
    })
    .toEqual({ stage: true, session: true })
}

nordlicht(({ openProject, restartAndOpenProject, startPage }) => {
  test.describe('Backlog steuern › Tickets ohne Klick starten lassen', () => {
    useStartState()
    useAutopilot(startPage)

    test('Eingeschaltet holt der Autopilot „Zwei“ aus „Bereit“ in einen eigenen Worktree', async () => {
      await test.step('Umgebung Nordlicht öffnen', async () => {
        await openProject()
        await expect(byRole('button', 'Autopilot aus')).toBeVisible()
      })

      await test.step('„Autopilot aus“', async () => {
        await byRole('button', 'Autopilot aus').click()
        await expect(dialog()).toBeVisible()
      })

      await test.step('„Einschalten“', async () => {
        // Sofort, ohne „Übernehmen“ (Q39); der Schalter steht in den App-Daten.
        await byRole('button', 'Einschalten', dialog()).click()
        await expect.poll(autopilotSavedOn).toBe(true)
      })

      await test.step('„Zwei“ steht unter „In Arbeit“', async () => {
        await expect(byRole('region', /^In Arbeit/, dialog())).toContainText('Zwei')
      })

      // Erst nach dem Start ausschalten: Der Start schreibt die Kopie, nachdem die Session lief.
      await test.step('Die Kopie im Worktree trägt Spalte und Session, der Hauptordner bleibt', async () => {
        await expectCopyStarted()
        // Der Hauptordner bleibt, wie er war (Q12).
        expect(await readTicket('02-zwei.md')).toBe(ticketTwo)
      })

      await test.step('„Ausschalten“', async () => {
        await byRole('button', 'Ausschalten', dialog()).click()
        await expect.poll(autopilotSavedOn).toBe(false)
      })

      await test.step('„Schließen“', async () => {
        await byRole('button', 'Schließen', dialog()).click()
        await expect(byRole('button', 'Autopilot aus')).toBeVisible()
      })

      await test.step('Die Kachel „#02 Zwei“ nennt den Worktree und „automatisch“', async () => {
        await expect(tile()).toContainText(/Worktree\s*alpha-02/)
        await expect(tile()).toContainText('automatisch')
      })
    })

    // Der Schalter steht schon in den App-Daten, wie nach einem früheren „Einschalten“ (Q10). Ein frischer
    // Hauptprozess wie nach einem Neustart: Der Wächter des ersten Falls hielte sonst seinen Stand (testarchitektur/24).
    test('Ist der Autopilot an, holt schon das Öffnen der Umgebung das Ticket, und der Verlauf hält den Lauf fest', async () => {
      await test.step('Autopilot für Nordlicht an, Minimap neu starten und Nordlicht öffnen', async () => {
        await autopilotOn()
        await restartAndOpenProject()
        await expect(tile()).toContainText(/Worktree\s*alpha-02/)
      })

      await test.step('Die Kopie im Worktree trägt Spalte und Session', async () => {
        await expectCopyStarted()
      })

      await test.step('Der Hauptordner bleibt', async () => {
        expect(await readTicket('02-zwei.md')).toBe(ticketTwo)
      })

      await test.step('Der Verlauf hält den Lauf als „läuft“ fest', async () => {
        // always-on-agents/07: `autopilot-runs.json` in den App-Daten.
        await expect.poll(autopilotRuns).toEqual([
          expect.objectContaining({
            ticket: '.scratch/alpha/issues/02-zwei.md',
            sessionId: autopilotSession,
            result: 'running'
          })
        ])
      })
    })
  })
})
