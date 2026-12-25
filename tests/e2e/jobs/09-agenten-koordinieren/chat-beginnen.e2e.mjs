// Job 09 „Agenten koordinieren“, Use Case 2 (job.md). Der Agent „Prüfer“ wird nur bei Freigabe aktiv
// (`activation: manual`): Die Journey prüft das Schreiben, nicht die Zustellung (Use Case 5).
import { byRole, expect, test } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import {
  useStartState,
  chatText,
  conversation,
  newChatButton,
  newChats,
  openInbox,
  writeProfile
} from './ausgangslage.mjs'

const newChat = () => byRole('dialog', 'Neue Unterhaltung')

nordlicht(({ openProject }) => {
  test.describe('Agenten koordinieren › Einen Chat beginnen', () => {
    const state = useStartState({ ignoreChats: true })

    test('Frage und Nachfrage liegen als Nachrichten im neuen Chat-Ordner', async () => {
      await test.step('Umgebung Nordlicht öffnen, Inbox', async () => {
        await writeProfile('inbox-e2e-reviewer', { name: 'Prüfer', activation: 'manual' })
        await openProject()
        await openInbox()
        await expect(newChatButton()).toBeVisible()
      })

      await test.step('„Neue Unterhaltung“', async () => {
        await newChatButton().click()
        await expect(newChat().getByRole('textbox').first()).toBeFocused()
      })

      await test.step('„Erste Frage“ schreiben, Teilnehmer „Prüfer“ wählen', async () => {
        await newChat().getByRole('textbox').first().fill('Erste Frage')
        await newChat()
          .getByRole('checkbox', { name: /Prüfer/ })
          .check()
        await expect(newChat().getByRole('checkbox', { name: /Prüfer/ })).toBeChecked()
      })

      await test.step('„Senden“', async () => {
        await byRole('button', 'Senden', newChat()).click()
        await expect(byRole('heading', 'Erste Frage', conversation('Erste Frage'))).toBeVisible()
      })

      await test.step('Im Feld „Nachricht“ „Zweite Frage“, Priorität „Dringend“, Strg+Enter', async () => {
        const field = byRole('textbox', 'Nachricht')
        await field.fill('Zweite Frage')
        await byRole('combobox', 'Priorität').selectOption('Dringend')
        await field.press('Control+Enter')
        const sent = conversation('Erste Frage').getByRole('article').filter({ hasText: 'Zweite Frage' }).first()
        await expect(sent).toContainText('Dringend')
        await expect(byRole('combobox', 'Priorität')).toHaveValue('normal')
      })

      await test.step('Der neue Chat-Ordner hat beide Nachrichten von human:owner', async () => {
        const [created] = await newChats(state.chats)
        await expect
          .poll(async () => {
            const text = await chatText(created ?? '')
            return ['Erste Frage', 'Zweite Frage'].every((body) => text.includes(body))
          })
          .toBe(true)
        expect(await chatText(created ?? '')).toMatch(/from: human:owner/)
        expect((await chatText(created ?? '')).match(/^priority: .*$/gm)).toEqual(['priority: urgent'])
      })
    })
  })
})
