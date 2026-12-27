// Job 14 „Abläufe für Agenten entwerfen“, Use Case 6 (job.md, workflows/87 und 90). Echt sind das Menü am Feature, IPC, die
// `spec.md` auf der Platte samt Wächter, der Lauf auf eine Änderung am Ticket und die Durchsicht der Fastlane, die den
// Stapel in das Fenster schickt. Wer ruht und wer startet, prüfen tests/unit/main/workflows/fastlane/ und halts/.
import { byRole, expect, find, test } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { sidebarTab } from '../../support/shared.mjs'
import {
  inspector,
  monitor,
  openWorkflows,
  readSpec,
  runsOf,
  useActivations,
  useStartState,
  useTicketReview,
  writeTicket
} from './ausgangslage.mjs'

const workflowId = 'E2E_Ticket_Review'
const publishDialog = () => byRole('dialog', 'Veröffentlichen')
const automation = () => byRole('dialog', /^Automatik · E2E Ticket-Review/)
const backlog = () => byRole('region', 'Feature Backlog', find('main'))
const stackRow = () => byRole('list', 'Stapel').getByRole('listitem').filter({ hasText: 'Wegenetz' })
const stackSwitch = () => byRole('switch', 'Fastlane Wegenetz', stackRow())
/** Der Wächter der Dateien und die Durchsicht der Fastlane melden sich erst nach Sekunden. */
const look = { timeout: 30_000 }

nordlicht(({ openProject }) => {
  test.describe('Abläufe für Agenten entwerfen › Feature Vorrang geben', () => {
    useStartState()
    useActivations()
    const placeTicketReview = useTicketReview()

    // 1. Feature „Wegenetz“ und „E2E Ticket-Review“ von außen, Nordlicht öffnen, Workflows, veröffentlichen.
    // 2. „Automatik“, Recht „Mensch · …“ ankreuzen, „Lokal aktivieren“ → „Automatik · Aktiv“.
    // 3. Das Ticket von außen auf „ready-for-agent“ setzen → ein Lauf im Journal.
    // 4. Feature Backlog, „Aktionen für Wegenetz“, „Als Fastlane markieren“ → „Fastlane“ in der Zeile.
    // 5. Die `spec.md` → `fastlane: true`, ihr Text bleibt.
    // 6. Workflows, Reiter „Autopiloten“ → im Stapel „Wegenetz“, „braucht dich“, Schalter „Fastlane“ an.
    // 7. Schalter aus → die Zeile ist weg, die `spec.md` ohne `fastlane`.
    // 8. Den wartenden Lauf aus „Läufe“ bestätigen → „Abgeschlossen“.
    test('Ein Feature mit Fastlane steht mit seinem Lauf im Stapel, und seine spec.md trägt die Markierung', async () => {
      test.setTimeout(120_000)

      await test.step('Nordlicht mit Feature und Ablauf öffnen, den Ablauf veröffentlichen', async () => {
        await placeTicketReview()
        await openProject()
        await openWorkflows()
        await byRole('button', /^E2E Ticket-Review Entwurf/).click()
        await byRole('button', 'Veröffentlichen').click()
        await byRole('button', 'Veröffentlichen', publishDialog()).click()
        await expect(publishDialog()).not.toBeAttached()
      })

      await test.step('Den Auslöser lokal aktivieren', async () => {
        await byRole('button', 'Automatik · Nicht aktiviert').click()
        await byRole('checkbox', /^Mensch · /, automation()).check()
        await byRole('button', 'Lokal aktivieren', automation()).click()
        await expect(byRole('button', 'Automatik · Aktiv')).toBeVisible()
      })

      await test.step('Das Ticket von außen auf „ready-for-agent“ setzen → ein Lauf beginnt', async () => {
        await writeTicket('ready-for-agent')
        await expect.poll(async () => (await runsOf(workflowId)).length, look).toBe(1)
      })

      await test.step('Im Feature Backlog „Wegenetz“ als Fastlane markieren', async () => {
        await sidebarTab('features').click()
        await byRole('button', 'Aktionen für Wegenetz', backlog()).click()
        await byRole('menuitem', 'Als Fastlane markieren').click()
        await expect(find('button*=Wegenetz', backlog())).toContainText('Fastlane')
      })

      await test.step('Die spec.md trägt fastlane: true und sonst denselben Text', async () => {
        await expect.poll(readSpec).toMatch(/^fastlane: true$/m)
        expect(await readSpec()).toContain('description: "Wege."')
      })

      await test.step('Unter „Autopiloten“ steht das Feature mit seinem Lauf im Stapel', async () => {
        await openWorkflows()
        await byRole('button', 'Autopiloten', find('main')).click()
        await expect(stackRow()).toContainText('braucht dich', look)
        await expect(stackSwitch()).toHaveAttribute('aria-checked', 'true')
      })

      await test.step('Fastlane im Stapel ausschalten → Zeile und Markierung sind weg', async () => {
        await stackSwitch().click()
        await expect(stackRow()).not.toBeAttached(look)
        expect(await readSpec()).not.toContain('fastlane')
      })

      await test.step('Den wartenden Lauf bestätigen', async () => {
        await byRole('button', 'Definitionen', find('main')).click()
        // Ohne Namen: Die Zusammenfassung der Liste „Läufe · <Zahl>“ hat keine Rolle mit Namen.
        await find('main')
          .getByText(/^Läufe · \d+$/)
          .click()
        await byRole('button', /^E2E Ticket-Review · /).click()
        await byRole('combobox', 'Entscheidung', inspector()).selectOption({ label: 'Bestätigen' })
        await byRole('textbox', 'Nachweis oder Begründung', inspector()).fill('Ticket geprüft')
        await byRole('button', 'Entscheidung abgeben', inspector()).click()
        await expect(monitor().getByRole('status').first()).toHaveText('Abgeschlossen')
      })
    })
  })
})
