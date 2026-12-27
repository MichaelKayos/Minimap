// Job 09 „Agenten koordinieren“, Use Case 5 (job.md). Vertagt wird über die Oberfläche; damit die Journey
// nicht 30 Minuten wartet, verkürzt sie danach die Frist über denselben Aufruf der App (`inbox.defer`).
// Den Zeitpunkt hält der Hauptprozess, er meldet die Fälligkeit dem Fenster.
import { byRole, expect, find, inPage, test } from '../../support/harness.mjs'
import { owner, qaAgent } from '../../support/inbox-fixture.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { useStartState, chatRow, filterButton, openInbox } from './ausgangslage.mjs'

const title = 'Wiedervorlage'
/** Eine Nachricht im Verlauf; ihr `article` hat keinen Namen, nur die ID der Nachricht. */
const article = (id) => find(`[data-inbox-message="${id}"]`)
const viewFilter = async (name) => {
  await byRole('button', 'Ansicht und Filter').click()
  await byRole('button', new RegExp(`^${name}\\s*\\d*$`), byRole('dialog', 'Ansicht')).click()
}

nordlicht(({ openProject }) => {
  test.describe('Agenten koordinieren › Eine Frage vertagen', () => {
    const state = useStartState()

    test('Die vertagte Frage wartet unter „Vertagt“ und braucht mich wieder, sobald sie fällig ist', async () => {
      let thread
      let question
      await test.step('Umgebung Nordlicht öffnen, Inbox', async () => {
        thread = await state.files.thread(title)
        question = await state.files.message(thread, 'Wiederanlauf prüfen?', {
          kind: 'question',
          from: qaAgent,
          to: [owner]
        })
        await openProject()
        await openInbox()
        await expect(chatRow(title)).toBeVisible()
      })

      await test.step('Suche „type:question Wiederanlauf“, Chat öffnen', async () => {
        await byRole('searchbox', 'Nachrichten durchsuchen').fill('type:question Wiederanlauf')
        await chatRow(title).click()
        await expect(byRole('button', 'Vertagen …', article(question))).toBeVisible()
      })

      await test.step('„Vertagen …“', async () => {
        await byRole('button', 'Vertagen …', article(question)).click()
        await expect(byRole('dialog', 'Vertagen bis')).toBeVisible()
      })

      await test.step('Die erste Frist wählen', async () => {
        await find('[data-delay=half]', byRole('dialog', 'Vertagen bis')).click()
        await expect(byRole('button', 'Zurückholen', article(question))).toBeVisible()
      })

      await test.step('Filter „Vertagt“', async () => {
        await openInbox()
        await viewFilter('Vertagt')
        await expect(chatRow(title)).toBeVisible()
      })

      await test.step('Die Frist läuft ab, Filter „Braucht dich“', async () => {
        const changed = await inPage(
          ({ threadId, messageId }) => window.minimap.inbox.defer({ threadId, messageId, until: Date.now() + 1500 }),
          { threadId: thread.id, messageId: question }
        )
        expect(changed).toBe(true)
        await filterButton('Braucht dich').click()
        await expect(chatRow(title)).toBeVisible()
      })

      await test.step('Chat öffnen: Die Frage ist wieder offen', async () => {
        await chatRow(title).click()
        await expect(byRole('button', 'Vertagen …', article(question))).toBeVisible()
      })
    })
  })
})
