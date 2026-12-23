// Job 14 „Abläufe für Agenten entwerfen“, Use Case 3 (job.md, architecture/133). Echt sind der Wächter des Checkouts
// (er fragt `git status` und meldet `git.head-moved`), die Auslöser im Hauptprozess mit Stempel und Cursor, das
// Laufjournal, der Erweiterungs-Host mit dem Haupt-Teil der Probe aus den Nutzerdaten
// (fixtures/erweiterungen/workflow-probe) und der Neustart der App. git selbst antwortet aus Aufzeichnungen: Ein
// Commit ist ein neuer Stand der Antworten und des Refs (`commit` in ausgangslage.mjs). Abbildung der Kurzform `git`
// auf Ereignisse, Duplikate und Kreise prüfen tests/unit/main/workflows/triggers/ und
// tests/unit/shared/workflows/trigger-events.test.ts, die Ereignisse `git.*` tests/unit/main/ipc/plugins/git/.
import { byRole, expect, page, pause, restartApp, test } from '../../support/harness.mjs'
import { sidebarTab } from '../../support/shared.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import {
  activationOf,
  commits,
  commit,
  inspector,
  monitor,
  openWorkflows,
  probeHeard,
  runsOf,
  useCommitTrigger,
  useStartState
} from './ausgangslage.mjs'

const workflowId = 'E2E_Git_Review'
const publishDialog = () => byRole('dialog', 'Veröffentlichen')
const automation = () => byRole('dialog', /^Automatik · E2E Git-Review/)
/** Das Statuswort des Laufs, die erste Statuszeile im Laufmonitor (sie trägt keinen eigenen Namen). */
const runStatus = () => monitor().getByRole('status').first()
/** Ein Lauf von „E2E Git-Review“ in der Liste „Läufe“ der Bibliothek, nach seinem Zustand. */
const historyRow = (state) => byRole('button', /^E2E Git-Review · /).filter({ hasText: state })
/** Die zugeklappte Liste „Läufe · <Zahl>“ der Bibliothek; ihre Zusammenfassung hat keine Rolle mit Namen. */
const history = () => page().getByText(/^Läufe · \d+$/)
/** Der Wächter fragt git erst nach Sekunden wieder, wenn sich lange nichts änderte (bis 8 s, `checkout-watch.ts`). */
const gitLook = { timeout: 30_000 }

/** Was die Probe zu `name` hörte, je Ereignis einmal (ein Ereignis hat eine `id`). */
async function heard(name) {
  const all = (await probeHeard()).filter((entry) => entry.name === name)
  return [...new Map(all.map((entry) => [entry.id, entry.payload])).values()]
}

/** Die Läufe von „E2E Git-Review“ im Journal. */
const runs = () => runsOf(workflowId)

/** Die Entscheidung des Menschen im Laufmonitor: bestätigen mit Nachweis. */
async function confirmRun() {
  await byRole('combobox', 'Entscheidung', inspector()).selectOption({ label: 'Bestätigen' })
  await byRole('textbox', 'Nachweis oder Begründung', inspector()).fill('Commit geprüft')
  await byRole('button', 'Entscheidung abgeben', inspector()).click()
  await expect(runStatus()).toHaveText('Abgeschlossen')
}

/** In der Bibliothek „Läufe“ aufklappen und den wartenden Lauf öffnen. */
async function openWaitingRun() {
  await history().click()
  await historyRow('Wartet').click()
  await expect(runStatus()).toHaveText('Wartet')
}

