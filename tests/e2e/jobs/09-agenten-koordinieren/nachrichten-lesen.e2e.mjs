// Job 09 „Agenten koordinieren“, Use Case 1 (job.md). Der Chat kommt von außen, wie ihn ein Agent schreibt.
// Der Abzweig öffnet Chats aus der Liste der Seitenleiste unter Inbox (app-rahmen/71, vorher 22e-seitenleiste-inbox).
import { cp } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { byRole, expect, find, test } from '../../support/harness.mjs'
import { owner, qaAgent, waitForInboxFixture } from '../../support/inbox-fixture.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { sidebarTab } from '../../support/shared.mjs'
import { useStartState, chatRoot, chatRow, conversation, openInbox, showAll } from './ausgangslage.mjs'

const id = 'c7214167-1c9a-4203-8f5c-f945d169af2d'
const fixture = fileURLToPath(new URL(`../../../../fixtures/agent-inbox/${id}`, import.meta.url))
const title = 'Projektübergabe'

/** Der Bereich Inbox in der Seitenleiste; die Seite Inbox im Hauptbereich heißt ebenso. */
const sidebarInbox = () => byRole('region', 'Inbox', byRole('complementary', 'Seitenleiste'))
/** Ein Eintrag der Liste unter der Überschrift `group`; sein Name nennt Absender, Titel des Chats und Zeit. */
const entry = (group, chat) => byRole('listitem', new RegExp(`: ${chat}, `), byRole('list', group, sidebarInbox()))
/** Ein Eintrag, gleich unter welcher Überschrift: Gelesenes wechselt den Abschnitt. */
const row = (chat) => byRole('listitem', new RegExp(`: ${chat}, `), sidebarInbox())

nordlicht(({ openProject }) => {
  test.describe('Agenten koordinieren › Nachrichten der Agenten lesen', () => {
    const state = useStartState()

    test('Ein Chat von außen steht ohne Neuladen in der Inbox und öffnet sich mit Details', async () => {
      await test.step('Umgebung Nordlicht öffnen, Inbox', async () => {
        await openProject()
        await openInbox()
        await expect(chatRow(title)).toHaveCount(0)
      })

      await test.step('Ein Agent legt den Chat „Projektübergabe“ in .minimap/chats an', async () => {
        await cp(fixture, join(chatRoot, id), { recursive: true })
        await showAll({ arrived: true })
        await expect(chatRow(title)).toBeVisible()
      })

      await test.step('Chat öffnen', async () => {
        await chatRow(title).click()
        await expect(byRole('heading', title, conversation(title))).toBeVisible()
      })

      await test.step('„Details“', async () => {
        await byRole('button', 'Details', conversation(title)).click()
        await expect(byRole('complementary', 'Details')).toBeVisible()
      })

      await test.step('„Details schließen“', async () => {
        await byRole('button', 'Details schließen').click()
        await expect(byRole('complementary', 'Details')).toBeHidden()
      })
    })

    // Andere Grenze: die Liste der Seitenleiste unter dem Bereich Inbox des Ribbons, nicht die Seite Inbox.
    test('Aus der Seitenleiste steht die Frage unter „Braucht dich“ und öffnet sich, der offene Chat ist markiert', async () => {
      const asking = 'Seitenleiste fragt'
      const chatting = 'Seitenleiste plaudert'
      let question = ''
      await test.step('Ein Agent fragt, einer schreibt nur zur Info, Umgebung Nordlicht öffnen', async () => {
        const askingThread = await state.files.thread(asking)
        question = await state.files.message(askingThread, 'Freigabe erteilen?', {
          kind: 'question',
          from: qaAgent,
          to: [owner]
        })
        const chattingThread = await state.files.thread(chatting)
        const note = await state.files.message(chattingThread, 'Nur zur Info.', {
          kind: 'message',
          from: qaAgent,
          to: [owner],
          expects_response: false
        })
        await openProject()
        await waitForInboxFixture(askingThread.id, question)
        await waitForInboxFixture(chattingThread.id, note)
        await expect(byRole('complementary', 'Seitenleiste')).toBeVisible()
      })

      await test.step('Inbox im Ribbon: die Frage unter „Braucht dich“, die Info unter „Weitere Unterhaltungen“', async () => {
        await sidebarTab('inbox').click()
        await expect(entry('Braucht dich', asking)).toBeVisible()
        await expect(entry('Weitere Unterhaltungen', chatting)).toBeVisible()
        await expect(entry('Braucht dich', asking)).not.toHaveAttribute('aria-current')
      })

      await test.step('„Seitenleiste fragt“ öffnen: die Frage steht auf der Seite Inbox, der Eintrag ist markiert', async () => {
        await row(asking).click()
        await expect(byRole('heading', 'Inbox', find('main'))).toBeVisible()
        // ohne Namen: Eine Nachricht im Verlauf trägt nur ihre ID.
        await expect(find(`[data-inbox-message="${question}"]`)).toBeVisible()
        await expect(row(asking)).toHaveAttribute('aria-current', 'true')
      })

      await test.step('„Seitenleiste plaudert“ öffnen: die Markierung wandert mit', async () => {
        await row(chatting).click()
        await expect(row(chatting)).toHaveAttribute('aria-current', 'true')
        await expect(row(asking)).not.toHaveAttribute('aria-current')
      })
    })
  })
})
