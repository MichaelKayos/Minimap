// Job 09 „Agenten koordinieren“, Use Case 7 (job.md). Aufträge und die Übergabe schreiben Mensch und Agent
// von außen in `.minimap/chats/` (Schema 1). Die Turns spielt die Ersatz-CLI: INBOX_REPLY antwortet, und
// INBOX_DELEGATE lässt den Agenten mit dem Modell `inbox-relay` an `agent:e2e-inbox-review` übergeben
// (`inboxDecision` in tests/fakes/platform.ts).
import { byRole, expect, test } from '../../support/harness.mjs'
import { owner } from '../../support/inbox-fixture.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { useStartState, chatRow, chatText, conversation, openChat, openInbox, writeProfile } from './ausgangslage.mjs'

const relay = 'agent:e2e-inbox-relay'
const reviewer = 'agent:e2e-inbox-review'
const participants = [owner, relay, reviewer]
const handoff = ['## Ziel', 'INBOX_REPLY', '## Quelle', 'Ausgangsauftrag', '## Entscheidungen', 'Keine']
  .concat(['## Geänderte Artefakte', 'Keine', '## Offene Fragen', 'Keine', '## Nächster Schritt', 'Antworten'])
  .join('\n')
const delivery = (agent) => byRole('button', new RegExp(`^an ${agent}`))

nordlicht(({ openProject }) => {
  test.describe('Agenten koordinieren › Agenten geben Arbeit weiter', () => {
    const state = useStartState()

    /** Ein neuer Chat mit einer ersten Nachricht, wie ihn Mensch oder Agent von außen anlegen. */
    async function chat(title, from, to, body, fields = {}) {
      const thread = await state.files.thread(title, { created_by: from, participants, mode: 'addressed' })
      const id = await state.files.message(thread, body, { from, to, ...fields })
      return { thread, id }
    }

    test('Die Übergabe erreicht den Zielagenten, und seine Antwort hängt an der Kette des Auftrags', async () => {
      let start
      let external
      let delegated
      await test.step('Umgebung Nordlicht öffnen, Inbox', async () => {
        for (const { agent, name, model } of [
          { agent: relay, name: 'E2E Übergabe', model: 'inbox-relay' },
          { agent: reviewer, name: 'E2E Prüfung', model: 'inbox-review' }
        ])
          await writeProfile(agent.slice('agent:'.length), {
            name,
            model,
            allowed_targets: participants.filter((entry) => entry !== agent)
          })
        await openProject()
        await openInbox()
        await expect(byRole('heading', 'Inbox')).toBeVisible()
      })

      await test.step('Auftrag an „E2E Übergabe“ kommt an', async () => {
        start = await chat('Ausgangsauftrag für Übergaben', owner, [relay], 'Bitte Übergabe vorbereiten.')
        await openChat('Ausgangsauftrag für Übergaben')
        await expect(delivery('E2E Übergabe')).toContainText('erledigt')
      })

      await test.step('„E2E Übergabe“ übergibt an „E2E Prüfung“', async () => {
        external = await chat('Übergabe aus einem Agenten-Chat', relay, [reviewer], handoff, {
          kind: 'handoff',
          correlation_id: start.id
        })
        await openInbox()
        const arrived = 'Übergabe aus einem Agenten-Chat'
        await expect(chatRow(arrived).or(conversation(arrived)).first()).toBeVisible()
      })

      await test.step('Übergabe öffnen: „E2E Prüfung“ hat geantwortet', async () => {
        await openChat('Übergabe aus einem Agenten-Chat')
        await expect(conversation('Übergabe aus einem Agenten-Chat')).toContainText('Antwort der Ersatz-CLI')
      })

      await test.step('Auftrag „INBOX_DELEGATE“ an „E2E Übergabe“', async () => {
        delegated = await chat('Strukturierter Weitergabeauftrag', owner, [relay], 'INBOX_DELEGATE')
        await openInbox()
        await openChat('Strukturierter Weitergabeauftrag')
        await expect(conversation('Strukturierter Weitergabeauftrag')).toContainText('Antwort der Ersatz-CLI')
      })

      await test.step('Die Antwort der Prüfung antwortet auf die Übergabe, in der Kette des Auftrags', async () => {
        const text = await chatText(external.thread.id)
        expect(
          [`from: ${reviewer}`, `reply_to: ${external.id}`, `correlation_id: ${start.id}`].every((line) =>
            text.includes(line)
          )
        ).toBe(true)
      })

      await test.step('Im weitergegebenen Chat liegen genau eine Übergabe und die Antwort', async () => {
        const text = await chatText(delegated.thread.id)
        expect([text.match(/^kind: handoff$/gm)?.length, text.match(/^kind: response$/gm)?.length]).toEqual([1, 1])
      })
    })
  })
})