nordlicht(({ openProject }) => {
  test.describe('Abläufe für Agenten entwerfen › Ablauf startet auf einen Commit', () => {
    useStartState()
    const { placeCommitReview } = useCommitTrigger()

    // 1. Nordlicht als Repo, „E2E Git-Review“ und die Probe von außen, Nordlicht öffnen, Workflows → Karte „E2E Git-Review“ als Entwurf, die Probe ist bereit.
    // 2. Entwurf öffnen, „Veröffentlichen“ bestätigen → „Automatik · Nicht aktiviert“.
    // 3. Commit von außen → die Probe hört `git.head-moved` zum Commit; im Journal kein Lauf, die Probe hört keinen Beginn.
    // 4. „Automatik“, Recht „Mensch · …“ ankreuzen, „Lokal aktivieren“ → „Automatik · Aktiv“.
    // 5. Commit von außen → genau ein Lauf im Journal; die Probe hört `workflow.run-started` für ihn.
    // 6. „Zurück zu Workflows“, „Läufe“, den wartenden Lauf öffnen → „Wartet“.
    // 7. „Bestätigen“, Nachweis, „Entscheidung abgeben“ → „Abgeschlossen“; die Probe hört `workflow.run-ended` mit `completed`.
    // 8. Minimap beenden, Commit bei geschlossener App, Minimap starten, Nordlicht öffnen → genau ein neuer Lauf.
    // 9. → Nachlesen und Vergleich starten für den Commit keinen zweiten.
    // 10. Workflows, den wartenden Lauf öffnen und bestätigen → im Journal zwei abgeschlossene Läufe, je Commit einer.
    test('Ein Commit startet den lokal aktivierten Ablauf genau einmal, auch bei geschlossener App, und die Probe hört Beginn und Ende', async () => {
      test.setTimeout(120_000)

      await test.step('Nordlicht als Repo mit Ablauf und Probe öffnen, Workflows im Ribbon', async () => {
        await placeCommitReview()
        await openProject()
        await openWorkflows()
        await expect(byRole('button', /^E2E Git-Review Entwurf/)).toBeVisible()
        await expect.poll(async () => (await probeHeard()).some(({ name }) => name === 'bereit'), gitLook).toBe(true)
      })

      await test.step('Den Entwurf öffnen und veröffentlichen', async () => {
        await byRole('button', /^E2E Git-Review Entwurf/).click()
        await byRole('button', 'Veröffentlichen').click()
        await byRole('button', 'Veröffentlichen', publishDialog()).click()
        await expect(publishDialog()).not.toBeAttached()
        await expect(byRole('button', 'Automatik · Nicht aktiviert')).toBeVisible()
      })

      await test.step('Ohne lokale Aktivierung: Ein Commit startet keinen Lauf', async () => {
        await commit(commits[1])
        await expect
          .poll(async () => (await heard('git.head-moved')).map(({ to }) => to), gitLook)
          .toContain(commits[1])
        expect(await runs()).toEqual([])
        expect(await heard('workflow.run-started')).toEqual([])
      })

      await test.step('Den Auslöser lokal aktivieren', async () => {
        await byRole('button', 'Automatik · Nicht aktiviert').click()
        await byRole('checkbox', /^Mensch · /, automation()).check()
        await byRole('button', 'Lokal aktivieren', automation()).click()
        await expect(automation()).not.toBeAttached()
        await expect(byRole('button', 'Automatik · Aktiv')).toBeVisible()
      })

      /** @type {string | undefined} */
      let first
      await test.step('Ein Commit startet genau einen Lauf, die Probe hört seinen Beginn', async () => {
        await commit(commits[2])
        await expect.poll(async () => (await runs()).length, gitLook).toBe(1)
        first = (await runs())[0]?.runId
        await expect.poll(async () => (await heard('workflow.run-started')).map(({ run }) => run)).toEqual([first])
      })

      await test.step('Den wartenden Lauf aus „Läufe“ öffnen', async () => {
        await byRole('button', 'Zurück zu Workflows').click()
        await openWaitingRun()
      })

      await test.step('Den Lauf bestätigen, die Probe hört sein Ende', async () => {
        await confirmRun()
        await expect
          .poll(async () =>
            (await heard('workflow.run-ended')).filter(({ run }) => run === first).map(({ outcome }) => outcome)
          )
          .toEqual(['completed'])
      })

      await test.step('Commit bei geschlossener App, danach Nordlicht öffnen', async () => {
        // Die Seitenleiste merkt sich den Bereich; auf „Dateien“ zeigt der Klick auf Workflows danach die Seite.
        await sidebarTab('explorer').click()
        await restartApp({ whileClosed: () => commit(commits[3]) })
        await openProject()
        await expect.poll(async () => (await runs()).length, gitLook).toBe(2)
      })

      await test.step('Nachlesen und Vergleich starten für diesen Commit keinen zweiten Lauf', async () => {
        await expect.poll(async () => (await activationOf(workflowId))?.stamp).toBe(commits[3])
        // Kein Zustand zeigt, dass nichts mehr kommt: Der Vergleich beim Öffnen ist durch (Stempel), ein zweiter Start
        // käme aus dem Nachlesen oder dem ersten Blick des Wächters. Gewartet wird über den längsten Abstand der Blicke.
        await pause(9_000)
        expect(await runs()).toHaveLength(2)
        expect((await activationOf(workflowId))?.status).toBe('active')
      })

      await test.step('Den zweiten Lauf bestätigen: zwei abgeschlossene Läufe, je Commit einer', async () => {
        await openWorkflows()
        await openWaitingRun()
        await confirmRun()
        expect((await runs()).map(({ status }) => status)).toEqual(['completed', 'completed'])
      })
    })
  })
})
