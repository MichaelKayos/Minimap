/** Welche liegen gebliebenen Nachrichten der Nutzer starten kann (remote-control/504): nur, was wirklich beginnen darf. */
import { expect, it } from 'vitest'
import { DeliveryInput } from '@src/main/agent-inbox/delivery-input'
import type { InboxMessage, InboxSnapshot } from '@src/shared/agent-inbox/model'
import { message, snapshot, uid } from '@tests/fakes/inbox-snapshot'

const TO = 'agent:architekt'
function unheard(
  part: Partial<InboxMessage>,
  change: (inbox: InboxSnapshot) => void = () => {},
  archived: string[] = []
) {
  const inbox = snapshot([message(1, { to: [TO], isNew: false, ...part })])
  change(inbox)
  const journal = { deliveries: new Map(), seeds: new Map(), archivedResponses: new Set(archived) }
  return new DeliveryInput(inbox).unheard(journal)
}
const architect = (inbox: InboxSnapshot) => inbox.profiles.find(({ id }) => id === 'architekt')!

it('nennt die letzte Nachricht des Nutzers mit denen, die sie starten dürfen', () => {
  expect(unheard({})).toEqual([{ messageId: uid(1), recipients: ['architekt'] }])
})

it.each<[string, Partial<InboxMessage>]>([
  ['neu: Sie beginnt von selbst', { isNew: true }],
  ['aus dem Verlauf', { archivedHistory: true }],
  ['von einem Agenten', { from: TO }],
  ['ohne erwartete Antwort', { expectsResponse: false }]
])('schweigt über eine Nachricht, %s', (_, part) => expect(unheard(part)).toEqual([]))

it.each<[string, (inbox: InboxSnapshot) => void]>([
  ['deaktiviert', (inbox) => void (architect(inbox).activation = 'disabled')],
  ['ein Postfach', (inbox) => void (architect(inbox).provider = 'mailbox')],
  ['im zweiten Format', (inbox) => void (architect(inbox).schemaVersion = 2)],
  ['nicht beteiligt', (inbox) => void (inbox.threads[0]!.participants = ['human:owner'])]
])('bietet keinen Start an, wenn der Agent nicht beginnen dürfte: %s', (_, change) =>
  expect(unheard({}, change)).toEqual([])
)

it('bietet keinen Start an, was die Migration übernahm: Die Zustellung ließe es liegen', () =>
  expect(unheard({}, undefined, [uid(1)])).toEqual([]))

it('schweigt ohne feststehenden Checkout und über Unterhaltungen, die nicht offen oder im zweiten Format sind', () => {
  expect(unheard({}, (inbox) => void delete (inbox as { checkout?: unknown }).checkout)).toEqual([])
  expect(unheard({}, (inbox) => void (inbox.threads[0]!.lifecycle = 'resolved'))).toEqual([])
  expect(unheard({}, (inbox) => void (inbox.threads[0]!.schemaVersion = 2))).toEqual([])
})
