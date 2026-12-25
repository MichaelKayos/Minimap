// Job 09 „Agenten koordinieren“, Use Case 4 (job.md). Die Fragen kommen von außen, wie ein Agent sie
// schreibt (Schema 1); die Antworten schreibt Minimap als neue Nachrichten in denselben Chat.
import { byRole, expect, find, test } from '../../support/harness.mjs'
import { host } from '../../support/driver.mjs'
import { owner, qaAgent } from '../../support/inbox-fixture.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { backToGrid } from '../../support/shared.mjs'
import { useStartState, chatText, writeProfile } from './ausgangslage.mjs'

const author = 'agent:inbox-question-author'
const reviewer = 'agent:inbox-question-reviewer'
/** Eine Nachricht im Verlauf; ihr `article` hat keinen Namen, nur die ID der Nachricht. */
const article = (id) => find(`[data-inbox-message="${id}"]`)
const needsYou = () => byRole('region', 'Was dich braucht')
const more = (id) => byRole('button', 'Weitere Optionen zur Antwort', article(id))

function decision(state, thread, body, from, options) {
  return state.files.message(thread, body, {
    from,
    to: [owner],
    kind: 'decision_request',
    question: { reason: 'Der Test wartet', impact: 'Die Probe endet', options }
  })
}

nordlicht(({ openProject }) => {
  test.describe('Agenten koordinieren › Fragen der Agenten beantworten', () => {
    const state = useStartState()

    test('Entscheidung, Weitergabe und Erledigung liegen als Nachrichten im Chat', async () => {
      let thread
      const ids = []
      await test.step('Umgebung Nordlicht öffnen, Sessions', async () => {
        await writeProfile('inbox-question-author', { activation: 'manual' })
        await writeProfile('inbox-question-reviewer', { activation: 'manual' })
        thread = await state.files.thread('Offene Inbox-Probe', { participants: [owner, author, reviewer] })
        for (const number of [1, 2, 3])
          ids.push(await decision(state, thread, `Frage Nummer ${number}`, author, ['Zustimmen', 'Ablehnen']))
        await openProject()
        await backToGrid()
        await expect(byRole('button', /Offene Inbox-Probe/, needsYou())).toBeVisible()
      })

      await test.step('„Offene Inbox-Probe“ unter „Was dich braucht“', async () => {
        await byRole('button', /Offene Inbox-Probe/, needsYou()).click()
        await expect(byRole('button', 'Entscheiden', article(ids[0]))).toBeDisabled()
      })

      await test.step('Frage 1: „Zustimmen“, „Entscheiden“', async () => {
        await byRole('radio', 'Zustimmen', article(ids[0])).check()
        await byRole('button', 'Entscheiden', article(ids[0])).click()
        await expect(byRole('button', 'Entscheiden', article(ids[0]))).toHaveCount(0)
      })

      await test.step('Frage 2: „Weitere Optionen zur Antwort“, „Weitergeben …“', async () => {
        await more(ids[1]).click()
        await byRole('button', 'Weitergeben …', article(ids[1])).click()
        await expect(byRole('dialog', 'Frage weitergeben')).toBeVisible()
      })

      await test.step('„Weitergeben“', async () => {
        await byRole('button', 'Weitergeben', byRole('dialog', 'Frage weitergeben')).click()
        await expect(byRole('button', 'Entscheiden', article(ids[1]))).toHaveCount(0)
      })

      await test.step('Frage 3: „Weitere Optionen zur Antwort“, „Erledigen …“', async () => {
        await more(ids[2]).click()
        await byRole('button', 'Erledigen …', article(ids[2])).click()
        await expect(byRole('button', 'Erledigen', byRole('dialog', 'Erledigen ohne Antwort'))).toBeDisabled()
      })

      await test.step('Grund „Separat geklärt“, „Erledigen“', async () => {
        const dialog = byRole('dialog', 'Erledigen ohne Antwort')
        await dialog.getByRole('textbox').fill('Separat geklärt')
        await byRole('button', 'Erledigen', dialog).click()
        await expect(byRole('button', 'Entscheiden', article(ids[2]))).toHaveCount(0)
      })

      await test.step('Im Chat liegen Entscheidung, Weitergabe und Grund von human:owner', async () => {
        await expect
          .poll(async () => {
            const text = await chatText(thread.id)
            return [
              text.match(/^from: human:owner$/gm)?.length,
              text.includes('Zustimmen'),
              text.includes('Separat geklärt')
            ]
          })
          .toEqual([3, true, true])
      })
    })

    // Andere Grenze: Fokus im Fenster. Schmal (700 px) zeigt die Inbox eine Spalte.
    test('Frage, Dialog und Entwurf sind ohne Maus erreichbar, und der Fokus kehrt zurück', async () => {
      let question
      const composer = () => byRole('textbox', 'Nachricht')
      await test.step('Umgebung Nordlicht öffnen, schmales Fenster', async () => {
        await writeProfile(qaAgent.slice('agent:'.length))
        const thread = await state.files.thread('Tastaturprobe Inbox')
        question = await decision(state, thread, 'Welche Fassung soll gelten?', qaAgent, ['Aktuell', 'Später'])
        await openProject()
        await backToGrid()
        await host.viewport.set(700, 760)
        await expect(byRole('button', /Tastaturprobe Inbox/, needsYou())).toBeVisible()
      })

      await test.step('Enter auf „Tastaturprobe Inbox“ unter „Was dich braucht“', async () => {
        await byRole('button', /Tastaturprobe Inbox/, needsYou()).press('Enter')
        await expect(article(question)).toBeFocused()
      })

      await test.step('Leertaste auf „Aktuell“', async () => {
        await byRole('radio', 'Aktuell', article(question)).press('Space')
        await expect(byRole('button', 'Entscheiden', article(question))).toBeEnabled()
      })

      await test.step('Enter auf „Weitere Optionen zur Antwort“', async () => {
        await more(question).press('Enter')
        await expect(byRole('button', 'Erledigen …', article(question))).toBeVisible()
      })

      await test.step('Enter auf „Erledigen …“', async () => {
        await byRole('button', 'Erledigen …', article(question)).press('Enter')
        await expect(byRole('dialog', 'Erledigen ohne Antwort').getByRole('textbox')).toBeFocused()
      })

      await test.step('Esc', async () => {
        await byRole('dialog', 'Erledigen ohne Antwort').press('Escape')
        await expect(more(question)).toBeFocused()
      })

      await test.step('„Tastaturentwurf“ ins Feld „Nachricht“', async () => {
        await composer().fill('Tastaturentwurf')
        await expect(composer()).toBeFocused()
      })

      await test.step('Enter auf „Zurück zur Liste“', async () => {
        await byRole('button', 'Zurück zur Liste').press('Enter')
        await expect(byRole('button', /Tastaturprobe Inbox/, byRole('list', 'Unterhaltungen'))).toBeFocused()
      })

      await test.step('Enter auf den Chat: Der Entwurf ist noch da', async () => {
        await byRole('button', /Tastaturprobe Inbox/, byRole('list', 'Unterhaltungen')).press('Enter')
        await expect(composer()).toHaveValue('Tastaturentwurf')
      })

      await test.step('Taste 2 auf der Frage', async () => {
        await article(question).press('2')
        await expect(byRole('radio', 'Später', article(question))).toBeChecked()
      })

      await test.step('Enter auf der Frage: Sie ist entschieden', async () => {
        await article(question).press('Enter')
        await expect(byRole('button', 'Entscheiden', article(question))).toHaveCount(0)
      })
    })
  })
})
