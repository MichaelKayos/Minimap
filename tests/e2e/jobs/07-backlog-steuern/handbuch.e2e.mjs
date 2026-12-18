// Job 07 „Backlog steuern“, Use Case 10 (job.md).
import { byRole, expect, page, test } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { board, cardTitle, openBoard, useStartState } from './ausgangslage.mjs'

nordlicht(({ openProject }) => {
  test.describe('Backlog steuern › Im Handbuch nachschlagen', () => {
    useStartState()

    test('Nach der Hilfe sind die Ticketsuche und der Fokus auf dem Board erhalten', async () => {
      await test.step('Board öffnen und nach Zwei suchen', async () => {
        await openProject()
        await openBoard()
        await byRole('searchbox', 'Tickets suchen', board()).fill('Zwei')
        await expect(cardTitle('Zwei')).toBeVisible()
        await expect(cardTitle('Drei')).toBeHidden()
      })
      const context = page().context()
      const help = () => byRole('button', 'Hilfe zum Verschieben von Tickets', board())
      const search = () => byRole('textbox', 'Handbuch durchsuchen')
      await context.setOffline(true)
      try {
        await test.step('Hilfe am Board mit der Eingabetaste öffnen', async () => {
          await help().press('Enter')
          await expect(byRole('heading', 'Ein Ticket verschieben')).toBeVisible()
        })
        await test.step('Im Handbuch nach Spalte suchen und zum nächsten Treffer springen', async () => {
          await search().fill('Spalte')
          await byRole('button', 'Nächster Treffer').click()
          await expect(
            page()
              .getByRole('status')
              .filter({ hasText: /^2 von / })
          ).toBeVisible()
        })
        await test.step('Checkliste für die Übergabe öffnen', async () => {
          await byRole('link', 'Checkliste für die Übergabe').click()
          await expect(byRole('main', 'Hand off a ticket for review')).toContainText(
            'Dieser Artikel ist derzeit nur auf Englisch verfügbar.'
          )
        })
        await test.step('Zurück zur gefilterten Ticketliste wechseln', async () => {
          await byRole('button', 'Zurück').click()
          await expect(help()).toBeFocused()
          await expect(byRole('searchbox', 'Tickets suchen', board())).toHaveValue('Zwei')
          await expect(cardTitle('Drei')).toBeHidden()
        })
        await test.step('Hilfe erneut aufrufen und ohne Suchfilter lesen', async () => {
          await help().click()
          await expect(byRole('heading', 'Ein Ticket verschieben')).toBeVisible()
          await expect(search()).toHaveValue('')
          await byRole('button', 'Zurück').click()
          await expect(help()).toBeFocused()
        })
      } finally {
        await context.setOffline(false)
      }
    })
  })
})
