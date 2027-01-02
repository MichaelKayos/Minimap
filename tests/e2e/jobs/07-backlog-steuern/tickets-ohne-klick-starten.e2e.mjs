// Job 07 „Backlog steuern“, Use Case 9 (job.md). Der Autopilot (always-on-agents/03, 04, 08) holt #02 aus
// „Bereit“ ohne Klick am Ticket: Worktree `alpha-02`, `claude --bg` mit der Vorlage des Einstiegs `auto-ticket`,
// `stage` und `sessions:` in der Kopie im Worktree. git antwortet aus `git-antworten.json`, das Ersatzteil von
// claude startet einen Auftrag mit „Autopilot-Ersatz“ sofort (tests/fakes/platform.ts). Die Regeln prüfen
// tests/unit/main/autopilot/, tests/unit/shared/autopilot/ und tests/unit/renderer/src/autopilot/.
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { byRole, expect, page, test } from '../../support/harness.mjs'
import { allowMainError } from '../../support/logged-errors.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import {
  autopilotOn,
  autopilotRunOverLimit,
  autopilotRuns,
  autopilotSavedOn,
  autopilotSession,
  startedSession,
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
  const session = await startedSession('auto30')
  await expect
    .poll(async () => {
      const text = await copy().catch(() => '')
      return { stage: /^stage: build$/m.test(text), session: text.includes(session) }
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
        // Sofort (Q39); der Schalter steht in den App-Daten.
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

      await test.step('Die Kachel „#02 Zwei“ nennt den Worktree und „Autopilot“', async () => {
        await expect(tile()).toContainText(/Worktree\s*alpha-02/)
        await expect(tile()).toContainText('Autopilot')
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
            sessionId: await startedSession('auto30'),
            result: 'running'
          })
        ])
      })
    })

    // Andere Grenze: `claude stop` durch den Wächter (laufgrenzen/05). Der Lauf ist nachgebaut, die Uhr nicht verstellt.
    test('Ein Lauf über der Zeitgrenze wird gestoppt und wartet unter „Hängengeblieben“ auf „Erneut starten“', async () => {
      // Wie in Job 12: Das Raster hängt sich womöglich noch an die Session an, die der Wächter gerade beendet hat.
      allowMainError({
        operation: 'Session anhängen',
        message: 'Keine kurze ID',
        reason: 'Anhängen an eine eben beendete Session'
      })
      await test.step('Der Lauf für „Zwei“ arbeitet seit drei Stunden, Minimap neu starten und Nordlicht öffnen', async () => {
        const whileClosed = await autopilotRunOverLimit()
        await autopilotOn()
        await restartAndOpenProject({ whileClosed })
        await expect(byRole('button', /^Autopilot ·/)).toBeVisible()
      })

      await test.step('Der Verlauf hält den Lauf als „an Grenze gestoppt“ fest', async () => {
        await expect.poll(autopilotRuns).toEqual([
          expect.objectContaining({
            ticket: '.scratch/alpha/issues/02-zwei.md',
            sessionId: autopilotSession,
            result: 'limit-stopped',
            limit: 'time',
            end: expect.any(Number)
          })
        ])
      })

      await test.step('Die Kopie im Worktree nennt die Grenze, der Hauptordner bleibt', async () => {
        await expect.poll(copy).toContain('**An Grenze gestoppt:** Zeit, 120 Minuten')
        expect(await readTicket('02-zwei.md')).toBe(ticketTwo)
      })

      await test.step('Knopf „Autopilot“: „Zwei“ steht unter „Hängengeblieben“ mit „Erneut starten“', async () => {
        await byRole('button', /^Autopilot ·/).click()
        const stuck = byRole('region', /^Hängengeblieben/, dialog())
        await expect(stuck).toContainText('Zwei')
        await expect(stuck).toContainText('an Grenze gestoppt · Zeit')
        await expect(byRole('button', 'Erneut starten', stuck)).toBeVisible()
      })
    })

    // Das gemerkte Warten in `autopilot.json`, wie nach einem Limit vor dem Neustart (mehrere-konten/10). Die Zeiten
    // prüft tests/unit/main/autopilot/watcher-limit.test.ts mit gestellter Uhr.
    test('Am Limit ohne Zeitpunkt wartet der Autopilot über den Neustart, bis „Fortsetzen“ ihn weiterholen lässt', async () => {
      await test.step('Limit des Kontos gemerkt, Minimap neu starten und Nordlicht öffnen', async () => {
        await autopilotOn({ streak: 0, failures: [], limit: { instance: 'claude', at: Date.now() } })
        await restartAndOpenProject()
        await expect(byRole('button', /^Autopilot · wartet · Limit erreicht$/)).toBeVisible()
      })

      await test.step('Der Dialog nennt den Grund; „Zwei“ ist nicht gestartet', async () => {
        await byRole('button', /^Autopilot · wartet/).click()
        await expect(dialog()).toContainText('wartet · Limit erreicht')
        await expect(byRole('region', /^Als Nächstes/, dialog())).toContainText('Zwei')
        expect(await autopilotRuns()).toEqual([])
      })

      await test.step('„Fortsetzen“: „Zwei“ startet im eigenen Worktree', async () => {
        await byRole('button', 'Fortsetzen', dialog()).click()
        await expect(byRole('region', /^In Arbeit/, dialog())).toContainText('Zwei')
        await expect(dialog()).not.toContainText('Limit erreicht')
        await expectCopyStarted()
      })
    })
  })
})
