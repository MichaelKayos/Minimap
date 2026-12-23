// Job 17, Use Case 13. Die Abmeldung kommt aus dem Hauptprozess, die aktive Sicht aus dem Fenster.
import { byRole, expect, test } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { sidebarTab } from '../../support/shared.mjs'
import { useStartState } from './ausgangslage.mjs'

nordlicht(({ openProject }) => {
  test.describe('Produkte im Studio entwickeln › Abonnements prüfen', () => {
    useStartState()
    test('Nach Verlassen der Projektkarte abgemeldete und aktive Abos unterscheiden', async () => {
      await test.step('Projektkarte öffnen und ins Studio wechseln', async () => {
        await openProject()
        await sidebarTab('projectMap').click()
        await expect(byRole('button', 'Nah')).toBeVisible()
        await sidebarTab('studio').click()
        await byRole('button', 'Produktmodell').click()
        await byRole('button', 'Laufzeiten').click()
      })
      const activity = byRole('region', 'Aktivität im Projekt')
      const filter = byRole('combobox', 'Art', activity)
      await test.step('Abmeldung des Ticket-Abos nachlesen', async () => {
        await filter.selectOption('subscriptions')
        const ticket = byRole('button', /^Neues Ticket/, activity).first()
        await expect(ticket).toContainText('Abgemeldet')
        await ticket.click()
        await expect(byRole('article', 'Details', activity)).toContainText('ticket.created')
      })
      await test.step('Nur aktive Abos zeigen und die Ansicht aktualisieren', async () => {
        await byRole('checkbox', 'Nur aktive Registrierungen', activity).check()
        await expect(byRole('article', 'Details', activity)).not.toBeAttached()
        await filter.selectOption('reactive')
        await byRole('button', 'Aktualisieren', activity).click()
        await expect(byRole('button', /^Laufzeiten abrufen/, activity)).toHaveCount(1)
        await byRole('button', '← Zurück zum Studio').click()
      })
    })
  })
})
