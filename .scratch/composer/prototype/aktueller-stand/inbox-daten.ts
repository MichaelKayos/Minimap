/**
 * Der Chat der Inbox im Clickdummy (composer/04): ein offener Chat mit zwei Agenten, der beim Öffnen gewählt ist.
 * Senden hängt die Nachricht an und lässt den Architekten kurz danach antworten.
 */
import { contract } from '@src/shared/contract'
import { initialMemory } from '@src/shared/agent-inbox/view-memory'
import type { InboxMessage } from '@src/shared/agent-inbox/model'
import { message, snapshot, uid } from '@tests/fakes/inbox-snapshot'
import type { ClickdummyData } from '@clickdummy/kit'

const inbox = contract.inbox
const threadId = uid(900)

function verlauf(last: boolean): InboxMessage[] {
  const at = (minute: number) => new Date(Date.UTC(2026, 11, 18, 9, minute)).toISOString()
  const base: InboxMessage[] = [
    message(1, {
      createdAt: at(0),
      body: 'Wie stellen wir die Anmeldung nach einem Neustart wieder her?',
      to: ['agent:architekt', 'agent:tester'],
      isNew: false
    }),
    message(2, {
      createdAt: at(3),
      from: 'agent:architekt',
      to: ['human:owner'],
      kind: 'response',
      replyTo: uid(1),
      correlationId: uid(1),
      expectsResponse: false,
      body: 'Die App liest beim Start das gespeicherte Token und prüft es beim Anbieter. Ist es abgelaufen, öffnet sie die Anmeldung neu.'
    }),
    message(3, {
      createdAt: at(5),
      from: 'agent:tester',
      to: ['human:owner'],
      kind: 'response',
      replyTo: uid(1),
      correlationId: uid(1),
      expectsResponse: false,
      body: 'Dafür fehlt noch ein Test. Ich schlage einen Fall mit abgelaufenem Token vor.'
    })
  ]
  if (!last) return base
  const more = Array.from({ length: 30 }, (_, index) =>
    message(10 + index, {
      createdAt: at(6 + index),
      from: index % 2 ? 'human:owner' : 'agent:architekt',
      to: index % 2 ? ['agent:architekt'] : ['human:owner'],
      kind: index % 2 ? 'message' : 'response',
      expectsResponse: false,
      isNew: false,
      body: `Nachricht ${index + 4} im langen Verlauf.`
    })
  )
  return [...base, ...more]
}

export function inboxDaten(last: boolean): ClickdummyData {
  return (sample) => {
    let messages = verlauf(last)
    let revision = 1
    const current = () => {
      const value = snapshot(messages)
      return { ...value, revision, baseline: 1, threads: value.threads.map((thread) => ({ ...thread, title: 'Wiederanmeldung' })) }
    }
    const publish = () => {
      revision++
      sample.emit(inbox.changed, current())
    }
    sample.answer(inbox.list, () => current())
    sample.answer(inbox.viewMemory, () => {
      const memory = initialMemory()
      return { ...memory, preferences: { ...memory.preferences, selected: threadId, conversation: true } }
    })
    sample.answer(inbox.updateView, () => true)
    sample.answer(inbox.reviewThreads, () => ({ threads: [] }))
    sample.answer(inbox.chatDraft, () => null)
    sample.answer(inbox.saveChatDraft, () => ({ ok: true }))
    sample.answer(inbox.sendMessage, (input) => {
      const id = uid(100 + messages.length)
      messages = [
        ...messages,
        message(100 + messages.length, {
          body: input.body,
          to: input.to,
          kind: input.kind,
          expectsResponse: input.expectsResponse,
          references: input.references,
          replyTo: input.replyTo ?? null,
          createdAt: new Date().toISOString(),
          isNew: false
        })
      ]
      publish()
      setTimeout(() => {
        messages = [
          ...messages,
          message(200 + messages.length, {
            from: 'agent:architekt',
            to: ['human:owner'],
            kind: 'response',
            replyTo: id,
            correlationId: id,
            expectsResponse: false,
            createdAt: new Date().toISOString(),
            body: 'Verstanden. Ich sehe mir das an und melde mich mit einem Vorschlag.'
          })
        ]
        publish()
      }, 1200)
      return { ok: true, id }
    })
  }
}
