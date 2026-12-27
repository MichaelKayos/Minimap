// Job 09 „Agenten koordinieren“, Use Case 3 (job.md). Der Chat kommt von außen; seine einzige Nachricht
// ist ein Status ohne Antworterwartung, also ohne Zustellung.
import { access, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { byRole, expect, test } from '../../support/harness.mjs'
import { qaAgent } from '../../support/inbox-fixture.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { useStartState, chatRow, conversation, openInbox } from './ausgangslage.mjs'

const title = 'Alte Frage'
const exists = (path) =>
  access(path).then(
    () => true,
    () => false
  )

nordlicht(({ openProject }) => {
  test.describe('Agenten koordinieren › Einen Chat abschließen', () => {
    const state = useStartState()

    test('Der archivierte Chat steht im Archiv und ist nach dem Löschen auch auf der Platte weg', async () => {
      let thread
      await test.step('Umgebung Nordlicht öffnen, Inbox', async () => {
        thread = await state.files.thread(title)
        await state.files.message(thread, 'Erledigt.', { kind: 'status', to: [qaAgent], expects_response: false })
        await openProject()
        await openInbox()
        await expect(chatRow(title)).toBeVisible()
      })

      await test.step('Chat öffnen, „Weitere Aktionen“, „Archivieren …“', async () => {
        await chatRow(title).click()
        await byRole('button', 'Weitere Aktionen', conversation(title)).click()
        await byRole('button', 'Archivieren …').click()
        await expect(byRole('alertdialog', 'Unterhaltung archivieren?')).toBeVisible()
      })

      await test.step('„Archivieren“: thread.md hat lifecycle: archived', async () => {
        await byRole('button', 'Archivieren', byRole('alertdialog', 'Unterhaltung archivieren?')).click()
        await expect.poll(() => readFile(join(thread.folder, 'thread.md'), 'utf8')).toMatch(/lifecycle: archived/)
      })

      await test.step('„Ansicht und Filter“, „Archiv“', async () => {
        await openInbox()
        await byRole('button', 'Ansicht und Filter').click()
        await byRole('button', /^Archiv\s*\d*$/, byRole('dialog', 'Ansicht')).click()
        await expect(chatRow(title)).toBeVisible()
      })

      await test.step('Chat öffnen, „Löschen …“', async () => {
        await chatRow(title).click()
        await byRole('button', 'Löschen …').click()
        await expect(byRole('alertdialog', 'Unterhaltung löschen?')).toBeVisible()
      })

      await test.step('„Endgültig löschen“', async () => {
        await byRole('button', 'Endgültig löschen').click()
        await expect(chatRow(title)).toHaveCount(0)
      })

      await test.step('Der Chat-Ordner ist weg', async () => {
        await expect.poll(() => exists(thread.folder)).toBe(false)
      })
    })
  })
})
